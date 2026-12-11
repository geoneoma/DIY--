import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppSettings,
  DietPlan,
  HouseSharedData,
  MealLogEntry,
  SyncQueueAction,
} from '../types';
import {
  DEFAULT_DIET_PLAN,
  DEFAULT_SETTINGS,
  EMPTY_HOUSE_DATA,
} from '../utils/initialData';

const KEYS = {
  PLANS: '@diyat/plans_v1',
  LOGS: '@diyat/logs_v1',
  SETTINGS: '@diyat/settings_v1',
  HOUSE_CACHE: '@diyat/house_cache_v1',
  SYNC_QUEUE: '@diyat/sync_queue_v1',
} as const;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors silently in local cache
  }
}

export async function loadDietPlans(): Promise<DietPlan[]> {
  const plans = await readJson<DietPlan[]>(KEYS.PLANS, []);
  if (!Array.isArray(plans) || plans.length === 0) {
    return [DEFAULT_DIET_PLAN];
  }
  return plans;
}

export async function saveDietPlans(plans: DietPlan[]): Promise<void> {
  await writeJson(KEYS.PLANS, plans);
}

export async function loadLogsByDate(): Promise<Record<string, MealLogEntry[]>> {
  const logs = await readJson<Record<string, MealLogEntry[]>>(KEYS.LOGS, {});
  return logs && typeof logs === 'object' ? logs : {};
}

export async function saveLogsByDate(
  logsByDate: Record<string, MealLogEntry[]>
): Promise<void> {
  await writeJson(KEYS.LOGS, logsByDate);
}

export async function loadSettings(): Promise<AppSettings> {
  const stored = await readJson<Partial<AppSettings>>(KEYS.SETTINGS, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    themeSchedule: {
      ...DEFAULT_SETTINGS.themeSchedule,
      ...(stored.themeSchedule ?? {}),
    },
    customFirebaseConfig: {
      ...DEFAULT_SETTINGS.customFirebaseConfig,
      ...(stored.customFirebaseConfig ?? {}),
    },
    dislikedFoods: Array.isArray(stored.dislikedFoods)
      ? stored.dislikedFoods
      : DEFAULT_SETTINGS.dislikedFoods,
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await writeJson(KEYS.SETTINGS, settings);
}

export async function loadHouseCache(): Promise<HouseSharedData> {
  const cached = await readJson<HouseSharedData>(
    KEYS.HOUSE_CACHE,
    EMPTY_HOUSE_DATA
  );
  return {
    fridgeItems: Array.isArray(cached.fridgeItems) ? cached.fridgeItems : [],
    shoppingItems: Array.isArray(cached.shoppingItems)
      ? cached.shoppingItems
      : [],
    recipes: Array.isArray(cached.recipes) ? cached.recipes : [],
    restockRules: Array.isArray(cached.restockRules) ? cached.restockRules : [],
  };
}

export async function saveHouseCache(data: HouseSharedData): Promise<void> {
  await writeJson(KEYS.HOUSE_CACHE, data);
}

export async function loadSyncQueue(): Promise<SyncQueueAction[]> {
  const queue = await readJson<SyncQueueAction[]>(KEYS.SYNC_QUEUE, []);
  return Array.isArray(queue) ? queue : [];
}

export async function saveSyncQueue(queue: SyncQueueAction[]): Promise<void> {
  await writeJson(KEYS.SYNC_QUEUE, queue);
}
