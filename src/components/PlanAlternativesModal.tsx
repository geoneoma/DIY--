import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { DietMeal, DietMealAlternative } from '../types';

interface PlanAlternativesModalProps {
  visible: boolean;
  meal: DietMeal | null;
  theme: ThemePalette;
  onClose: () => void;
  onSelectAlternative: (alt: DietMealAlternative) => void;
  onOpenQuickLog: (subTab: 'voice' | 'photo' | 'barcode') => void;
}

export const PlanAlternativesModal: React.FC<PlanAlternativesModalProps> = ({
  visible,
  meal,
  theme,
  onClose,
  onSelectAlternative,
  onOpenQuickLog,
}) => {
  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Plan Değişti — Alternatif Seç
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 420 }}>
            {meal && meal.alternatives.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
                  Diyet Planı Alternatifleri ({meal.title})
                </Text>
                {meal.alternatives.map((alt) => (
                  <TouchableOpacity
                    key={alt.id}
                    style={[
                      styles.altCard,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={() => onSelectAlternative(alt)}
                  >
                    <View style={styles.altTop}>
                      <Text
                        style={[styles.altTitle, { color: theme.textPrimary }]}
                      >
                        {alt.title}
                      </Text>
                      <Text
                        style={[
                          styles.altKcal,
                          TABULAR_NUMS,
                          { color: theme.accentDark },
                        ]}
                      >
                        {alt.totals.calories} kcal
                      </Text>
                    </View>
                    <Text style={[styles.altItems, { color: theme.textMuted }]}>
                      {alt.items
                        .map((i) => `${i.name} (${i.displayAmount || `${i.grams}${i.unit}`})`)
                        .join(' · ')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>
                Serbest Öğün Girişi
              </Text>
              <TouchableOpacity
                style={[
                  styles.quickBtn,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => onOpenQuickLog('voice')}
              >
                <Ionicons name="mic-outline" size={20} color={theme.accent} />
                <Text style={[styles.quickText, { color: theme.textPrimary }]}>
                  Türkçe Yaz veya Sesli Söyle (AI)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.quickBtn,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => onOpenQuickLog('photo')}
              >
                <Ionicons name="camera-outline" size={20} color={theme.accent} />
                <Text style={[styles.quickText, { color: theme.textPrimary }]}>
                  Yemek Fotoğrafı Çek (AI)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.quickBtn,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => onOpenQuickLog('barcode')}
              >
                <Ionicons name="barcode-outline" size={20} color={theme.accent} />
                <Text style={[styles.quickText, { color: theme.textPrimary }]}>
                  Barkod Okut (OpenFoodFacts)
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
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
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  section: {
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
  },
  altCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  altTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  altTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  altKcal: {
    fontSize: 13,
    fontWeight: '700',
  },
  altItems: {
    fontSize: 12,
    lineHeight: 17,
  },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  quickText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
