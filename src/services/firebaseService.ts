import { deleteApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import {
  FIREBASE_COLLECTIONS,
  getDailySummaryPath,
  getDietPlanPath,
  getNutritionEntriesPath,
  getRpgBridgePath,
} from '../config/firebaseCollections';
import {
  DailyNutritionSummary,
  DeductedPantryItem,
  DietMealItem,
  DietPlan,
  FirebaseOverrideConfig,
  FridgeItem,
  HouseSharedData,
  MealLogEntry,
  RpgDailyBridgeUpdate,
  ShoppingItem,
  SyncStatus,
} from '../types';
import {
  findBestFuzzyFridgeMatch,
  findMatchingShoppingItemIds,
  formatBaseQuantity,
  guessCategory,
  parseQuantityToBase,
} from '../utils/kitchenHelpers';

const CLIENT_ID = `diyat-${Math.random().toString(36).slice(2, 10)}`;
const FIRESTORE_TIMEOUT_MS = 10000;
const RPG_BRIDGE_TIMEOUT_MS = 8000;

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error(`${label} zaman aşımına uğradı.`)),
      ms
    );
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  });
}

let cachedDb: Firestore | null = null;
let cachedConfigKey = '';

function getEffectiveFirebaseConfig(override?: FirebaseOverrideConfig) {
  const apiKey =
    override?.apiKey?.trim() ||
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim() ||
    '';
  const authDomain =
    override?.authDomain?.trim() ||
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ||
    '';
  const projectId =
    override?.projectId?.trim() ||
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    '';
  const storageBucket =
    override?.storageBucket?.trim() ||
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
    '';
  const messagingSenderId =
    override?.messagingSenderId?.trim() ||
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    '';
  const appId =
    override?.appId?.trim() ||
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim() ||
    '';

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
  };
}

