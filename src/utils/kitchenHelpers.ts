import { FridgeCategory, FridgeItem, ShoppingItem } from '../types';

export function guessCategory(name: string): FridgeCategory {
  const lower = name.toLocaleLowerCase('tr-TR');
  if (
    /(süt|peynir|yoğurt|tereyağ|yumurta|kaymak|labne|kefir|kaşar|sucuk|zeytin|bal|reçel|lor)/.test(
      lower
    )
  ) {
    return 'Süt & Kahvaltılık';
  }
  if (
    /(tavuk|et|kıyma|biftek|köfte|balık|somon|hindi|bonfile|ciğer|kuşbaşı|ton balığı)/.test(
      lower
    )
  ) {
    return 'Et & Tavuk';
  }
  if (
    /(domates|biber|salatalık|ıspanak|elma|muz|portakal|limon|patlıcan|kabak|marul|maydanoz|havuç|patates|soğan|sarımsak|üzüm|çilek|brokoli|avokado|roka)/.test(
      lower
    )
  ) {
    return 'Sebze & Meyve';
  }
  if (
    /(çorba|pilav|yemek|kalan|sarma|dolma|makarna sosu|börek|köftesi)/.test(
      lower
    )
  ) {
    return 'Kalan Yemekler';
  }
  return 'Temel Gıda';
}

export type BaseUnit = 'g' | 'ml' | 'adet' | 'paket';

export function parseQuantityToBase(
  raw: string
): { amount: number; baseUnit: BaseUnit } | null {
  const match = raw
    .trim()
    .match(/^(\d+(?:[.,]\d+)?)\s*([a-zA-ZçğıöşüÇĞİÖŞÜ\s]+)?/);
  if (!match) return null;

  const num = parseFloat(match[1].replace(',', '.'));
  if (Number.isNaN(num)) return null;

  const unitRaw = (match[2] || '').trim().toLocaleLowerCase('tr-TR');
  if (unitRaw === 'kg' || unitRaw === 'kilo' || unitRaw === 'kilogram') {
    return { amount: num * 1000, baseUnit: 'g' };
  }
  if (
    unitRaw === 'g' ||
    unitRaw === 'gr' ||
    unitRaw === 'gram' ||
    unitRaw === 'grams'
  ) {
    return { amount: num, baseUnit: 'g' };
  }
  if (
    unitRaw === 'l' ||
    unitRaw === 'lt' ||
    unitRaw === 'litre' ||
    unitRaw === 'liter' ||
    unitRaw === 'litres'
  ) {
    return { amount: num * 1000, baseUnit: 'ml' };
  }
  if (unitRaw === 'ml') {
    return { amount: num, baseUnit: 'ml' };
  }
  // Diyet porsiyon dönüşümleri (kiler karşılaştırması için)
  if (unitRaw === 'kase') {
    return { amount: num * 200, baseUnit: 'g' };
  }
  if (unitRaw === 'bardak' || unitRaw === 'su bardağı') {
    return { amount: num * 200, baseUnit: 'ml' };
  }
  if (unitRaw === 'yemek kaşığı' || unitRaw === 'yk') {
    return { amount: num * 15, baseUnit: 'g' };
  }
  if (unitRaw === 'tatlı kaşığı' || unitRaw === 'tk') {
    return { amount: num * 5, baseUnit: 'g' };
  }
  if (unitRaw === 'dilim') {
    return { amount: num * 30, baseUnit: 'g' };
  }
  if (
    unitRaw === 'paket' ||
    unitRaw === 'bağ' ||
    unitRaw === 'kutu' ||
    unitRaw === 'şişe'
  ) {
    return { amount: num, baseUnit: 'paket' };
  }
  if (
    unitRaw === 'pcs' ||
    unitRaw === 'piece' ||
    unitRaw === 'pieces' ||
    unitRaw === 'tane' ||
    unitRaw === 'porsiyon' ||
    unitRaw === 'adet' ||
    unitRaw === ''
  ) {
    return { amount: num, baseUnit: 'adet' };
  }
  return { amount: num, baseUnit: 'adet' };
}

export function formatBaseQuantity(amount: number, baseUnit: BaseUnit): string {
  if (baseUnit === 'g') {
    return amount >= 1000
      ? `${+(amount / 1000).toFixed(2)} kg`
      : `${Math.round(amount)} g`;
  }
  if (baseUnit === 'ml') {
    return amount >= 1000
      ? `${+(amount / 1000).toFixed(2)} lt`
      : `${Math.round(amount)} ml`;
  }
  return `${+amount.toFixed(2)} ${baseUnit}`;
}

