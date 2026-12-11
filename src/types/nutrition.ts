export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface DietMealItem {
  id: string;
  name: string;
  grams: number;
  unit: string;
  displayAmount?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface DietMealAlternative {
  id: string;
  title: string;
  items: DietMealItem[];
  totals: MacroTotals;
}

export interface DietMeal {
  id: string;
  time: string;
  title: string;
  items: DietMealItem[];
  alternatives: DietMealAlternative[];
}

export interface DietPlan {
  id: string;
  name: string;
  isActive: boolean;
  dailyTargets: MacroTotals;
  meals: DietMeal[];
  createdAt: string;
  updatedAt: string;
}

export type MealLogSource =
  | 'diet_plan'
  | 'cafeteria'
  | 'barcode'
  | 'photo'
  | 'voice_text'
  | 'rescue_recipe';

export interface DeductedPantryItem {
  pantryItemId: string;
  name: string;
  amount: number;
  unit: string;
  previousFridgeItem?: import('./kitchen').FridgeItem;
  autoCreatedShoppingItemId?: string;
}

export interface MealLogEntry {
  id: string;
  dateKey: string;
  mealId?: string;
  mealName: string;
  source: MealLogSource;
  items: DietMealItem[];
  totals: MacroTotals;
  pantryDeducted: boolean;
  deductedItems: DeductedPantryItem[];
  timestamp: string;
  notes?: string;
}

export interface DailyNutritionSummary {
  date: string;
  consumedCalories: number;
  consumedProtein: number;
  consumedCarbs: number;
  consumedFat: number;
  consumedFiber: number;
  targetCalories: number;
  isGoalMet: boolean;
  updatedAt: string;
}

export interface RpgDailyBridgeUpdate {
  todayCalories: number;
  targetCalories: number;
  calorieGoalMet: boolean;
  nutritionUpdatedAt: string;
}

export interface CafeteriaRecommendation {
  mealTitle: string;
  suggestedItems: DietMealItem[];
  totals: MacroTotals;
  rationale: string;
  portionAdvice: string;
}

export interface RescueRecipeOption {
  id: string;
  durationMinutes: 10 | 20 | 35;
  title: string;
  description: string;
  ingredients: DietMealItem[];
  usedFridgeNames: string[];
  missingIngredients: string[];
  steps: string[];
  totals: MacroTotals;
}