export function isFirebaseConfigured(
  override?: FirebaseOverrideConfig
): boolean {
  const cfg = getEffectiveFirebaseConfig(override);
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

export async function resetFirebaseInstance(): Promise<void> {
  cachedDb = null;
  cachedConfigKey = '';
  const apps = getApps();
  for (const app of apps) {
    try {
      await deleteApp(app);
    } catch {
      // ignore
    }
  }
}

export function getDb(override?: FirebaseOverrideConfig): Firestore | null {
  if (!isFirebaseConfigured(override)) return null;
  const cfg = getEffectiveFirebaseConfig(override);
  const key = JSON.stringify(cfg);

  if (cachedDb && cachedConfigKey === key) {
    return cachedDb;
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(cfg);
  cachedDb = getFirestore(app);
  cachedConfigKey = key;
  return cachedDb;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function testFirebaseConnection(
  houseCode: string,
  override?: FirebaseOverrideConfig
): Promise<{
  ok: boolean;
  houseExists: boolean;
  fridgeCount: number;
  message: string;
}> {
  const db = getDb(override);
  if (!db) {
    return {
      ok: false,
      houseExists: false,
      fridgeCount: 0,
      message:
        'Firebase yapılandırması eksik (.env veya Ayarlar üzerinden anahtarları girin).',
    };
  }

  try {
    const ref = doc(db, FIREBASE_COLLECTIONS.HOUSES, houseCode.trim());
    const snap = await withTimeout(
      getDoc(ref),
      FIRESTORE_TIMEOUT_MS,
      'Mutfağımız bağlantı testi'
    );
    if (!snap.exists()) {
      return {
        ok: true,
        houseExists: false,
        fridgeCount: 0,
        message: `Firestore bağlantısı başarılı, ancak "${houseCode}" ev kodu henüz oluşturulmamış.`,
      };
    }
    const data = snap.data() as Partial<HouseSharedData>;
    const count = Array.isArray(data.fridgeItems) ? data.fridgeItems.length : 0;
    return {
      ok: true,
      houseExists: true,
      fridgeCount: count,
      message: `Bağlantı başarılı! Mutfağımız (${houseCode}) dolabında ${count} ürün bulundu.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Bilinmeyen bağlantı hatası';
    return {
      ok: false,
      houseExists: false,
      fridgeCount: 0,
      message: `Bağlantı hatası: ${msg}`,
    };
  }
}

export function subscribeToMutfağimizHouse(
  houseCode: string,
  onData: (data: HouseSharedData) => void,
  onStatus: (status: SyncStatus, errorMessage?: string) => void,
  override?: FirebaseOverrideConfig
): Unsubscribe {
  const db = getDb(override);
  if (!db) {
    onStatus('unconfigured');
    return () => {};
  }

  onStatus('connecting');
  const ref = doc(db, FIREBASE_COLLECTIONS.HOUSES, houseCode.trim());

  return onSnapshot(
    ref,
    (snap) => {
      onStatus('connected');
      if (!snap.exists()) return;
      const raw = snap.data() as Partial<HouseSharedData> & {
        updatedBy?: string;
      };
      onData({
        fridgeItems: Array.isArray(raw.fridgeItems) ? raw.fridgeItems : [],
        shoppingItems: Array.isArray(raw.shoppingItems)
          ? raw.shoppingItems
          : [],
        recipes: Array.isArray(raw.recipes) ? raw.recipes : [],
        restockRules: Array.isArray(raw.restockRules)
          ? raw.restockRules
          : undefined,
      });
    },
    (err) => {
      onStatus('error', err.message);
    }
  );
}

export async function syncDietPlan(
  plan: DietPlan,
  override?: FirebaseOverrideConfig
): Promise<void> {
  const db = getDb(override);
  if (!db) return;
  const ref = doc(db, getDietPlanPath(plan.id));
  await withTimeout(
    setDoc(
      ref,
      stripUndefined({
        ...plan,
        updatedBy: CLIENT_ID,
        syncedAt: serverTimestamp(),
      }),
      { merge: true }
    ),
    FIRESTORE_TIMEOUT_MS,
    'Diyet planı senkronizasyonu'
  );
}

export async function syncMealEntry(
  dateKey: string,
  entry: MealLogEntry,
  override?: FirebaseOverrideConfig
): Promise<void> {
  const db = getDb(override);
  if (!db) return;
  const ref = doc(db, getNutritionEntriesPath(dateKey), entry.id);
  await withTimeout(
    setDoc(
      ref,
      stripUndefined({
        ...entry,
        syncedAt: serverTimestamp(),
      }),
      { merge: true }
    ),
    FIRESTORE_TIMEOUT_MS,
    'Öğün kaydı senkronizasyonu'
  );
}

export async function deleteMealEntryRemote(
  dateKey: string,
  entryId: string,
  override?: FirebaseOverrideConfig
): Promise<void> {
  const db = getDb(override);
  if (!db) return;
  const ref = doc(db, getNutritionEntriesPath(dateKey), entryId);
  await withTimeout(
    deleteDoc(ref),
    FIRESTORE_TIMEOUT_MS,
    'Öğün kaydı silme'
  );
}

export async function syncDailySummaryAndRpgBridge(
  summary: DailyNutritionSummary,
  override?: FirebaseOverrideConfig,
  updateRpgBridge = true
): Promise<void> {
  const db = getDb(override);
  if (!db) return;

  const summaryRef = doc(db, getDailySummaryPath(summary.date));
  await withTimeout(
    setDoc(summaryRef, stripUndefined(summary), { merge: true }),
    FIRESTORE_TIMEOUT_MS,
    'Günlük özet yazma'
  );

  if (!updateRpgBridge) return;

  const bridgePayload: RpgDailyBridgeUpdate = {
    todayCalories: summary.consumedCalories,
    targetCalories: summary.targetCalories,
    calorieGoalMet: summary.isGoalMet,
    nutritionUpdatedAt: summary.updatedAt,
  };
  const bridgeRef = doc(db, getRpgBridgePath());
  // Yalnızca belirtilen 4 alanı merge:true ile günceller, diğer alanlara dokunmaz
  await withTimeout(
    setDoc(bridgeRef, stripUndefined(bridgePayload), { merge: true }),
    RPG_BRIDGE_TIMEOUT_MS,
    'RPG Köprüsü yazma'
  );
}

export function computeLocalPantryDeduction(
  currentHouse: HouseSharedData,
  mealItems: DietMealItem[]
): {
  nextHouse: HouseSharedData;
  deductedItems: DeductedPantryItem[];
  deductedNames: string[];
  depletedNames: string[];
} {
  let nextFridge: FridgeItem[] = [...currentHouse.fridgeItems];
  let nextShopping: ShoppingItem[] = [...currentHouse.shoppingItems];
  const deductedItems: DeductedPantryItem[] = [];
  const deductedNames: string[] = [];
  const depletedNames: string[] = [];

  mealItems.forEach((mealItem, idx) => {
    const matched = findBestFuzzyFridgeMatch(mealItem.name, nextFridge);
    if (!matched) return;

    const previousSnapshot: FridgeItem = { ...matched };
    const stockParsed = parseQuantityToBase(matched.quantity);
    const consumedRaw = mealItem.displayAmount || `${mealItem.grams} ${mealItem.unit || 'g'}`;
    const consumedParsed = parseQuantityToBase(consumedRaw);

    let autoCreatedShoppingItemId: string | undefined;

    if (
      stockParsed &&
      consumedParsed &&
      stockParsed.baseUnit === consumedParsed.baseUnit
    ) {
      const remaining = stockParsed.amount - consumedParsed.amount;
      if (remaining <= 0) {
        nextFridge = nextFridge.filter((f) => f.id !== matched.id);
        depletedNames.push(matched.name);

        const existingShop = findMatchingShoppingItemIds(
          matched.name,
          nextShopping,
          matched.barcode
        );
        if (existingShop.length === 0) {
          const shopId = `s-diet-${Date.now()}-${idx}`;
          autoCreatedShoppingItemId = shopId;
          const cleanQty =
            matched.quantity.replace(/\s*\(.*?\)/g, '').trim() || consumedRaw;
          nextShopping = [
            {
              id: shopId,
              name: matched.name,
              quantity: cleanQty,
              category: matched.category || guessCategory(matched.name),
              checked: false,
              autoAdded: true,
              lowStockAlert: true,
              ...(matched.barcode ? { barcode: matched.barcode } : {}),
            },
            ...nextShopping,
          ];
        }
      } else {
        const lowThreshold =
          stockParsed.baseUnit === 'g' || stockParsed.baseUnit === 'ml'
            ? Math.max(stockParsed.amount * 0.25, 100)
            : Math.max(stockParsed.amount * 0.25, 1);
        nextFridge = nextFridge.map((f) =>
          f.id === matched.id
            ? {
                ...f,
                quantity: formatBaseQuantity(remaining, stockParsed.baseUnit),
                lowStock: remaining <= lowThreshold,
              }
            : f
        );
        deductedNames.push(matched.name);
      }
    } else {
      nextFridge = nextFridge.map((f) =>
        f.id === matched.id ? { ...f, lowStock: true } : f
      );
      deductedNames.push(matched.name);
    }

    deductedItems.push({
      pantryItemId: matched.id,
      name: matched.name,
      amount: mealItem.grams,
      unit: mealItem.unit || 'g',
      previousFridgeItem: previousSnapshot,
      autoCreatedShoppingItemId,
    });
  });

  return {
    nextHouse: {
      ...currentHouse,
      fridgeItems: nextFridge,
      shoppingItems: nextShopping,
    },
    deductedItems,
    deductedNames,
    depletedNames,
  };
}

export function computeLocalPantryRefund(
  currentHouse: HouseSharedData,
  deductedItems: DeductedPantryItem[]
): HouseSharedData {
  let nextFridge = [...currentHouse.fridgeItems];
  let nextShopping = [...currentHouse.shoppingItems];

  for (const d of deductedItems) {
    if (d.previousFridgeItem) {
      const existsIdx = nextFridge.findIndex((f) => f.id === d.pantryItemId);
      if (existsIdx >= 0) {
        nextFridge[existsIdx] = d.previousFridgeItem;
      } else {
        nextFridge = [d.previousFridgeItem, ...nextFridge];
      }
    }
    if (d.autoCreatedShoppingItemId) {
      nextShopping = nextShopping.filter(
        (s) => s.id !== d.autoCreatedShoppingItemId
      );
    }
  }

  return {
    ...currentHouse,
    fridgeItems: nextFridge,
    shoppingItems: nextShopping,
  };
}

export async function saveHouseSharedDataRemote(
  houseCode: string,
  houseData: HouseSharedData,
  override?: FirebaseOverrideConfig
): Promise<void> {
  const db = getDb(override);
  if (!db) return;

  const ref = doc(db, FIREBASE_COLLECTIONS.HOUSES, houseCode.trim());
  await withTimeout(
    setDoc(
      ref,
      stripUndefined({
        fridgeItems: houseData.fridgeItems,
        shoppingItems: houseData.shoppingItems,
        recipes: houseData.recipes,
        ...(houseData.restockRules
          ? { restockRules: houseData.restockRules }
          : {}),
        updatedBy: CLIENT_ID,
        updatedAt: serverTimestamp(),
      }),
      { merge: true }
    ),
    FIRESTORE_TIMEOUT_MS,
    'Mutfağımız kiler güncelleme'
  );
}

export function mergeShoppingItemsIntoHouse(
  currentHouse: HouseSharedData,
  newItems: Array<{
    name: string;
    quantity: string;
    category?: FridgeItem['category'];
  }>
): { nextHouse: HouseSharedData; addedCount: number } {
  let nextShopping = [...currentHouse.shoppingItems];
  let addedCount = 0;

  newItems.forEach((item, idx) => {
    const existing = findMatchingShoppingItemIds(item.name, nextShopping);
    if (existing.length > 0) return;

    nextShopping = [
      {
        id: `s-week-${Date.now()}-${idx}`,
        name: item.name,
        quantity: item.quantity,
        category: item.category || guessCategory(item.name),
        checked: false,
        autoAdded: true,
      },
      ...nextShopping,
    ];
    addedCount += 1;
  });

  return {
    nextHouse: {
      ...currentHouse,
      shoppingItems: nextShopping,
    },
    addedCount,
  };
}