export function normalizeTurkishText(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function asciiFoldTurkish(text: string): string {
  return normalizeTurkishText(text)
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

const MATCH_STOP_WORDS = new Set([
  'tam',
  'yagli',
  'yağlı',
  'yarim',
  'yarım',
  'taze',
  'dogal',
  'doğal',
  'organik',
  'adet',
  'paket',
  'kilo',
  'gram',
  'litre',
  'izgara',
  'haşlanmış',
  'haslanmis',
  'pişmiş',
  'pismis',
  'çiğ',
  'cig',
]);

function getMeaningfulTokens(text: string): string[] {
  return asciiFoldTurkish(text)
    .split(' ')
    .filter((t) => t.length >= 3 && !MATCH_STOP_WORDS.has(t));
}

function diceSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const bigramsA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }
  let intersection = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) || 0;
    if (count > 0) {
      bigramsA.set(bg, count - 1);
      intersection += 1;
    }
  }
  return (2 * intersection) / (a.length + b.length - 2);
}

export function findMatchingShoppingItemIds(
  productName: string,
  shoppingItems: ShoppingItem[],
  barcode?: string
): string[] {
  const cleanBarcode = barcode?.trim();
  const qNorm = normalizeTurkishText(productName);
  const qFold = asciiFoldTurkish(productName);
  const qTokens = getMeaningfulTokens(productName);

  const matchedIds: string[] = [];

  for (const item of shoppingItems) {
    if (cleanBarcode && item.barcode && item.barcode.trim() === cleanBarcode) {
      matchedIds.push(item.id);
      continue;
    }

    const iNorm = normalizeTurkishText(item.name);
    const iFold = asciiFoldTurkish(item.name);
    if (!qFold || !iFold) continue;

    if (qNorm === iNorm || qFold === iFold) {
      matchedIds.push(item.id);
      continue;
    }

    const minLen = Math.min(qFold.length, iFold.length);
    if (minLen >= 3 && (qFold.includes(iFold) || iFold.includes(qFold))) {
      matchedIds.push(item.id);
      continue;
    }

    const iTokens = getMeaningfulTokens(item.name);
    const hasTokenOverlap = qTokens.some((qt) =>
      iTokens.some(
        (it) =>
          qt === it ||
          (Math.min(qt.length, it.length) >= 4 &&
            (qt.startsWith(it.slice(0, 4)) || it.startsWith(qt.slice(0, 4))))
      )
    );
    if (hasTokenOverlap) {
      matchedIds.push(item.id);
    }
  }

  return matchedIds;
}

export function findBestFuzzyFridgeMatch(
  queryName: string,
  fridgeItems: FridgeItem[]
): FridgeItem | null {
  const qNorm = normalizeTurkishText(queryName);
  const qFold = asciiFoldTurkish(queryName);
  if (!qFold) return null;

  const qTokens = getMeaningfulTokens(queryName);
  let bestItem: FridgeItem | null = null;
  let bestScore = 0;

  for (const item of fridgeItems) {
    const fNorm = normalizeTurkishText(item.name);
    const fFold = asciiFoldTurkish(item.name);
    if (!fFold) continue;

    let score = 0;
    if (fNorm === qNorm || fFold === qFold) {
      score = 100;
    } else if (
      Math.min(fFold.length, qFold.length) >= 3 &&
      (fFold.includes(qFold) || qFold.includes(fFold))
    ) {
      score = 85;
    } else {
      const fTokens = getMeaningfulTokens(item.name);
      let tokenMatches = 0;
      for (const qt of qTokens) {
        const matched = fTokens.some(
          (ft) =>
            qt === ft ||
            (Math.min(qt.length, ft.length) >= 4 &&
              (qt.startsWith(ft.slice(0, 4)) || ft.startsWith(qt.slice(0, 4))))
        );
        if (matched) tokenMatches += 1;
      }

      if (tokenMatches > 0 && qTokens.length > 0) {
        score =
          60 +
          Math.round(
            (tokenMatches / Math.max(qTokens.length, fTokens.length)) * 20
          );
      } else {
        const sim = diceSimilarity(qFold, fFold);
        if (sim >= 0.72) {
          score = Math.round(sim * 80);
        }
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  return bestScore >= 60 ? bestItem : null;
}

export function checkPantryWarningForMealItem(
  itemName: string,
  fridgeItems: FridgeItem[]
): { status: 'ok' | 'low' | 'missing'; matchedName?: string } {
  if (fridgeItems.length === 0) return { status: 'ok' };
  const match = findBestFuzzyFridgeMatch(itemName, fridgeItems);
  if (!match) return { status: 'missing', matchedName: itemName };
  if (match.lowStock || match.daysLeft <= 1) {
    return { status: 'low', matchedName: match.name };
  }
  return { status: 'ok', matchedName: match.name };
}
