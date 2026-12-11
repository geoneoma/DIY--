import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { DietMealItem, MealLogSource } from '../types';
import { roundMacro, sumMealItemsMacros } from '../utils/macroHelpers';

export interface MealConfirmDraft {
  mealId?: string;
  mealName: string;
  source: MealLogSource;
  items: DietMealItem[];
  defaultDeductPantry: boolean;
  notes?: string;
}

interface MealConfirmModalProps {
  visible: boolean;
  draft: MealConfirmDraft | null;
  theme: ThemePalette;
  onClose: () => void;
  onConfirm: (result: {
    mealId?: string;
    mealName: string;
    source: MealLogSource;
    items: DietMealItem[];
    deductPantry: boolean;
    notes?: string;
  }) => void;
}

export const MealConfirmModal: React.FC<MealConfirmModalProps> = ({
  visible,
  draft,
  theme,
  onClose,
  onConfirm,
}) => {
  const [mealName, setMealName] = useState('');
  const [items, setItems] = useState<DietMealItem[]>([]);
  const [deductPantry, setDeductPantry] = useState(true);

  useEffect(() => {
    if (draft) {
      setMealName(draft.mealName);
      setItems(draft.items);
      setDeductPantry(draft.defaultDeductPantry);
    }
  }, [draft]);

  if (!draft) return null;

  const totals = sumMealItemsMacros(items);

  const updateItemField = (
    idx: number,
    field: 'name' | 'grams' | 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber',
    rawVal: string
  ) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        if (field === 'name') {
          return { ...it, name: rawVal };
        }
        const num = roundMacro(Number(rawVal.replace(',', '.')) || 0);
        if (field === 'grams') {
          return {
            ...it,
            grams: Math.max(1, num),
            displayAmount: `${Math.max(1, num)} ${it.unit}`,
          };
        }
        return { ...it, [field]: num };
      })
    );
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const addBlankItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name: 'Yeni Besin',
        grams: 100,
        unit: 'g',
        displayAmount: '100 g',
        calories: 150,
        protein: 10,
        carbs: 15,
        fat: 5,
        fiber: 2,
      },
    ]);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Öğünü Onayla ve Düzenle
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            <Text style={[styles.label, { color: theme.textMuted }]}>
              Öğün Adı
            </Text>
            <TextInput
              value={mealName}
              onChangeText={setMealName}
              style={[
                styles.input,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
              placeholder="Öğün adı"
              placeholderTextColor={theme.textMuted}
            />

            <View
              style={[
                styles.totalBox,
                { backgroundColor: theme.accentSoft },
              ]}
            >
              <Text
                style={[
                  styles.totalKcal,
                  TABULAR_NUMS,
                  { color: theme.accentDark },
                ]}
              >
                Toplam: {totals.calories} kcal
              </Text>
              <Text
                style={[
                  styles.totalMacros,
                  TABULAR_NUMS,
                  { color: theme.textPrimary },
                ]}
              >
                P: {totals.protein}g · K: {totals.carbs}g · Y: {totals.fat}g · L:{' '}
                {totals.fiber}g
              </Text>
            </View>

            <View style={styles.itemsHeader}>
              <Text style={[styles.label, { color: theme.textMuted }]}>
                Besin Kalemleri ({items.length})
              </Text>
              <TouchableOpacity onPress={addBlankItem}>
                <Text style={[styles.addLink, { color: theme.accent }]}>
                  + Kalem Ekle
                </Text>
              </TouchableOpacity>
            </View>

            {items.map((item, idx) => (
              <View
                key={item.id}
                style={[
                  styles.itemBox,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
              >
                <View style={styles.itemTop}>
                  <TextInput
                    value={item.name}
                    onChangeText={(v) => updateItemField(idx, 'name', v)}
                    style={[
                      styles.itemNameInput,
                      { color: theme.textPrimary },
                    ]}
                  />
                  <TouchableOpacity onPress={() => removeItem(idx)}>
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={theme.danger}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.numGrid}>
                  {(
                    [
                      ['grams', 'Gram'],
                      ['calories', 'kcal'],
                      ['protein', 'Prot'],
                      ['carbs', 'Karb'],
                      ['fat', 'Yağ'],
                    ] as const
                  ).map(([field, lbl]) => (
                    <View key={field} style={styles.numCell}>
                      <Text style={[styles.numLabel, { color: theme.textMuted }]}>
                        {lbl}
                      </Text>
                      <TextInput
                        value={String(item[field])}
                        onChangeText={(v) => updateItemField(idx, field, v)}
                        keyboardType="numeric"
                        style={[
                          styles.numInput,
                          TABULAR_NUMS,
                          {
                            borderColor: theme.border,
                            color: theme.textPrimary,
                            backgroundColor: theme.card,
                          },
                        ]}
                      />
                    </View>
                  ))}
                </View>
              </View>
            ))}

            <View
              style={[
                styles.switchRow,
                { borderColor: theme.border, backgroundColor: theme.background },
              ]}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[styles.switchTitle, { color: theme.textPrimary }]}>
                  Evde yedim (Mutfağımız stoğundan düş)
                </Text>
                <Text style={[styles.switchSub, { color: theme.textMuted }]}>
                  Eşleşen malzemeler kiler stoğundan otomatik azaltılır.
                </Text>
              </View>
              <Switch
                value={deductPantry}
                onValueChange={setDeductPantry}
                trackColor={{ false: theme.border, true: theme.accent }}
              />
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[
                styles.cancelBtn,
                { borderColor: theme.border },
              ]}
              onPress={onClose}
            >
              <Text style={[styles.cancelText, { color: theme.textSecondary }]}>
                İptal
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                {
                  backgroundColor:
                    items.length > 0 ? theme.accent : theme.border,
                },
              ]}
              disabled={items.length === 0}
              onPress={() =>
                onConfirm({
                  mealId: draft.mealId,
                  mealName: mealName.trim() || 'Öğün',
                  source: draft.source,
                  items,
                  deductPantry,
                  notes: draft.notes,
                })
              }
            >
              <Text style={[styles.confirmText, { color: theme.accentText }]}>
                Öğünü Kaydet
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  body: {
    maxHeight: 460,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 12,
  },
  totalBox: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  totalKcal: {
    fontSize: 16,
    fontWeight: '800',
  },
  totalMacros: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  itemsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  addLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  itemBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  itemNameInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    padding: 0,
    marginRight: 8,
  },
  numGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  numCell: {
    flex: 1,
  },
  numLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 3,
  },
  numInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
    marginBottom: 12,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  switchSub: {
    fontSize: 12,
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
  },
  confirmBtn: {
    flex: 2,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
