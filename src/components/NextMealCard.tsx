import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { DietMeal, FridgeItem } from '../types';
import { checkPantryWarningForMealItem } from '../utils/kitchenHelpers';
import { sumMealItemsMacros } from '../utils/macroHelpers';

interface NextMealCardProps {
  meal: DietMeal | null;
  fridgeItems: FridgeItem[];
  theme: ThemePalette;
  onPressHome: (meal: DietMeal) => void;
  onPressCafeteria: () => void;
  onPressPlanChanged: (meal: DietMeal | null) => void;
}

export const NextMealCard: React.FC<NextMealCardProps> = ({
  meal,
  fridgeItems,
  theme,
  onPressHome,
  onPressCafeteria,
  onPressPlanChanged,
}) => {
  const pantryWarnings = useMemo(() => {
    if (!meal || fridgeItems.length === 0) return [];
    const list: string[] = [];
    for (const item of meal.items) {
      const check = checkPantryWarningForMealItem(item.name, fridgeItems);
      if (check.status === 'low') {
        list.push(`${check.matchedName || item.name} azaldı (Mutfak)`);
      } else if (check.status === 'missing') {
        list.push(`${item.name} dolapta yok (Mutfak)`);
      }
    }
    return list;
  }, [fridgeItems, meal]);

  if (!meal) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <View style={styles.doneHeader}>
          <Ionicons name="checkmark-circle" size={22} color={theme.accent} />
          <Text style={[styles.doneTitle, { color: theme.textPrimary }]}>
            Planlı Tüm Öğünler Tamamlandı
          </Text>
        </View>
        <Text style={[styles.doneSub, { color: theme.textMuted }]}>
          Ekstra bir atıştırmalık veya kurtarıcı akşam öğünü eklemek istersen
          aşağıdan devam edebilirsin.
        </Text>
        <View style={styles.secondaryRow}>
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              {
                borderColor: theme.border,
                backgroundColor: theme.cardElevated,
              },
            ]}
            onPress={onPressCafeteria}
            activeOpacity={0.8}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
              🏢 Yemekhane Eşleştir
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              {
                borderColor: theme.border,
                backgroundColor: theme.cardElevated,
              },
            ]}
            onPress={() => onPressPlanChanged(null)}
            activeOpacity={0.8}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
              ➕ Serbest Öğün Ekle
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const totals = sumMealItemsMacros(meal.items);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.border,
          shadowColor: theme.shadowColor,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[styles.timePill, { backgroundColor: theme.accentSoft }]}
        >
          <Text
            style={[
              styles.timePillText,
              TABULAR_NUMS,
              { color: theme.accentDark },
            ]}
          >
            SIRADAKİ ÖĞÜN • {meal.time}
          </Text>
        </View>
        <Text
          style={[styles.kcalTag, TABULAR_NUMS, { color: theme.textMuted }]}
        >
          {totals.calories} kcal · {totals.protein}g P
        </Text>
      </View>

      {pantryWarnings.length > 0 && (
        <View
          style={[
            styles.warningBadge,
            { backgroundColor: theme.warningSoft },
          ]}
        >
          <Text style={[styles.warningText, { color: theme.warning }]}>
            ⚠️ {pantryWarnings[0]}
            {pantryWarnings.length > 1
              ? ` (+${pantryWarnings.length - 1} uyarı)`
              : ''}
          </Text>
        </View>
      )}

      <Text style={[styles.mealTitle, { color: theme.textPrimary }]}>
        {meal.title}
      </Text>

      <View style={styles.itemsList}>
        {meal.items.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <View
              style={[styles.dot, { backgroundColor: theme.accent }]}
            />
            <Text
              style={[styles.itemName, { color: theme.textSecondary }]}
              numberOfLines={1}
            >
              {item.name}
            </Text>
            <Text
              style={[
                styles.itemAmount,
                TABULAR_NUMS,
                { color: theme.textMuted },
              ]}
            >
              {item.displayAmount || `${item.grams} ${item.unit}`}
            </Text>
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
        onPress={() => onPressHome(meal)}
        activeOpacity={0.85}
      >
        <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
          🏠 Evde Yedim
        </Text>
      </TouchableOpacity>

      <View style={styles.secondaryRow}>
        <TouchableOpacity
          style={[
            styles.secondaryBtn,
            {
              borderColor: theme.border,
              backgroundColor: theme.cardElevated,
            },
          ]}
          onPress={onPressCafeteria}
          activeOpacity={0.8}
        >
          <Text
            style={[styles.secondaryBtnText, { color: theme.textPrimary }]}
          >
            🏢 Yemekhanedeyim
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.secondaryBtn,
            {
              borderColor: theme.border,
              backgroundColor: theme.cardElevated,
            },
          ]}
          onPress={() => onPressPlanChanged(meal)}
          activeOpacity={0.8}
        >
          <Text
            style={[styles.secondaryBtnText, { color: theme.textPrimary }]}
          >
            🔄 Plan Değişti
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  timePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  timePillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  kcalTag: {
    fontSize: 12,
    fontWeight: '600',
  },
  warningBadge: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  warningText: {
    fontSize: 12,
    fontWeight: '600',
  },
  mealTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
  },
  itemsList: {
    gap: 6,
    marginBottom: 14,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 8,
  },
  itemName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  itemAmount: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 8,
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  doneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  doneTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  doneSub: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
});
