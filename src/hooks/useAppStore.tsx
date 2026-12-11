import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ThemePalette } from '../config/theme';
import {
  AppSettings,
  DailyNutritionSummary,
  DietMeal,
  DietMealItem,
  DietPlan,
  HouseSharedData,
  MacroTotals,
  MealLogEntry,
  MealLogSource,
  SyncQueueAction,
  SyncStatus,
} from '../types';
import {
  calculateStreakDays,
  getTodayDateKey,
  pickNextMeal,
} from '../utils/dateHelpers';
import {
  DEFAULT_DIET_PLAN,
  DEFAULT_SETTINGS,
  EMPTY_HOUSE_DATA,
} from '../utils/initialData';
import { checkPantryWarningForMealItem } from '../utils/kitchenHelpers';
import {
  isCalorieGoalMet,
  roundMacro,
  sumLogEntriesMacros,
  sumMealItemsMacros,
} from '../utils/macroHelpers';
import {
  computeLocalPantryDeduction,
  computeLocalPantryRefund,
  deleteMealEntryRemote,
  isFirebaseConfigured,
  mergeShoppingItemsIntoHouse,
  resetFirebaseInstance,
  saveHouseSharedDataRemote,
  subscribeToMutfağimizHouse,
  syncDailySummaryAndRpgBridge,
  syncDietPlan,
  syncMealEntry,
} from '../services/firebaseService';
import {
  loadDietPlans,
  loadHouseCache,
  loadLogsByDate,
  loadSettings,
  loadSyncQueue,
  saveDietPlans,
  saveHouseCache,
  saveLogsByDate,
  saveSettings,
  saveSyncQueue,
} from '../services/storageService';
import { useScheduledTheme } from './useScheduledTheme';

export interface UndoToastState {
  id: string;
  message: string;
  dateKey: string;
  entryId: string;
}

export interface AppAlertItem {
  id: string;
  title: string;
  detail: string;
  tone: 'warning' | 'info';
}

