import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MealConfirmDraft, MealConfirmModal } from '../components/MealConfirmModal';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { useAppStore } from '../hooks/useAppStore';
import { generateEveningRescueRecipes } from '../services/geminiService';
import { RescueRecipeOption, WeeklyShoppingNeed } from '../types';
import {
  findBestFuzzyFridgeMatch,
  formatBaseQuantity,
  guessCategory,
  normalizeTurkishText,
  parseQuantityToBase,
} from '../utils/kitchenHelpers';

interface RescueShoppingScreenProps {
  theme: ThemePalette;
}

export const RescueShoppingScreen: React.FC<RescueShoppingScreenProps> = ({
  theme,
}) => {
  const {
    activePlan,
    remainingMacros,
    houseData,
    settings,
    logMealEntry,
    pushWeeklyShoppingToMutfağimiz,
  } = useAppStore();

  const [section, setSection] = useState<'rescue' | 'shopping'>('rescue');
  const [recipesLoading, setRecipesLoading] = useState(false);
  const [recipes, setRecipes] = useState<RescueRecipeOption[]>([]);
  const [confirmDraft, setConfirmDraft] = useState<MealConfirmDraft | null>(
    null
  );
  const [deselectedNames, setDeselectedNames] = useState<Set<string>>(
    new Set()
  );
  const [pushingList, setPushingList] = useState(false);

  const weeklyNeeds = useMemo<WeeklyShoppingNeed[]>(() => {
    const map = new Map<
      string,
      {
        name: string;
        amount: number;
        baseUnit: 'g' | 'ml' | 'adet' | 'paket';
      }
    >();

    for (const meal of activePlan.meals) {
      for (const item of meal.items) {
        const key = normalizeTurkishText(item.name);
        if (!key) continue;
        const rawQty =
          item.displayAmount || `${item.grams} ${item.unit || 'g'}`;
        const parsed = parseQuantityToBase(rawQty) || {
          amount: item.grams || 100,
          baseUnit: 'g' as const,
        };
        const existing = map.get(key);
        if (existing && existing.baseUnit === parsed.baseUnit) {
          existing.amount += parsed.amount * 7;
        } else if (!existing) {
          map.set(key, {
            name: item.name,
            amount: parsed.amount * 7,
            baseUnit: parsed.baseUnit,
          });
        }
      }
    }

    const list: WeeklyShoppingNeed[] = [];
    for (const entry of map.values()) {
      const neededDisplay = formatBaseQuantity(entry.amount, entry.baseUnit);
      const match = findBestFuzzyFridgeMatch(entry.name, houseData.fridgeItems);

      let inPantryDisplay = 'Dolapta yok';
      let missingAmount = entry.amount;
      let hasShortage = true;

      if (match) {
        inPantryDisplay = match.quantity;
        const stockParsed = parseQuantityToBase(match.quantity);
        if (stockParsed && stockParsed.baseUnit === entry.baseUnit) {
          missingAmount = Math.max(0, entry.amount - stockParsed.amount);
          hasShortage = missingAmount > 0;
        } else {
          // Farklı birim; eksik olarak işaretle ama kullanıcı seçebilsin
          hasShortage = true;
        }
      }

      const missingDisplay = hasShortage
        ? formatBaseQuantity(missingAmount, entry.baseUnit)
        : 'Yeterli';

      list.push({
        name: entry.name,
        neededAmount: entry.amount,
        neededUnit: entry.baseUnit,
        neededDisplay,
        inPantryDisplay,
        missingDisplay,
        hasShortage,
        category: match?.category || guessCategory(entry.name),
        selected: hasShortage && !deselectedNames.has(entry.name),
      });
    }

    return list.sort((a, b) => Number(b.hasShortage) - Number(a.hasShortage));
  }, [activePlan.meals, deselectedNames, houseData.fridgeItems]);

  const handleGenerateRescue = async () => {
    setRecipesLoading(true);
    try {
      const result = await generateEveningRescueRecipes(
        remainingMacros,
        houseData.fridgeItems,
        settings.dislikedFoods,
        settings.customGeminiKey
      );
      setRecipes(result);
    } catch (err) {
      Alert.alert(
        'Tarif Önerisi Hatası',
        err instanceof Error ? err.message : 'Tarifler üretilemedi.'
      );
    } finally {
      setRecipesLoading(false);
    }
  };

  const toggleItemSelection = (name: string) => {
    setDeselectedNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const handlePushShoppingList = async () => {
    const selectedItems = weeklyNeeds
      .filter((n) => n.selected && n.hasShortage)
      .map((n) => ({
        name: n.name,
        quantity: n.missingDisplay,
        category: n.category,
      }));

    if (selectedItems.length === 0) {
      Alert.alert('Seçim Yok', 'Gönderilecek eksik malzeme seçilmedi.');
      return;
    }

    setPushingList(true);
    try {
      const res = await pushWeeklyShoppingToMutfağimiz(selectedItems);
      Alert.alert(
        'Alışveriş Listesi Güncellendi',
        `${res.addedCount} yeni eksik ürün Mutfağımız alışveriş listesine eklendi${
          res.syncedRemote ? ' ve buluta senkronize edildi.' : ' (yerel önbellek).'
        }`
      );
    } finally {
      setPushingList(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>
          Mutfak & Kurtarıcı
        </Text>

        <View style={styles.segmentRow}>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              {
                backgroundColor:
                  section === 'rescue' ? theme.accent : theme.card,
                borderColor:
                  section === 'rescue' ? theme.accent : theme.border,
              },
            ]}
            onPress={() => setSection('rescue')}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    section === 'rescue'
                      ? theme.accentText
                      : theme.textSecondary,
                },
              ]}
            >
              🍳 Akşam Kurtarıcı
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              {
                backgroundColor:
                  section === 'shopping' ? theme.accent : theme.card,
                borderColor:
                  section === 'shopping' ? theme.accent : theme.border,
              },
            ]}
            onPress={() => setSection('shopping')}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    section === 'shopping'
                      ? theme.accentText
                      : theme.textSecondary,
                },
              ]}
            >
              🛒 7 Günlük Alışveriş
            </Text>
          </TouchableOpacity>
        </View>

        {section === 'rescue' && (
          <View style={{ gap: 12 }}>
            <View
              style={[
                styles.card,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                Bugün Ne Yapacağımı Sen Seç
              </Text>
              <Text
                style={[styles.hint, TABULAR_NUMS, { color: theme.textMuted }]}
              >
                Kalan Makron: {remainingMacros.calories} kcal · P:{' '}
                {remainingMacros.protein}g · K: {remainingMacros.carbs}g · Y:{' '}
                {remainingMacros.fat}g
              </Text>
              <Text
                style={[styles.hint, TABULAR_NUMS, { color: theme.textMuted }]}
              >
                Mutfağımız dolap stoğu: {houseData.fridgeItems.length} ürün
                {settings.dislikedFoods.length > 0
                  ? ` · Hariç: ${settings.dislikedFoods.join(', ')}`
                  : ''}
              </Text>

              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                onPress={() => void handleGenerateRescue()}
                disabled={recipesLoading}
              >
                {recipesLoading ? (
                  <ActivityIndicator color={theme.accentText} />
                ) : (
                  <Text
                    style={[styles.primaryBtnText, { color: theme.accentText }]}
                  >
                    ✨ 10 / 20 / 35 Dk’lık 3 Tarif Öner
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            {recipes.map((r) => (
              <View
                key={r.id}
                style={[
                  styles.card,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              >
                <View style={styles.recipeHeader}>
                  <View
                    style={[
                      styles.durBadge,
                      { backgroundColor: theme.accentSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.durText,
                        TABULAR_NUMS,
                        { color: theme.accentDark },
                      ]}
                    >
                      ⏱ {r.durationMinutes} dk
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.kcalBadge,
                      TABULAR_NUMS,
                      { color: theme.textPrimary },
                    ]}
                  >
                    {r.totals.calories} kcal · {r.totals.protein}g P
                  </Text>
                </View>

                <Text style={[styles.recipeTitle, { color: theme.textPrimary }]}>
                  {r.title}
                </Text>
                <Text style={[styles.hint, { color: theme.textMuted }]}>
                  {r.description}
                </Text>

                {r.usedFridgeNames.length > 0 && (
                  <Text style={[styles.stockTag, { color: theme.accentDark }]}>
                    ✓ Dolaptan: {r.usedFridgeNames.join(', ')}
                  </Text>
                )}

                {r.steps.length > 0 && (
                  <View style={{ gap: 4 }}>
                    {r.steps.map((s, idx) => (
                      <Text
                        key={idx}
                        style={[styles.stepText, { color: theme.textSecondary }]}
                      >
                        {idx + 1}. {s}
                      </Text>
                    ))}
                  </View>
                )}

                <TouchableOpacity
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: theme.accentSoft,
                      borderColor: theme.accent,
                    },
                  ]}
                  onPress={() =>
                    setConfirmDraft({
                      mealName: r.title,
                      source: 'rescue_recipe',
                      items: r.ingredients,
                      defaultDeductPantry: true,
                    })
                  }
                >
                  <Text style={{ color: theme.accentDark, fontWeight: '700' }}>
                    Bu Tarifi Yaptım & Kaydet
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {section === 'shopping' && (
          <View style={{ gap: 12 }}>
            <View
              style={[
                styles.card,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
                7 Günlük Diyet Alışveriş Analizi
              </Text>
              <Text style={[styles.hint, { color: theme.textMuted }]}>
                "{activePlan.name}" planının 7 günlük malzeme ihtiyacı Mutfağımız
                dolap stoğunla kıyaslandı.
              </Text>

              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                onPress={() => void handlePushShoppingList()}
                disabled={pushingList}
              >
                {pushingList ? (
                  <ActivityIndicator color={theme.accentText} />
                ) : (
                  <Text
                    style={[styles.primaryBtnText, { color: theme.accentText }]}
                  >
                    Tek Tıkla Mutfağımız Alışveriş Listesine Ekle
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            {weeklyNeeds.map((item) => (
              <TouchableOpacity
                key={item.name}
                style={[
                  styles.needCard,
                  {
                    backgroundColor: theme.card,
                    borderColor: item.selected ? theme.accent : theme.border,
                  },
                ]}
                onPress={() => item.hasShortage && toggleItemSelection(item.name)}
                activeOpacity={0.8}
              >
                <View style={styles.needTop}>
                  <Text
                    style={[styles.needName, { color: theme.textPrimary }]}
                  >
                    {item.hasShortage ? (item.selected ? '☑️ ' : '⬜ ') : '✅ '}
                    {item.name}
                  </Text>
                  <Text
                    style={[
                      styles.needMissing,
                      TABULAR_NUMS,
                      {
                        color: item.hasShortage
                          ? theme.warning
                          : theme.accentDark,
                      },
                    ]}
                  >
                    {item.hasShortage
                      ? `Eksik: ${item.missingDisplay}`
                      : 'Yeterli'}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.needMeta,
                    TABULAR_NUMS,
                    { color: theme.textMuted },
                  ]}
                >
                  7 Günlük İhtiyaç: {item.neededDisplay} · Dolapta:{' '}
                  {item.inPantryDisplay}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      <MealConfirmModal
        visible={Boolean(confirmDraft)}
        draft={confirmDraft}
        theme={theme}
        onClose={() => setConfirmDraft(null)}
        onConfirm={async (res) => {
          setConfirmDraft(null);
          await logMealEntry(res);
          Alert.alert('Kaydedildi', `"${res.mealName}" bugünün akışına eklendi.`);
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
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  recipeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  durBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  durText: {
    fontSize: 12,
    fontWeight: '700',
  },
  kcalBadge: {
    fontSize: 13,
    fontWeight: '700',
  },
  recipeTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  stockTag: {
    fontSize: 12,
    fontWeight: '600',
  },
  stepText: {
    fontSize: 12,
    lineHeight: 18,
  },
  needCard: {
    borderWidth: 1,
    borderRadius: 13,
    padding: 12,
    gap: 4,
  },
  needTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  needName: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  needMissing: {
    fontSize: 12,
    fontWeight: '700',
  },
  needMeta: {
    fontSize: 12,
  },
});
