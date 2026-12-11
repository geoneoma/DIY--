export type FridgeCategory =
  | 'Süt & Kahvaltılık'
  | 'Sebze & Meyve'
  | 'Et & Tavuk'
  | 'Temel Gıda'
  | 'Kalan Yemekler';

export interface ProductNutritionPer100g {
  energyKcal?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  fiberG?: number;
  sugarG?: number;
  saltG?: number;
}

export interface FridgeItem {
  id: string;
  name: string;
  quantity: string;
  category: FridgeCategory;
  daysLeft: number;
  lowStock?: boolean;
  addedAt: string;
  barcode?: string;
  brand?: string;
  expiryDate?: string;
  nutritionPer100g?: ProductNutritionPer100g;
}

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: string;
  category: FridgeCategory;
  checked: boolean;
  autoAdded?: boolean;
  barcode?: string;
  lowStockAlert?: boolean;
}

export interface KitchenRecipe {
  id: string;
  title: string;
  duration: string;
  servings: string;
  ingredients: string[];
  description: string;
  isFavorite?: boolean;
}

export type RestockUnit = 'adet' | 'kg' | 'gr' | 'lt' | 'ml' | 'paket';

export interface AutoRestockRule {
  id: string;
  name: string;
  minAmount: number;
  unit: RestockUnit;
  buyQuantity: string;
  category: FridgeCategory;
  enabled: boolean;
}

export interface HouseSharedData {
  fridgeItems: FridgeItem[];
  shoppingItems: ShoppingItem[];
  recipes: KitchenRecipe[];
  restockRules?: AutoRestockRule[];
}

export interface WeeklyShoppingNeed {
  name: string;
  neededAmount: number;
  neededUnit: string;
  neededDisplay: string;
  inPantryDisplay: string;
  missingDisplay: string;
  hasShortage: boolean;
  category: FridgeCategory;
  selected: boolean;
}