interface AppStoreValue {
  ready: boolean;
  isDark: boolean;
  theme: ThemePalette;
  settings: AppSettings;
  plans: DietPlan[];
  activePlan: DietPlan;
  selectedDateKey: string;
  setSelectedDateKey: (dateKey: string) => void;
  logsByDate: Record<string, MealLogEntry[]>;
  selectedDateLogs: MealLogEntry[];
  selectedDateTotals: MacroTotals;
  remainingMacros: MacroTotals;
  nextMeal: DietMeal | null;
  streakDays: number;
  houseData: HouseSharedData;
  syncStatus: SyncStatus;
  syncError: string | null;
  pendingSyncCount: number;
  undoToast: UndoToastState | null;
  alerts: AppAlertItem[];
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  saveOrActivatePlan: (plan: DietPlan) => Promise<void>;
  activatePlanById: (planId: string) => Promise<void>;
  updateActivePlanTargets: (targets: MacroTotals) => Promise<void>;
  logMealEntry: (params: {
    dateKey?: string;
    mealId?: string;
    mealName: string;
    source: MealLogSource;
    items: DietMealItem[];
    deductPantry: boolean;
    notes?: string;
  }) => Promise<MealLogEntry>;
  logHomeMealFromPlan: (meal: DietMeal) => Promise<void>;
  undoLastHomeMeal: () => Promise<void>;
  dismissUndoToast: () => void;
  deleteMealEntry: (dateKey: string, entryId: string) => Promise<void>;
  pushWeeklyShoppingToMutfağimiz: (
    items: Array<{ name: string; quantity: string; category?: HouseSharedData['fridgeItems'][number]['category'] }>
  ) => Promise<{ addedCount: number; syncedRemote: boolean }>;
  flushSyncQueue: () => Promise<number>;
  resetDateLogs: (dateKey: string) => Promise<void>;
  restoreDefaultPlan: () => Promise<void>;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [plans, setPlans] = useState<DietPlan[]>([DEFAULT_DIET_PLAN]);
  const [logsByDate, setLogsByDate] = useState<Record<string, MealLogEntry[]>>(
    {}
  );
  const [houseData, setHouseData] = useState<HouseSharedData>(EMPTY_HOUSE_DATA);
  const [syncQueue, setSyncQueue] = useState<SyncQueueAction[]>([]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(
    getTodayDateKey()
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('unconfigured');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<UndoToastState | null>(null);

  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logsRef = useRef(logsByDate);
  logsRef.current = logsByDate;
  const houseRef = useRef(houseData);
  houseRef.current = houseData;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const queueRef = useRef(syncQueue);
  queueRef.current = syncQueue;

  const { isDark, theme } = useScheduledTheme(
    settings.themeMode,
    settings.themeSchedule
  );

  // Hydrate offline state once at startup
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedPlans, loadedLogs, loadedSettings, loadedHouse, loadedQueue] =
        await Promise.all([
          loadDietPlans(),
          loadLogsByDate(),
          loadSettings(),
          loadHouseCache(),
          loadSyncQueue(),
        ]);

      if (!mounted) return;
      setPlans(loadedPlans);
      setLogsByDate(loadedLogs);
      setSettings(loadedSettings);
      setHouseData(loadedHouse);
      setSyncQueue(loadedQueue);
      setReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to Mutfağımız houses/{houseCode} document
  useEffect(() => {
    if (!ready) return;
    const unsub = subscribeToMutfağimizHouse(
      settings.houseCode || '482915',
      (remoteHouse) => {
        setHouseData(remoteHouse);
        void saveHouseCache(remoteHouse);
      },
      (status, errMsg) => {
        setSyncStatus(status);
        setSyncError(errMsg ?? null);
      },
      settings.customFirebaseConfig
    );
    return () => {
      unsub();
    };
  }, [ready, settings.houseCode, settings.customFirebaseConfig]);

  const enqueueSync = useCallback(async (action: SyncQueueAction) => {
    const next = [...queueRef.current, action];
    queueRef.current = next;
    setSyncQueue(next);
    await saveSyncQueue(next);
  }, []);

  const executeQueueAction = useCallback(
    async (action: SyncQueueAction, fbCfg: AppSettings['customFirebaseConfig']) => {
      switch (action.type) {
        case 'upsert_plan':
          await syncDietPlan(action.payload, fbCfg);
          return;
        case 'upsert_entry':
          await syncMealEntry(
            action.payload.dateKey,
            action.payload.entry,
            fbCfg
          );
          return;
        case 'delete_entry':
          await deleteMealEntryRemote(
            action.payload.dateKey,
            action.payload.entryId,
            fbCfg
          );
          return;
        case 'sync_summary':
          await syncDailySummaryAndRpgBridge(
            action.payload,
            fbCfg,
            action.payload.date === getTodayDateKey()
          );
          return;
      }
    },
    []
  );

  const flushSyncQueue = useCallback(async (): Promise<number> => {
    const fbCfg = settingsRef.current.customFirebaseConfig;
    if (!isFirebaseConfigured(fbCfg) || queueRef.current.length === 0) {
      return 0;
    }

    const remaining: SyncQueueAction[] = [];
    let syncedCount = 0;

    for (const action of queueRef.current) {
      try {
        await executeQueueAction(action, fbCfg);
        syncedCount += 1;
      } catch {
        remaining.push(action);
      }
    }

    queueRef.current = remaining;
    setSyncQueue(remaining);
    await saveSyncQueue(remaining);
    return syncedCount;
  }, [executeQueueAction]);

  // Flush queued writes when connection becomes active
  useEffect(() => {
    if (ready && syncStatus === 'connected' && syncQueue.length > 0) {
      void flushSyncQueue();
    }
  }, [ready, syncStatus, syncQueue.length, flushSyncQueue]);

  const activePlan = useMemo(
    () => plans.find((p) => p.isActive) || plans[0] || DEFAULT_DIET_PLAN,
    [plans]
  );

  const selectedDateLogs = useMemo(
    () => logsByDate[selectedDateKey] || [],
    [logsByDate, selectedDateKey]
  );

  const selectedDateTotals = useMemo(
    () => sumLogEntriesMacros(selectedDateLogs),
    [selectedDateLogs]
  );

  const remainingMacros = useMemo<MacroTotals>(
    () => ({
      calories: Math.max(
        0,
        roundMacro(activePlan.dailyTargets.calories - selectedDateTotals.calories)
      ),
      protein: Math.max(
        0,
        roundMacro(activePlan.dailyTargets.protein - selectedDateTotals.protein)
      ),
      carbs: Math.max(
        0,
        roundMacro(activePlan.dailyTargets.carbs - selectedDateTotals.carbs)
      ),
      fat: Math.max(
        0,
        roundMacro(activePlan.dailyTargets.fat - selectedDateTotals.fat)
      ),
      fiber: Math.max(
        0,
        roundMacro(activePlan.dailyTargets.fiber - selectedDateTotals.fiber)
      ),
    }),
    [activePlan.dailyTargets, selectedDateTotals]
  );

  const nextMeal = useMemo(
    () => pickNextMeal(activePlan.meals, selectedDateLogs),
    [activePlan.meals, selectedDateLogs]
  );

  const streakDays = useMemo(
    () => calculateStreakDays(logsByDate),
    [logsByDate]
  );

  const buildSummary = useCallback(
    (dateKey: string, entries: MealLogEntry[]): DailyNutritionSummary => {
      const totals = sumLogEntriesMacros(entries);
      const targetCalories = activePlan.dailyTargets.calories;
      return {
        date: dateKey,
        consumedCalories: totals.calories,
        consumedProtein: totals.protein,
        consumedCarbs: totals.carbs,
        consumedFat: totals.fat,
        consumedFiber: totals.fiber,
        targetCalories,
        isGoalMet: isCalorieGoalMet(totals.calories, targetCalories),
        updatedAt: new Date().toISOString(),
      };
    },
    [activePlan.dailyTargets.calories]
  );

  const syncSummarySafe = useCallback(
    async (dateKey: string, entries: MealLogEntry[]) => {
      const summary = buildSummary(dateKey, entries);
      const fbCfg = settingsRef.current.customFirebaseConfig;
      const isToday = dateKey === getTodayDateKey();

      if (!isFirebaseConfigured(fbCfg)) return;

      try {
        await syncDailySummaryAndRpgBridge(summary, fbCfg, isToday);
      } catch {
        await enqueueSync({
          id: `q-sum-${Date.now()}`,
          type: 'sync_summary',
          payload: summary,
          createdAt: new Date().toISOString(),
        });
      }
    },
    [buildSummary, enqueueSync]
  );

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const fbChanged = Boolean(patch.customFirebaseConfig);
      const next: AppSettings = {
        ...settingsRef.current,
        ...patch,
        themeSchedule: {
          ...settingsRef.current.themeSchedule,
          ...(patch.themeSchedule ?? {}),
        },
        customFirebaseConfig: {
          ...settingsRef.current.customFirebaseConfig,
          ...(patch.customFirebaseConfig ?? {}),
        },
      };

      if (fbChanged) {
        await resetFirebaseInstance();
      }
      settingsRef.current = next;
      setSettings(next);
      await saveSettings(next);
    },
    []
  );

  const saveOrActivatePlan = useCallback(
    async (plan: DietPlan) => {
      const normalized: DietPlan = {
        ...plan,
        isActive: true,
        updatedAt: new Date().toISOString(),
      };
      const nextPlans = [
        normalized,
        ...plans
          .filter((p) => p.id !== normalized.id)
          .map((p) => ({ ...p, isActive: false })),
      ];
      setPlans(nextPlans);
      await saveDietPlans(nextPlans);

      const fbCfg = settingsRef.current.customFirebaseConfig;
      if (isFirebaseConfigured(fbCfg)) {
        try {
          await syncDietPlan(normalized, fbCfg);
        } catch {
          await enqueueSync({
            id: `q-plan-${Date.now()}`,
            type: 'upsert_plan',
            payload: normalized,
            createdAt: new Date().toISOString(),
          });
        }
      }
    },
    [enqueueSync, plans]
  );

  const activatePlanById = useCallback(
    async (planId: string) => {
      const nextPlans = plans.map((p) => ({
        ...p,
        isActive: p.id === planId,
      }));
      setPlans(nextPlans);
      await saveDietPlans(nextPlans);
      const target = nextPlans.find((p) => p.id === planId);
      if (target && isFirebaseConfigured(settingsRef.current.customFirebaseConfig)) {
        try {
          await syncDietPlan(target, settingsRef.current.customFirebaseConfig);
        } catch {
          // ignore
        }
      }
    },
    [plans]
  );

  const updateActivePlanTargets = useCallback(
    async (targets: MacroTotals) => {
      const updated: DietPlan = {
        ...activePlan,
        dailyTargets: targets,
        updatedAt: new Date().toISOString(),
      };
      await saveOrActivatePlan(updated);
    },
    [activePlan, saveOrActivatePlan]
  );

  const logMealEntry = useCallback(
    async (params: {
      dateKey?: string;
      mealId?: string;
      mealName: string;
      source: MealLogSource;
      items: DietMealItem[];
      deductPantry: boolean;
      notes?: string;
    }): Promise<MealLogEntry> => {
      const dateKey = params.dateKey || selectedDateKey;
      const totals = sumMealItemsMacros(params.items);
      const fbCfg = settingsRef.current.customFirebaseConfig;

      let deductedItems: MealLogEntry['deductedItems'] = [];
      let pantryDeducted = false;

      if (params.deductPantry && houseRef.current.fridgeItems.length > 0) {
        const res = computeLocalPantryDeduction(houseRef.current, params.items);
        if (res.deductedItems.length > 0) {
          deductedItems = res.deductedItems;
          pantryDeducted = true;
          houseRef.current = res.nextHouse;
          setHouseData(res.nextHouse);
          await saveHouseCache(res.nextHouse);
          if (isFirebaseConfigured(fbCfg)) {
            saveHouseSharedDataRemote(
              settingsRef.current.houseCode || '482915',
              res.nextHouse,
              fbCfg
            ).catch(() => {});
          }
        }
      }

      const entry: MealLogEntry = {
        id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dateKey,
        ...(params.mealId ? { mealId: params.mealId } : {}),
        mealName: params.mealName,
        source: params.source,
        items: params.items,
        totals,
        pantryDeducted,
        deductedItems,
        timestamp: new Date().toISOString(),
        ...(params.notes ? { notes: params.notes } : {}),
      };

      const existing = logsRef.current[dateKey] || [];
      const nextDateEntries = [entry, ...existing];
      const nextLogs = { ...logsRef.current, [dateKey]: nextDateEntries };

      logsRef.current = nextLogs;
      setLogsByDate(nextLogs);
      await saveLogsByDate(nextLogs);

      if (isFirebaseConfigured(fbCfg)) {
        try {
          await syncMealEntry(dateKey, entry, fbCfg);
        } catch {
          await enqueueSync({
            id: `q-ent-${Date.now()}`,
            type: 'upsert_entry',
            payload: { dateKey, entry },
            createdAt: new Date().toISOString(),
          });
        }
      }

      await syncSummarySafe(dateKey, nextDateEntries);
      return entry;
    },
    [enqueueSync, selectedDateKey, syncSummarySafe]
  );

  const deleteMealEntry = useCallback(
    async (dateKey: string, entryId: string) => {
      const existing = logsRef.current[dateKey] || [];
      const target = existing.find((e) => e.id === entryId);
      if (!target) return;

      const fbCfg = settingsRef.current.customFirebaseConfig;

      if (target.pantryDeducted && target.deductedItems.length > 0) {
        const refundedHouse = computeLocalPantryRefund(
          houseRef.current,
          target.deductedItems
        );
        houseRef.current = refundedHouse;
        setHouseData(refundedHouse);
        await saveHouseCache(refundedHouse);
        if (isFirebaseConfigured(fbCfg)) {
          saveHouseSharedDataRemote(
            settingsRef.current.houseCode || '482915',
            refundedHouse,
            fbCfg
          ).catch(() => {});
        }
      }

      const nextDateEntries = existing.filter((e) => e.id !== entryId);
      const nextLogs = { ...logsRef.current, [dateKey]: nextDateEntries };
      logsRef.current = nextLogs;
      setLogsByDate(nextLogs);
      await saveLogsByDate(nextLogs);

      if (isFirebaseConfigured(fbCfg)) {
        try {
          await deleteMealEntryRemote(dateKey, entryId, fbCfg);
        } catch {
          await enqueueSync({
            id: `q-del-${Date.now()}`,
            type: 'delete_entry',
            payload: { dateKey, entryId },
            createdAt: new Date().toISOString(),
          });
        }
      }

      await syncSummarySafe(dateKey, nextDateEntries);
    },
    [enqueueSync, syncSummarySafe]
  );

  const dismissUndoToast = useCallback(() => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoToast(null);
  }, []);

  const logHomeMealFromPlan = useCallback(
    async (meal: DietMeal) => {
      const entry = await logMealEntry({
        dateKey: selectedDateKey,
        mealId: meal.id,
        mealName: meal.title,
        source: 'diet_plan',
        items: meal.items,
        deductPantry: true,
      });

      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      const stockNote =
        entry.deductedItems.length > 0
          ? `${meal.title} kaydedildi & ${entry.deductedItems.length} ürün kilerden düşüldü`
          : `${meal.title} kaydedildi`;

      setUndoToast({
        id: `toast-${Date.now()}`,
        message: stockNote,
        dateKey: selectedDateKey,
        entryId: entry.id,
      });

      undoTimerRef.current = setTimeout(() => {
        setUndoToast(null);
      }, 5000);
    },
    [logMealEntry, selectedDateKey]
  );

  const undoLastHomeMeal = useCallback(async () => {
    const current = undoToast;
    dismissUndoToast();
    if (!current) return;
    await deleteMealEntry(current.dateKey, current.entryId);
  }, [deleteMealEntry, dismissUndoToast, undoToast]);

  const pushWeeklyShoppingToMutfağimiz = useCallback(
    async (
      items: Array<{
        name: string;
        quantity: string;
        category?: HouseSharedData['fridgeItems'][number]['category'];
      }>
    ) => {
      const { nextHouse, addedCount } = mergeShoppingItemsIntoHouse(
        houseRef.current,
        items
      );
      houseRef.current = nextHouse;
      setHouseData(nextHouse);
      await saveHouseCache(nextHouse);

      const fbCfg = settingsRef.current.customFirebaseConfig;
      let syncedRemote = false;
      if (isFirebaseConfigured(fbCfg)) {
        try {
          await saveHouseSharedDataRemote(
            settingsRef.current.houseCode || '482915',
            nextHouse,
            fbCfg
          );
          syncedRemote = true;
        } catch {
          syncedRemote = false;
        }
      }
      return { addedCount, syncedRemote };
    },
    []
  );

  const resetDateLogs = useCallback(
    async (dateKey: string) => {
      const entries = logsRef.current[dateKey] || [];
      for (const e of entries) {
        await deleteMealEntry(dateKey, e.id);
      }
    },
    [deleteMealEntry]
  );

  const restoreDefaultPlan = useCallback(async () => {
    await saveOrActivatePlan({
      ...DEFAULT_DIET_PLAN,
      updatedAt: new Date().toISOString(),
    });
  }, [saveOrActivatePlan]);

  const alerts = useMemo<AppAlertItem[]>(() => {
    const list: AppAlertItem[] = [];
    if (nextMeal && houseData.fridgeItems.length > 0) {
      for (const item of nextMeal.items) {
        const check = checkPantryWarningForMealItem(
          item.name,
          houseData.fridgeItems
        );
        if (check.status === 'low') {
          list.push({
            id: `low-${item.id}`,
            title: `${check.matchedName || item.name} azaldı`,
            detail: `Sıradaki "${nextMeal.title}" öğünü için Mutfağımız stoğu kritik seviyede.`,
            tone: 'warning',
          });
        } else if (check.status === 'missing') {
          list.push({
            id: `miss-${item.id}`,
            title: `${item.name} kilerde görünmüyor`,
            detail: `"${nextMeal.title}" öğünü için Mutfağımız dolabında eşleşme bulunamadı.`,
            tone: 'warning',
          });
        }
      }
    }
    if (syncQueue.length > 0) {
      list.push({
        id: 'sync-queue',
        title: `${syncQueue.length} işlem senkron bekliyor`,
        detail: 'İnternet ve Firebase bağlantısı aktif olduğunda otomatik gönderilecek.',
        tone: 'info',
      });
    }
    return list;
  }, [houseData.fridgeItems, nextMeal, syncQueue.length]);

  const value = useMemo<AppStoreValue>(
    () => ({
      ready,
      isDark,
      theme,
      settings,
      plans,
      activePlan,
      selectedDateKey,
      setSelectedDateKey,
      logsByDate,
      selectedDateLogs,
      selectedDateTotals,
      remainingMacros,
      nextMeal,
      streakDays,
      houseData,
      syncStatus,
      syncError,
      pendingSyncCount: syncQueue.length,
      undoToast,
      alerts,
      updateSettings,
      saveOrActivatePlan,
      activatePlanById,
      updateActivePlanTargets,
      logMealEntry,
      logHomeMealFromPlan,
      undoLastHomeMeal,
      dismissUndoToast,
      deleteMealEntry,
      pushWeeklyShoppingToMutfağimiz,
      flushSyncQueue,
      resetDateLogs,
      restoreDefaultPlan,
    }),
    [
      ready,
      isDark,
      theme,
      settings,
      plans,
      activePlan,
      selectedDateKey,
      logsByDate,
      selectedDateLogs,
      selectedDateTotals,
      remainingMacros,
      nextMeal,
      streakDays,
      houseData,
      syncStatus,
      syncError,
      syncQueue.length,
      undoToast,
      alerts,
      updateSettings,
      saveOrActivatePlan,
      activatePlanById,
      updateActivePlanTargets,
      logMealEntry,
      logHomeMealFromPlan,
      undoLastHomeMeal,
      dismissUndoToast,
      deleteMealEntry,
      pushWeeklyShoppingToMutfağimiz,
      flushSyncQueue,
      resetDateLogs,
      restoreDefaultPlan,
    ]
  );

  return (
    <AppStoreContext.Provider value={value}>
      {children}
    </AppStoreContext.Provider>
  );
};

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
