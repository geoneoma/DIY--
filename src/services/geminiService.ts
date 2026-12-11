import {
  CafeteriaRecommendation,
  DietMeal,
  DietMealItem,
  DietPlan,
  FridgeItem,
  MacroTotals,
  RescueRecipeOption,
} from '../types';
import { getTodayDateKey } from '../utils/dateHelpers';
import { roundMacro, sumMealItemsMacros } from '../utils/macroHelpers';

export const GEMINI_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
] as const;

const MODEL_CALL_TIMEOUT_MS = 25000;
const DIET_PLAN_TIMEOUT_MS = 40000;

let cachedWorkingModel: string | null = null;

export function getEffectiveGeminiApiKey(customKey?: string): string {
  const custom = customKey?.trim();
  if (custom) return custom;
  return process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim() || '';
}

function getPreferredModel(): string {
  return process.env.EXPO_PUBLIC_GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
}

function stripDataUrlHeader(
  base64OrDataUrl: string,
  fallbackMime = 'image/jpeg'
): { data: string; mimeType: string } {
  const match = base64OrDataUrl.match(
    /^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/
  );
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return { mimeType: fallbackMime, data: base64OrDataUrl };
}

function normalizeAudioMimeType(mimeType?: string): string {
  const clean = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (!clean || !clean.startsWith('audio/')) return 'audio/mp4';
  return clean;
}

function isAuthKeyError(status: number, message: string): boolean {
  const upper = message.toUpperCase();
  return (
    status === 401 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('API KEY NOT VALID')
  );
}

interface GeminiPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

function parseGeminiJson<T>(rawText: string): T {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

async function runSingleStructuredCall(params: {
  apiKey: string;
  model: string;
  parts: GeminiPart[];
  timeoutMs: number;
}): Promise<string> {
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      params.model
    )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

    const fetchPromise = (async () => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: params.parts }],
          generationConfig: {
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        const msg = `Model ${params.model} yanıt vermedi (${res.status}): ${errBody.slice(0, 180)}`;
        const err = new Error(msg) as Error & { status?: number };
        err.status = res.status;
        throw err;
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText =
        json.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim() || '';

      if (!rawText) {
        throw new Error(`${params.model} boş yanıt döndürdü.`);
      }

      return rawText;
    })();

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error(`${params.model} zaman aşımına uğradı.`));
      }, params.timeoutMs);
    });

    return await Promise.race([fetchPromise, timeoutPromise]);
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}

async function callGeminiStructured<T>(
  parts: GeminiPart[],
  customApiKey?: string,
  timeoutMs = MODEL_CALL_TIMEOUT_MS
): Promise<T> {
  const apiKey = getEffectiveGeminiApiKey(customApiKey);
  if (!apiKey) {
    throw new Error(
      'Gemini API anahtarı tanımlı değil. Ayarlar > Bağlantılar üzerinden girebilir veya .env dosyasına EXPO_PUBLIC_GEMINI_API_KEY ekleyebilirsiniz.'
    );
  }

  const preferred = getPreferredModel();
  const candidates = Array.from(
    new Set(
      [cachedWorkingModel, preferred, ...GEMINI_FALLBACK_MODELS].filter(
        (m): m is string => Boolean(m)
      )
    )
  );

  let lastError: Error | null = null;

  for (const model of candidates) {
    try {
      const rawText = await runSingleStructuredCall({
        apiKey,
        model,
        parts,
        timeoutMs,
      });
      cachedWorkingModel = model;
      return parseGeminiJson<T>(rawText);
    } catch (err: any) {
      const status = Number(err?.status || 0);
      const message =
        err instanceof Error && err.name === 'AbortError'
          ? `${model} zaman aşımına uğradı.`
          : err?.message || String(err);

      if (isAuthKeyError(status, message)) {
        throw new Error(
          'Gemini API anahtarı geçersiz görünüyor. Lütfen Ayarlar veya .env üzerinden geçerli bir anahtar girin.'
        );
      }

      if (cachedWorkingModel === model) {
        cachedWorkingModel = null;
      }
      lastError = err instanceof Error ? err : new Error(message);
    }
  }

  throw new Error(
    `Gemini Flash modelleri yanıt vermedi (${candidates.join(' → ')}): ${
      lastError?.message || 'Bilinmeyen hata'
    }`
  );
}

