import { DietMealItem, MacroTotals, MealLogEntry } from '../types';

export const EMPTY_MACROS: MacroTotals = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
};

export function roundMacro(val: number): number {
  return Math.max(0, Math.round(val));
}

export function sumMealItemsMacros(items: DietMealItem[]): MacroTotals {
  return items.reduce<MacroTotals>(
    (acc, item) => ({
      calories: roundMacro(acc.calories + (Number(item.calories) || 0)),
      protein: roundMacro(acc.protein + (Number(item.protein) || 0)),
      carbs: roundMacro(acc.carbs + (Number(item.carbs) || 0)),
      fat: roundMacro(acc.fat + (Number(item.fat) || 0)),
      fiber: roundMacro(acc.fiber + (Number(item.fiber) || 0)),
    }),
    { ...EMPTY_MACROS }
  );
}

export function sumLogEntriesMacros(entries: MealLogEntry[]): MacroTotals {
  return entries.reduce<MacroTotals>(
    (acc, entry) => ({
      calories: roundMacro(acc.calories + (Number(entry.totals.calories) || 0)),
      protein: roundMacro(acc.protein + (Number(entry.totals.protein) || 0)),
      carbs: roundMacro(acc.carbs + (Number(entry.totals.carbs) || 0)),
      fat: roundMacro(acc.fat + (Number(entry.totals.fat) || 0)),
      fiber: roundMacro(acc.fiber + (Number(entry.totals.fiber) || 0)),
    }),
    { ...EMPTY_MACROS }
  );
}

export function scaleMealItem(
  item: DietMealItem,
  multiplier: number
): DietMealItem {
  const safeMult = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
  return {
    ...item,
    grams: Math.max(1, Math.round(item.grams * safeMult)),
    calories: roundMacro(item.calories * safeMult),
    protein: roundMacro(item.protein * safeMult),
    carbs: roundMacro(item.carbs * safeMult),
    fat: roundMacro(item.fat * safeMult),
    fiber: roundMacro(item.fiber * safeMult),
  };
}

export function calculatePercent(consumed: number, target: number): number {
  if (!target || target <= 0) return 0;
  return Math.max(0, Math.min(999, Math.round((consumed / target) * 100)));
}

export function isCalorieGoalMet(
  consumedCalories: number,
  targetCalories: number
): boolean {
  if (!targetCalories || targetCalories <= 0) return false;
  const ratio = consumedCalories / targetCalories;
  return ratio >= 0.85 && ratio <= 1.1;
}

export function formatNumberTR(num: number): string {
  return Math.round(num).toLocaleString('tr-TR');
}
