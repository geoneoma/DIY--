import { ProductNutritionPer100g } from '../types';

export interface OpenFoodFactsMealProduct {
  barcode: string;
  name: string;
  brand: string;
  quantityText: string;
  packageGrams: number;
  imageUrl?: string;
  nutritionPer100g: Required<
    Pick<
      ProductNutritionPer100g,
      'energyKcal' | 'proteinG' | 'carbsG' | 'fatG' | 'fiberG'
    >
  >;
}

interface RawOffProduct {
  product_name_tr?: string;
  product_name?: string;
  generic_name_tr?: string;
  generic_name?: string;
  brands?: string;
  quantity?: string;
  product_quantity?: number | string;
  product_quantity_unit?: string;
  image_front_small_url?: string;
  image_front_url?: string;
  nutriments?: Record<string, unknown>;
}

interface RawOffResponse {
  status?: number;
  product?: RawOffProduct;
}

function toFiniteNumber(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val.replace(',', '.'));
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function extractPackageGrams(product: RawOffProduct): {
  quantityText: string;
  packageGrams: number;
} {
  const qtyStr = product.quantity?.trim();
  if (qtyStr) {
    const m = qtyStr.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|lt|l|cl)/i);
    if (m) {
      let val = parseFloat(m[1].replace(',', '.'));
      const unit = m[2].toLowerCase();
      if (unit === 'kg' || unit === 'lt' || unit === 'l') val *= 1000;
      if (unit === 'cl') val *= 10;
      if (Number.isFinite(val) && val > 0) {
        return { quantityText: qtyStr, packageGrams: Math.round(val) };
      }
    }
  }

  const num = toFiniteNumber(product.product_quantity);
  const unit = product.product_quantity_unit?.trim().toLowerCase();
  if (num && num > 0) {
    if (unit === 'kg' || unit === 'l' || unit === 'lt') {
      return {
        quantityText: `${num} ${unit}`,
        packageGrams: Math.round(num * 1000),
      };
    }
    if (unit === 'cl') {
      return {
        quantityText: `${num} cl`,
        packageGrams: Math.round(num * 10),
      };
    }
    return {
      quantityText: `${num} ${unit || 'g'}`,
      packageGrams: Math.round(num),
    };
  }

  return { quantityText: '100 g', packageGrams: 100 };
}

export async function lookupBarcodeOpenFoodFacts(
  barcode: string
): Promise<OpenFoodFactsMealProduct | null> {
  const clean = barcode.trim();
  if (!clean) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'DIY-AT-Nutrition/1.0 (Android)',
        },
      }
    );

    if (!res.ok) return null;
    const data = (await res.json()) as RawOffResponse;
    if (data.status !== 1 || !data.product) return null;

    const p = data.product;
    const n = p.nutriments ?? {};
    const kcal =
      toFiniteNumber(n['energy-kcal_100g']) ??
      toFiniteNumber(n['energy-kcal']) ??
      (toFiniteNumber(n['energy_100g']) !== undefined
        ? Math.round((toFiniteNumber(n['energy_100g']) as number) / 4.184)
        : 0);

    const protein = toFiniteNumber(n.proteins_100g) ?? 0;
    const carbs = toFiniteNumber(n.carbohydrates_100g) ?? 0;
    const fat = toFiniteNumber(n.fat_100g) ?? 0;
    const fiber = toFiniteNumber(n.fiber_100g) ?? 0;

    const name =
      p.product_name_tr?.trim() ||
      p.product_name?.trim() ||
      p.generic_name_tr?.trim() ||
      p.generic_name?.trim() ||
      `Ürün (${clean})`;

    const brand = p.brands?.split(',')[0]?.trim() || '';
    const { quantityText, packageGrams } = extractPackageGrams(p);

    return {
      barcode: clean,
      name,
      brand,
      quantityText,
      packageGrams,
      imageUrl: p.image_front_small_url || p.image_front_url,
      nutritionPer100g: {
        energyKcal: Math.round(kcal),
        proteinG: Math.round(protein * 10) / 10,
        carbsG: Math.round(carbs * 10) / 10,
        fatG: Math.round(fat * 10) / 10,
        fiberG: Math.round(fiber * 10) / 10,
      },
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