function normalizeMealItem(raw: Record<string, unknown>, idx: number): DietMealItem {
  const grams = Math.max(1, Math.round(Number(raw.grams) || 100));
  const unit = typeof raw.unit === 'string' && raw.unit.trim() ? raw.unit.trim() : 'g';
  const displayAmount =
    typeof raw.displayAmount === 'string' && raw.displayAmount.trim()
      ? raw.displayAmount.trim()
      : `${grams} ${unit}`;

  return {
    id: `ai-item-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Besin',
    grams,
    unit,
    displayAmount,
    calories: roundMacro(Number(raw.calories) || 0),
    protein: roundMacro(Number(raw.protein) || 0),
    carbs: roundMacro(Number(raw.carbs) || 0),
    fat: roundMacro(Number(raw.fat) || 0),
    fiber: roundMacro(Number(raw.fiber) || 0),
  };
}

export async function parseDietPlanWithGemini(
  input: { text?: string; base64?: string; mimeType?: string },
  customApiKey?: string
): Promise<DietPlan> {
  const prompt = `Sen uzman bir Türkçe diyetisyen asistanısın. Verilen diyet programını (metin, fotoğraf veya PDF) yapılandırılmış günlük plana dönüştür.
Yalnızca geçerli JSON döndür, ek açıklama yazma.
Şema:
{
  "name": "string (diyet planı adı)",
  "dailyTargets": { "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number },
  "meals": [
    {
      "time": "HH:MM",
      "title": "string (ör: Kahvaltı, Öğle Yemeği, Ara Öğün, Akşam Yemeği)",
      "items": [
        { "name": "string (Türkçe besin adı)", "grams": number, "unit": "g|ml|adet|kase|dilim", "displayAmount": "string", "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number }
      ]
    }
  ]
}
Eğer günlük hedefler metinde açıkça yazmıyorsa, öğünlerdeki besinlerin makrolarını gerçekçi hesaplayıp toplamlarını dailyTargets olarak ver.`;

  const parts: GeminiPart[] = [{ text: prompt }];
  if (input.text?.trim()) {
    parts.push({ text: `Diyet metni:\n${input.text.trim()}` });
  }
  if (input.base64) {
    const cleaned = stripDataUrlHeader(
      input.base64,
      input.mimeType || 'application/pdf'
    );
    parts.push({
      inlineData: {
        mimeType: input.mimeType || cleaned.mimeType,
        data: cleaned.data,
      },
    });
  }

  const raw = await callGeminiStructured<{
    name?: string;
    dailyTargets?: Partial<MacroTotals>;
    meals?: Array<{
      time?: string;
      title?: string;
      items?: Array<Record<string, unknown>>;
    }>;
  }>(parts, customApiKey, DIET_PLAN_TIMEOUT_MS);

  const meals: DietMeal[] = (Array.isArray(raw.meals) ? raw.meals : []).map(
    (m, mIdx) => ({
      id: `meal-${Date.now()}-${mIdx}`,
      time: typeof m.time === 'string' && /^\d{2}:\d{2}$/.test(m.time) ? m.time : '12:00',
      title: typeof m.title === 'string' && m.title.trim() ? m.title.trim() : `Öğün ${mIdx + 1}`,
      items: (Array.isArray(m.items) ? m.items : []).map((it, iIdx) =>
        normalizeMealItem(it, mIdx * 20 + iIdx)
      ),
      alternatives: [],
    })
  );

  const allItems = meals.flatMap((m) => m.items);
  const computedSum = sumMealItemsMacros(allItems);
  const nowIso = new Date().toISOString();

  return {
    id: `plan-${Date.now()}`,
    name:
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim()
        : `Diyet Planı (${getTodayDateKey()})`,
    isActive: true,
    dailyTargets: {
      calories: roundMacro(Number(raw.dailyTargets?.calories) || computedSum.calories || 2000),
      protein: roundMacro(Number(raw.dailyTargets?.protein) || computedSum.protein || 140),
      carbs: roundMacro(Number(raw.dailyTargets?.carbs) || computedSum.carbs || 200),
      fat: roundMacro(Number(raw.dailyTargets?.fat) || computedSum.fat || 65),
      fiber: roundMacro(Number(raw.dailyTargets?.fiber) || computedSum.fiber || 28),
    },
    meals,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function analyzeFoodPhotoWithGemini(
  base64: string,
  mimeType: string,
  note?: string,
  customApiKey?: string
): Promise<{ mealName: string; items: DietMealItem[]; totals: MacroTotals }> {
  const prompt = `Sen bir Türkçe beslenme ve kalori analizi uzmanısın. Verilen yemek veya besin etiketi fotoğrafındaki yiyecekleri, tahmini porsiyon gramajlarını ve makrolarını çıkar.
Yalnızca JSON döndür:
{
  "mealName": "string (kısa Türkçe öğün adı)",
  "items": [
    { "name": "string", "grams": number, "unit": "g|ml|adet|kase|dilim", "displayAmount": "string", "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number }
  ]
}
${note?.trim() ? `Kullanıcı notu: ${note.trim()}` : ''}`;

  const cleanedImage = stripDataUrlHeader(base64, mimeType || 'image/jpeg');
  const raw = await callGeminiStructured<{
    mealName?: string;
    items?: Array<Record<string, unknown>>;
  }>(
    [
      { text: prompt },
      {
        inlineData: {
          mimeType: mimeType || cleanedImage.mimeType,
          data: cleanedImage.data,
        },
      },
    ],
    customApiKey
  );

  const items = (Array.isArray(raw.items) ? raw.items : []).map((it, idx) =>
    normalizeMealItem(it, idx)
  );
  return {
    mealName: raw.mealName?.trim() || 'Fotoğraf Öğünü',
    items,
    totals: sumMealItemsMacros(items),
  };
}

export async function parseNaturalMealWithGemini(
  input: { text?: string; audioBase64?: string; audioMimeType?: string },
  customApiKey?: string
): Promise<{ mealName: string; items: DietMealItem[]; totals: MacroTotals }> {
  const prompt = `Kullanıcının Türkçe olarak yazdığı veya sesli anlattığı öğünü ayrıştır ve her besinin tahmini gramaj ve makro besin değerlerini hesapla.
Yalnızca JSON döndür:
{
  "mealName": "string (ör: Öğle Öğünü)",
  "items": [
    { "name": "string", "grams": number, "unit": "g|ml|adet|kase|dilim", "displayAmount": "string", "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number }
  ]
}`;

  const parts: GeminiPart[] = [{ text: prompt }];
  if (input.text?.trim()) {
    parts.push({ text: `Kullanıcı ifadesi: "${input.text.trim()}"` });
  }
  if (input.audioBase64) {
    const cleanedAudio = stripDataUrlHeader(
      input.audioBase64,
      normalizeAudioMimeType(input.audioMimeType)
    );
    parts.push({
      inlineData: {
        mimeType: normalizeAudioMimeType(
          input.audioMimeType || cleanedAudio.mimeType
        ),
        data: cleanedAudio.data,
      },
    });
  }

  const raw = await callGeminiStructured<{
    mealName?: string;
    items?: Array<Record<string, unknown>>;
  }>(parts, customApiKey);

  const items = (Array.isArray(raw.items) ? raw.items : []).map((it, idx) =>
    normalizeMealItem(it, idx)
  );
  return {
    mealName: raw.mealName?.trim() || 'Hızlı Öğün',
    items,
    totals: sumMealItemsMacros(items),
  };
}

export async function matchCafeteriaMenuWithGemini(
  menuBase64: string,
  mimeType: string,
  activePlan: DietPlan,
  remainingMacros: MacroTotals,
  dislikedFoods: string[],
  customApiKey?: string
): Promise<CafeteriaRecommendation> {
  const prompt = `Yemekhane veya restoran menü fotoğrafını oku. Kullanıcının aktif diyet planı ve bugünkü kalan makrolarına en uygun seçimi ve porsiyon önerisini yap.
Aktif Plan Adı: ${activePlan.name}
Kalan Günlük Bütçe: ${remainingMacros.calories} kcal, ${remainingMacros.protein}g protein, ${remainingMacros.carbs}g karbonhidrat, ${remainingMacros.fat}g yağ, ${remainingMacros.fiber}g lif.
Sevilmeyen / Hariç Tutulan Besinler: ${dislikedFoods.length > 0 ? dislikedFoods.join(', ') : 'Yok'}.

Yalnızca JSON döndür:
{
  "mealTitle": "string (ör: Yemekhane Öğle Seçimi)",
  "portionAdvice": "string (ör: Pilavı yarım porsiyon al, çorbayı ekmeksiz iç)",
  "rationale": "string (kısa Türkçe gerekçe)",
  "suggestedItems": [
    { "name": "string", "grams": number, "unit": "g|ml|adet|kase", "displayAmount": "string", "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number }
  ]
}`;

  const cleanedMenu = stripDataUrlHeader(menuBase64, mimeType || 'image/jpeg');
  const raw = await callGeminiStructured<{
    mealTitle?: string;
    portionAdvice?: string;
    rationale?: string;
    suggestedItems?: Array<Record<string, unknown>>;
  }>(
    [
      { text: prompt },
      {
        inlineData: {
          mimeType: mimeType || cleanedMenu.mimeType,
          data: cleanedMenu.data,
        },
      },
    ],
    customApiKey
  );

  const suggestedItems = (
    Array.isArray(raw.suggestedItems) ? raw.suggestedItems : []
  ).map((it, idx) => normalizeMealItem(it, idx));

  return {
    mealTitle: raw.mealTitle?.trim() || 'Yemekhane Seçimi',
    portionAdvice: raw.portionAdvice?.trim() || 'Standart porsiyon uygulayın.',
    rationale:
      raw.rationale?.trim() ||
      'Kalan protein ve kalori bütçenize göre dengelendi.',
    suggestedItems,
    totals: sumMealItemsMacros(suggestedItems),
  };
}

export async function generateEveningRescueRecipes(
  remainingMacros: MacroTotals,
  fridgeItems: FridgeItem[],
  dislikedFoods: string[],
  customApiKey?: string
): Promise<RescueRecipeOption[]> {
  const fridgeSummary =
    fridgeItems.length > 0
      ? fridgeItems
          .slice(0, 35)
          .map((f) => `${f.name} (${f.quantity}${f.daysLeft <= 2 ? ', ACİL TÜKET' : ''})`)
          .join(', ')
      : 'Kiler bilgisi boş (temel ev malzemeleri varsayılabilir)';

  const prompt = `Sen pratik bir Türkçe diyet şefisin. Kullanıcının bugünkü KALAN makrolarına ve evdeki kiler stoğuna göre tam olarak 3 tarif öner: biri 10 dakikalık, biri 20 dakikalık, biri 35 dakikalık olsun.
Kalan Hedef: ${remainingMacros.calories} kcal, ${remainingMacros.protein}g protein, ${remainingMacros.carbs}g karbonhidrat, ${remainingMacros.fat}g yağ.
Kilerdeki Malzemeler: ${fridgeSummary}
Sevilmeyen Besinler (KESİNLİKLE KULLANMA): ${dislikedFoods.length > 0 ? dislikedFoods.join(', ') : 'Yok'}.

Yalnızca JSON döndür:
{
  "recipes": [
    {
      "durationMinutes": 10,
      "title": "string",
      "description": "string (1-2 cümle)",
      "usedFridgeNames": ["string"],
      "missingIngredients": ["string"],
      "steps": ["string", "string", "string"],
      "ingredients": [
        { "name": "string", "grams": number, "unit": "g|ml|adet|kase", "displayAmount": "string", "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number }
      ]
    }
  ]
}`;

  const raw = await callGeminiStructured<{
    recipes?: Array<{
      durationMinutes?: number;
      title?: string;
      description?: string;
      usedFridgeNames?: string[];
      missingIngredients?: string[];
      steps?: string[];
      ingredients?: Array<Record<string, unknown>>;
    }>;
  }>([{ text: prompt }], customApiKey);

  const durations: Array<10 | 20 | 35> = [10, 20, 35];
  return (Array.isArray(raw.recipes) ? raw.recipes : [])
    .slice(0, 3)
    .map((r, idx) => {
      const ingredients = (
        Array.isArray(r.ingredients) ? r.ingredients : []
      ).map((it, iIdx) => normalizeMealItem(it, idx * 20 + iIdx));
      const dur =
        r.durationMinutes === 10 ||
        r.durationMinutes === 20 ||
        r.durationMinutes === 35
          ? r.durationMinutes
          : durations[idx] || 20;

      return {
        id: `rescue-${Date.now()}-${idx}`,
        durationMinutes: dur,
        title: r.title?.trim() || `${dur} Dakikalık Kurtarıcı Öğün`,
        description: r.description?.trim() || 'Kalan makro hedeflerinize uygun pratik tarif.',
        ingredients,
        usedFridgeNames: Array.isArray(r.usedFridgeNames)
          ? r.usedFridgeNames
          : [],
        missingIngredients: Array.isArray(r.missingIngredients)
          ? r.missingIngredients
          : [],
        steps: Array.isArray(r.steps) ? r.steps : [],
        totals: sumMealItemsMacros(ingredients),
      };
    });
}
