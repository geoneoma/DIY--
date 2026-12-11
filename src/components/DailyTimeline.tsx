import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { DietMeal, MealLogEntry, MealLogSource } from '../types';
import { formatTimeShort } from '../utils/dateHelpers';
import { sumMealItemsMacros } from '../utils/macroHelpers';

interface DailyTimelineProps {
  logs: MealLogEntry[];
  plannedMeals: DietMeal[];
  nextMealId?: string;
  theme: ThemePalette;
  onDeleteLog: (entry: MealLogEntry) => void;
  onQuickLogPlanned: (meal: DietMeal) => void;
}

const SOURCE_LABELS: Record<MealLogSource, string> = {
  diet_plan: 'Diyet Planı',
  cafeteria: 'Yemekhane',
  barcode: 'Barkod',
  photo: 'Fotoğraf',
  voice_text: 'Ses / Metin',
  rescue_recipe: 'Akşam Kurtarıcı',
};

export const DailyTimeline: React.FC<DailyTimelineProps> = ({
  logs,
  plannedMeals,
  nextMealId,
  theme,
  onDeleteLog,
  onQuickLogPlanned,
}) => {
  const completedMealIds = new Set(
    logs.map((l) => l.mealId).filter((id): id is string => Boolean(id))
  );

  const pendingMeals = plannedMeals.filter(
    (m) => !completedMealIds.has(m.id) && m.id !== nextMealId
  );

  return (
    <View style={styles.container}>
      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>
        Günün Akışı
      </Text>

      {logs.length === 0 && pendingMeals.length === 0 && (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            Bugün henüz öğün kaydı yok. Sıradaki öğün kartından veya "Ekle"
            sekmesinden başlayabilirsin.
          </Text>
        </View>
      )}

      {logs.map((entry) => (
        <View
          key={entry.id}
          style={[
            styles.rowCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.rowHeader}>
            <View style={styles.rowLeft}>
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={theme.accent}
              />
              <Text
                style={[styles.mealTitle, { color: theme.textPrimary }]}
                numberOfLines={1}
              >
                {entry.mealName}
              </Text>
            </View>
            <View style={styles.rowRight}>
              <Text
                style={[styles.timeText, TABULAR_NUMS, { color: theme.textMuted }]}
              >
                {formatTimeShort(entry.timestamp)}
              </Text>
              <TouchableOpacity
                onPress={() => onDeleteLog(entry)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons
                  name="trash-outline"
                  size={17}
                  color={theme.textMuted}
                />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View
              style={[
                styles.sourceBadge,
                { backgroundColor: theme.cardElevated },
              ]}
            >
              <Text style={[styles.sourceText, { color: theme.textSecondary }]}>
                {SOURCE_LABELS[entry.source]}
              </Text>
            </View>
            {entry.pantryDeducted && (
              <View
                style={[
                  styles.sourceBadge,
                  { backgroundColor: theme.accentSoft },
                ]}
              >
                <Text style={[styles.sourceText, { color: theme.accentDark }]}>
                  Kiler düşüldü ({entry.deductedItems.length})
                </Text>
              </View>
            )}
          </View>

          <Text
            style={[styles.itemsSummary, { color: theme.textMuted }]}
            numberOfLines={2}
          >
            {entry.items
              .map((i) => `${i.name} (${i.displayAmount || `${i.grams}${i.unit}`})`)
              .join(' · ')}
          </Text>

          <View style={styles.macroLine}>
            <Text
              style={[styles.kcalValue, TABULAR_NUMS, { color: theme.textPrimary }]}
            >
              {entry.totals.calories} kcal
            </Text>
            <Text
              style={[styles.macroValue, TABULAR_NUMS, { color: theme.textMuted }]}
            >
              P: {entry.totals.protein}g · K: {entry.totals.carbs}g · Y:{' '}
              {entry.totals.fat}g · L: {entry.totals.fiber}g
            </Text>
          </View>
        </View>
      ))}

      {pendingMeals.map((meal) => {
        const totals = sumMealItemsMacros(meal.items);
        return (
          <View
            key={meal.id}
            style={[
              styles.rowCard,
              styles.pendingCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={styles.rowHeader}>
              <View style={styles.rowLeft}>
                <Ionicons
                  name="time-outline"
                  size={18}
                  color={theme.textMuted}
                />
                <Text
                  style={[styles.mealTitle, { color: theme.textSecondary }]}
                  numberOfLines={1}
                >
                  {meal.title}
                </Text>
              </View>
              <Text
                style={[
                  styles.timeText,
                  TABULAR_NUMS,
                  { color: theme.textMuted },
                ]}
              >
                {meal.time}
              </Text>
            </View>
            <Text
              style={[styles.itemsSummary, { color: theme.textMuted }]}
              numberOfLines={2}
            >
              {meal.items
                .map((i) => `${i.name} (${i.displayAmount || `${i.grams}${i.unit}`})`)
                .join(' · ')}
            </Text>
            <View style={styles.pendingFooter}>
              <Text
                style={[
                  styles.macroValue,
                  TABULAR_NUMS,
                  { color: theme.textMuted },
                ]}
              >
                Planlı · {totals.calories} kcal · {totals.protein}g P
              </Text>
              <TouchableOpacity
                onPress={() => onQuickLogPlanned(meal)}
                style={[
                  styles.quickDoneBtn,
                  { backgroundColor: theme.accentSoft },
                ]}
              >
                <Text
                  style={[styles.quickDoneText, { color: theme.accentDark }]}
                >
                  Kaydet
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  rowCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    gap: 6,
  },
  pendingCard: {
    opacity: 0.85,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mealTitle: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  sourceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  sourceText: {
    fontSize: 11,
    fontWeight: '600',
  },
  itemsSummary: {
    fontSize: 12,
    lineHeight: 17,
  },
  macroLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  kcalValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  macroValue: {
    fontSize: 11,
    fontWeight: '500',
  },
  pendingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  quickDoneBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  quickDoneText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
