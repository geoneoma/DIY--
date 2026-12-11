import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { useAppStore } from '../hooks/useAppStore';
import { parseDietPlanWithGemini } from '../services/geminiService';
import { DietPlan, MacroTotals } from '../types';
import { roundMacro, sumMealItemsMacros } from '../utils/macroHelpers';

interface DietPlanScreenProps {
  theme: ThemePalette;
}

export const DietPlanScreen: React.FC<DietPlanScreenProps> = ({ theme }) => {
  const {
    plans,
    activePlan,
    settings,
    saveOrActivatePlan,
    activatePlanById,
    updateActivePlanTargets,
  } = useAppStore();

  const [dietText, setDietText] = useState('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [draftPlan, setDraftPlan] = useState<DietPlan | null>(null);
  const [editingTargets, setEditingTargets] = useState(false);
  const [targetForm, setTargetForm] = useState<MacroTotals>(
    activePlan.dailyTargets
  );

  const handleAnalyzeText = async () => {
    if (!dietText.trim()) {
      Alert.alert('Eksik Metin', 'Lütfen diyet programınızın metnini yapıştırın.');
      return;
    }
    setLoadingAi(true);
    try {
      const parsed = await parseDietPlanWithGemini(
        { text: dietText },
        settings.customGeminiKey
      );
      setDraftPlan(parsed);
    } catch (err) {
      Alert.alert(
        'Dönüştürme Hatası',
        err instanceof Error ? err.message : 'Plan ayrıştırılamadı.'
      );
    } finally {
      setLoadingAi(false);
    }
  };

  const handlePickPdfOrFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setLoadingAi(true);
      const base64 = await new File(asset.uri).base64();
      const mimeType = asset.mimeType || 'application/pdf';
      const parsed = await parseDietPlanWithGemini(
        { base64, mimeType },
        settings.customGeminiKey
      );
      setDraftPlan(parsed);
    } catch (err) {
      Alert.alert(
        'Dosya Okuma Hatası',
        err instanceof Error ? err.message : 'PDF/Dosya işlenemedi.'
      );
    } finally {
      setLoadingAi(false);
    }
  };

  const handlePickImage = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('İzin Gerekli', 'Kamera izni verilmedi.');
          return;
        }
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            base64: true,
            quality: 0.75,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            base64: true,
            quality: 0.75,
          });

      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setLoadingAi(true);
      const base64 =
        asset.base64 || (await new File(asset.uri).base64());
      const parsed = await parseDietPlanWithGemini(
        { base64, mimeType: asset.mimeType || 'image/jpeg' },
        settings.customGeminiKey
      );
      setDraftPlan(parsed);
    } catch (err) {
      Alert.alert(
        'Fotoğraf Analiz Hatası',
        err instanceof Error ? err.message : 'Görsel okunamadı.'
      );
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSaveDraftPlan = async () => {
    if (!draftPlan) return;
    await saveOrActivatePlan(draftPlan);
    setDraftPlan(null);
    setDietText('');
    Alert.alert('Plan Aktif Edildi', `"${draftPlan.name}" kaydedildi.`);
  };

  const updateDraftTarget = (key: keyof MacroTotals, val: string) => {
    if (!draftPlan) return;
    setDraftPlan({
      ...draftPlan,
      dailyTargets: {
        ...draftPlan.dailyTargets,
        [key]: roundMacro(Number(val) || 0),
      },
    });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>
        Diyet Programım
      </Text>
      <Text style={[styles.pageSub, { color: theme.textMuted }]}>
        PDF, fotoğraf veya metinden otomatik diyet planı oluştur ya da günlük
        makro hedeflerini güncelle.
      </Text>

      {/* Akıllı Diyet Yükleme Kartı */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
          ✨ Akıllı Diyet Planı Yükle (AI)
        </Text>

        <View style={styles.btnGrid}>
          <TouchableOpacity
            style={[
              styles.sourceBtn,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
            onPress={handlePickPdfOrFile}
            disabled={loadingAi}
          >
            <Ionicons name="document-text-outline" size={20} color={theme.accent} />
            <Text style={[styles.sourceBtnText, { color: theme.textPrimary }]}>
              PDF / Dosya
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.sourceBtn,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
            onPress={() => void handlePickImage(true)}
            disabled={loadingAi}
          >
            <Ionicons name="camera-outline" size={20} color={theme.accent} />
            <Text style={[styles.sourceBtnText, { color: theme.textPrimary }]}>
              Kamera
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.sourceBtn,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
            onPress={() => void handlePickImage(false)}
            disabled={loadingAi}
          >
            <Ionicons name="images-outline" size={20} color={theme.accent} />
            <Text style={[styles.sourceBtnText, { color: theme.textPrimary }]}>
              Galeri
            </Text>
          </TouchableOpacity>
        </View>

        <TextInput
          value={dietText}
          onChangeText={setDietText}
          multiline
          numberOfLines={4}
          placeholder="Diyet listenizi buraya metin olarak yapıştırabilirsiniz (Örn: Sabah 08:30 3 yumurta, 60g yulaf...)"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.textArea,
            {
              backgroundColor: theme.background,
              borderColor: theme.border,
              color: theme.textPrimary,
            },
          ]}
        />

        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
          onPress={() => void handleAnalyzeText()}
          disabled={loadingAi}
        >
          {loadingAi ? (
            <ActivityIndicator color={theme.accentText} />
          ) : (
            <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
              Metinden Plan Oluştur
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* AI Taslak Onay Alanı */}
      {draftPlan && (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.accent },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.accentDark }]}>
            Önizleme & Onay
          </Text>
          <TextInput
            value={draftPlan.name}
            onChangeText={(name) => setDraftPlan({ ...draftPlan, name })}
            style={[
              styles.input,
              {
                backgroundColor: theme.background,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
          />

          <View style={styles.targetsRow}>
            {(
              [
                ['calories', 'kcal'],
                ['protein', 'Prot'],
                ['carbs', 'Karb'],
                ['fat', 'Yağ'],
                ['fiber', 'Lif'],
              ] as const
            ).map(([k, lbl]) => (
              <View key={k} style={styles.targetCell}>
                <Text style={[styles.targetLbl, { color: theme.textMuted }]}>
                  {lbl}
                </Text>
                <TextInput
                  value={String(draftPlan.dailyTargets[k])}
                  onChangeText={(v) => updateDraftTarget(k, v)}
                  keyboardType="numeric"
                  style={[
                    styles.targetInput,
                    TABULAR_NUMS,
                    {
                      backgroundColor: theme.background,
                      borderColor: theme.border,
                      color: theme.textPrimary,
                    },
                  ]}
                />
              </View>
            ))}
          </View>

          {draftPlan.meals.map((m) => (
            <View
              key={m.id}
              style={[
                styles.mealPreview,
                { backgroundColor: theme.background, borderColor: theme.border },
              ]}
            >
              <Text style={[styles.mealPreviewTitle, { color: theme.textPrimary }]}>
                {m.time} · {m.title}
              </Text>
              <Text style={[styles.mealPreviewItems, { color: theme.textMuted }]}>
                {m.items
                  .map((i) => `${i.name} (${i.displayAmount || `${i.grams}${i.unit}`})`)
                  .join(', ')}
              </Text>
            </View>
          ))}

          <View style={styles.draftActions}>
            <TouchableOpacity
              style={[styles.cancelBtn, { borderColor: theme.border }]}
              onPress={() => setDraftPlan(null)}
            >
              <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>
                Vazgeç
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: theme.accent }]}
              onPress={() => void handleSaveDraftPlan()}
            >
              <Text style={{ color: theme.accentText, fontWeight: '700' }}>
                Aktif Plan Olarak Kaydet
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Aktif Plan Özeti */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <View style={styles.activeHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.activeTag, { color: theme.accentDark }]}>
              AKTİF PROGRAM
            </Text>
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              {activePlan.name}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              setTargetForm(activePlan.dailyTargets);
              setEditingTargets((v) => !v);
            }}
          >
            <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 13 }}>
              {editingTargets ? 'Kapat' : 'Hedef Düzenle'}
            </Text>
          </TouchableOpacity>
        </View>

        {editingTargets ? (
          <View style={{ gap: 10, marginTop: 6 }}>
            <View style={styles.targetsRow}>
              {(
                [
                  ['calories', 'kcal'],
                  ['protein', 'Prot'],
                  ['carbs', 'Karb'],
                  ['fat', 'Yağ'],
                  ['fiber', 'Lif'],
                ] as const
              ).map(([k, lbl]) => (
                <View key={k} style={styles.targetCell}>
                  <Text style={[styles.targetLbl, { color: theme.textMuted }]}>
                    {lbl}
                  </Text>
                  <TextInput
                    value={String(targetForm[k])}
                    onChangeText={(v) =>
                      setTargetForm((prev) => ({
                        ...prev,
                        [k]: roundMacro(Number(v) || 0),
                      }))
                    }
                    keyboardType="numeric"
                    style={[
                      styles.targetInput,
                      TABULAR_NUMS,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                      },
                    ]}
                  />
                </View>
              ))}
            </View>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
              onPress={async () => {
                await updateActivePlanTargets(targetForm);
                setEditingTargets(false);
              }}
            >
              <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
                Hedefleri Güncelle
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text
            style={[
              styles.targetsSummary,
              TABULAR_NUMS,
              { color: theme.textSecondary },
            ]}
          >
            {activePlan.dailyTargets.calories} kcal · P:{' '}
            {activePlan.dailyTargets.protein}g · K:{' '}
            {activePlan.dailyTargets.carbs}g · Y: {activePlan.dailyTargets.fat}g
            · L: {activePlan.dailyTargets.fiber}g
          </Text>
        )}

        <View style={{ gap: 8, marginTop: 10 }}>
          {activePlan.meals.map((meal) => {
            const totals = sumMealItemsMacros(meal.items);
            return (
              <View
                key={meal.id}
                style={[
                  styles.mealPreview,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}
              >
                <View style={styles.mealHeaderRow}>
                  <Text
                    style={[styles.mealPreviewTitle, { color: theme.textPrimary }]}
                  >
                    {meal.time} · {meal.title}
                  </Text>
                  <Text
                    style={[
                      styles.mealKcal,
                      TABULAR_NUMS,
                      { color: theme.accentDark },
                    ]}
                  >
                    {totals.calories} kcal
                  </Text>
                </View>
                <Text style={[styles.mealPreviewItems, { color: theme.textMuted }]}>
                  {meal.items
                    .map(
                      (i) =>
                        `${i.name} (${i.displayAmount || `${i.grams} ${i.unit}`})`
                    )
                    .join(' · ')}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Kayıtlı Diğer Planlar */}
      {plans.length > 1 && (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Kayıtlı Planlar
          </Text>
          {plans.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.savedPlanRow,
                {
                  borderColor: p.isActive ? theme.accent : theme.border,
                  backgroundColor: theme.background,
                },
              ]}
              onPress={() => void activatePlanById(p.id)}
            >
              <Text style={[styles.savedPlanName, { color: theme.textPrimary }]}>
                {p.name}
              </Text>
              <Text
                style={[
                  styles.savedPlanMeta,
                  TABULAR_NUMS,
                  { color: p.isActive ? theme.accentDark : theme.textMuted },
                ]}
              >
                {p.isActive ? 'Aktif' : `${p.dailyTargets.calories} kcal`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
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
  pageSub: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: -6,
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
  btnGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  sourceBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 5,
  },
  sourceBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 92,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: '600',
  },
  targetsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  targetCell: {
    flex: 1,
  },
  targetLbl: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 3,
    textAlign: 'center',
  },
  targetInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
  },
  mealPreview: {
    borderWidth: 1,
    borderRadius: 11,
    padding: 10,
    gap: 3,
  },
  mealHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mealPreviewTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  mealKcal: {
    fontSize: 12,
    fontWeight: '700',
  },
  mealPreviewItems: {
    fontSize: 12,
    lineHeight: 17,
  },
  draftActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveBtn: {
    flex: 2,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  activeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  activeTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 2,
  },
  targetsSummary: {
    fontSize: 13,
    fontWeight: '600',
  },
  savedPlanRow: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 11,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  savedPlanName: {
    fontSize: 13,
    fontWeight: '700',
  },
  savedPlanMeta: {
    fontSize: 12,
    fontWeight: '700',
  },
});
