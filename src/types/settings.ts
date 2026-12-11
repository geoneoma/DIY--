export type ThemeMode = 'light' | 'dark' | 'scheduled' | 'system';

export interface ThemeSchedule {
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}

export interface FirebaseOverrideConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface AppSettings {
  themeMode: ThemeMode;
  themeSchedule: ThemeSchedule;
  dislikedFoods: string[];
  houseCode: string;
  customGeminiKey: string;
  customFirebaseConfig: FirebaseOverrideConfig;
  streakTargetToleranceRatio: number;
}

export type SyncStatus = 'unconfigured' | 'connecting' | 'connected' | 'error';

export type SyncQueueAction =
  | {
      id: string;
      type: 'upsert_plan';
      payload: import('./nutrition').DietPlan;
      createdAt: string;
    }
  | {
      id: string;
      type: 'upsert_entry';
      payload: { dateKey: string; entry: import('./nutrition').MealLogEntry };
      createdAt: string;
    }
  | {
      id: string;
      type: 'delete_entry';
      payload: { dateKey: string; entryId: string };
      createdAt: string;
    }
  | {
      id: string;
      type: 'sync_summary';
      payload: import('./nutrition').DailyNutritionSummary;
      createdAt: string;
    };

export type AppTab = 'today' | 'plan' | 'quick-log' | 'kitchen' | 'settings';
