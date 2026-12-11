import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AlertsModal } from '../components/AlertsModal';
import { CalorieRing } from '../components/CalorieRing';
import { DailyTimeline } from '../components/DailyTimeline';
import { DatePickerHeader } from '../components/DatePickerHeader';
import { MacroGrid } from '../components/MacroGrid';
import { MealConfirmDraft, MealConfirmModal } from '../components/MealConfirmModal';
import { NextMealCard } from '../components/NextMealCard';
import { PlanAlternativesModal } from '../components/PlanAlternativesModal';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { useAppStore } from '../hooks/useAppStore';
import { DietMeal, DietMealAlternative } from '../types';
import { formatNumberTR, isCalorieGoalMet } from '../utils/macroHelpers';

interface TodayScreenProps {
  theme: ThemePalette;
  onNavigateQuickLog: (subTab: 'barcode' | 'photo' | 'voice' | 'cafeteria') => void;
}

export const TodayScreen: React.FC<TodayScreenProps> = ({
  theme,
  onNavigateQuickLog,
}) => {
  const {
    activePlan,
    selectedDateKey,
    setSelectedDateKey,
    selectedDateLogs,
    selectedDateTotals,
    nextMeal,
    streakDays,
    houseData,
    alerts,
    logHomeMealFromPlan,
    logMealEntry,
    deleteMealEntry,
  } = useAppStore();

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [altModalMeal, setAltModalMeal] = useState<DietMeal | null>(null);
  const [altModalOpen, setAltModalOpen] = useState(false);
  const [confirmDraft, setConfirmDraft] = useState<MealConfirmDraft | null>(
    null
  );

  const targetCalories = activePlan.dailyTargets.calories;
  const remainingCalories = Math.max(
    0,
    targetCalories - selectedDateTotals.calories
  );
  const goalMet = isCalorieGoalMet(
    selectedDateTotals.calories,
    targetCalories
  );

  const handlePlanChanged = (meal: DietMeal | null) => {
    setAltModalMeal(meal);
    setAltModalOpen(true);
  };

  const handleSelectAlternative = (alt: DietMealAlternative) => {
    const mealRef = altModalMeal;
    setAltModalOpen(false);
    setConfirmDraft({
      mealId: mealRef?.id,
      mealName: `${mealRef ? `${mealRef.title}: ` : ''}${alt.title}`,
      source: 'diet_plan',
      items: alt.items,
      defaultDeductPantry: true,
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <DatePickerHeader
          selectedDateKey={selectedDateKey}
          streakDays={streakDays}
          alertCount={alerts.length}
          theme={theme}
          onSelectDate={setSelectedDateKey}
          onPressAlerts={() => setAlertsOpen(true)}
        />

        {/* Kalori Bütçesi Kartı */}
        <View
          style={[
            styles.budgetCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              shadowColor: theme.shadowColor,
            },
          ]}
        >
          <CalorieRing
            consumed={selectedDateTotals.calories}
            target={targetCalories}
            theme={theme}
          />

          <View style={styles.budgetTable}>
            <Text style={[styles.budgetHeading, { color: theme.textPrimary }]}>
              Kalori Bütçesi
            </Text>

            <View style={styles.statRow}>
              <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                Hedef
              </Text>
              <Text
                style={[
                  styles.statValue,
                  TABULAR_NUMS,
                  { color: theme.textPrimary },
                ]}
              >
                {formatNumberTR(targetCalories)} kcal
              </Text>
            </View>

            <View style={styles.statRow}>
              <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                Yenen
              </Text>
              <Text
                style={[
                  styles.statValue,
                  TABULAR_NUMS,
                  { color: theme.accentDark },
                ]}
              >
                {formatNumberTR(selectedDateTotals.calories)} kcal
              </Text>
            </View>

            <View style={styles.statRow}>
              <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                Net Kalan
              </Text>
              <Text
                style={[
                  styles.statValue,
                  TABULAR_NUMS,
                  { color: theme.textPrimary },
                ]}
              >
                {formatNumberTR(remainingCalories)} kcal
              </Text>
            </View>

            <View
              style={[
                styles.goalPill,
                {
                  backgroundColor: goalMet
                    ? theme.accentSoft
                    : theme.cardElevated,
                },
              ]}
            >
              <Text
                style={[
                  styles.goalPillText,
                  {
                    color: goalMet ? theme.accentDark : theme.textMuted,
                  },
                ]}
              >
                {goalMet
                  ? '✓ Günlük Hedef Dengede'
                  : `${activePlan.name.slice(0, 22)}${
                      activePlan.name.length > 22 ? '…' : ''
                    }`}
              </Text>
            </View>
          </View>
        </View>

        {/* 4 Sütunlu Makro Kartları */}
        <MacroGrid
          consumed={selectedDateTotals}
          target={activePlan.dailyTargets}
          theme={theme}
        />

        {/* Sıradaki Öğün Karar Kartı */}
        <NextMealCard
          meal={nextMeal}
          fridgeItems={houseData.fridgeItems}
          theme={theme}
          onPressHome={(meal) => void logHomeMealFromPlan(meal)}
          onPressCafeteria={() => onNavigateQuickLog('cafeteria')}
          onPressPlanChanged={handlePlanChanged}
        />

        {/* Günün Kronolojik Akışı */}
        <DailyTimeline
          logs={selectedDateLogs}
          plannedMeals={activePlan.meals}
          nextMealId={nextMeal?.id}
          theme={theme}
          onDeleteLog={(entry) =>
            void deleteMealEntry(entry.dateKey, entry.id)
          }
          onQuickLogPlanned={(meal) =>
            setConfirmDraft({
              mealId: meal.id,
              mealName: meal.title,
              source: 'diet_plan',
              items: meal.items,
              defaultDeductPantry: true,
            })
          }
        />
      </ScrollView>

      <AlertsModal
        visible={alertsOpen}
        alerts={alerts}
        theme={theme}
        onClose={() => setAlertsOpen(false)}
      />

      <PlanAlternativesModal
        visible={altModalOpen}
        meal={altModalMeal}
        theme={theme}
        onClose={() => setAltModalOpen(false)}
        onSelectAlternative={handleSelectAlternative}
        onOpenQuickLog={(sub) => {
          setAltModalOpen(false);
          onNavigateQuickLog(sub);
        }}
      />

      <MealConfirmModal
        visible={Boolean(confirmDraft)}
        draft={confirmDraft}
        theme={theme}
        onClose={() => setConfirmDraft(null)}
        onConfirm={async (res) => {
          setConfirmDraft(null);
          await logMealEntry(res);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  budgetCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  budgetTable: {
    flex: 1,
    gap: 7,
  },
  budgetHeading: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  goalPill: {
    marginTop: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  goalPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
