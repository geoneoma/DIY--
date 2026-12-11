export const FIREBASE_COLLECTIONS = {
  DIET_PLANS: 'diet_plans',
  NUTRITION_LOGS: 'nutrition_logs',
  DAILY_NUTRITION_SUMMARY: 'daily_nutrition_summary',
  RPG_DAILY_BRIDGE: 'rpg_daily_bridge',
  RPG_MAIN_BRIDGE_DOC: 'main_bridge',
  HOUSES: 'houses',
  PANTRY_DEDUCTION_QUEUE: 'pantry_deduction_queue',
} as const;

export function getDietPlanPath(planId: string): string {
  return `${FIREBASE_COLLECTIONS.DIET_PLANS}/${planId}`;
}

export function getNutritionEntriesPath(dateKey: string): string {
  return `${FIREBASE_COLLECTIONS.NUTRITION_LOGS}/${dateKey}/entries`;
}

export function getDailySummaryPath(dateKey: string): string {
  return `${FIREBASE_COLLECTIONS.DAILY_NUTRITION_SUMMARY}/${dateKey}`;
}

export function getRpgBridgePath(): string {
  return `${FIREBASE_COLLECTIONS.RPG_DAILY_BRIDGE}/${FIREBASE_COLLECTIONS.RPG_MAIN_BRIDGE_DOC}`;
}

export function getHouseDocPath(houseCode: string): string {
  return `${FIREBASE_COLLECTIONS.HOUSES}/${houseCode}`;
}
