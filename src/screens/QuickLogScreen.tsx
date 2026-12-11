import React, { useEffect, useState } from 'react';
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
import {
  BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from 'expo-camera';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { MealConfirmDraft, MealConfirmModal } from '../components/MealConfirmModal';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { useAppStore } from '../hooks/useAppStore';
import {
  analyzeFoodPhotoWithGemini,
  matchCafeteriaMenuWithGemini,
  parseNaturalMealWithGemini,
} from '../services/geminiService';
import {
  lookupBarcodeOpenFoodFacts,
  OpenFoodFactsMealProduct,
} from '../services/openFoodFactsService';
import { CafeteriaRecommendation, DietMealItem } from '../types';
import { roundMacro } from '../utils/macroHelpers';

export type QuickLogSubTab = 'barcode' | 'photo' | 'voice' | 'cafeteria';

interface QuickLogScreenProps {
  theme: ThemePalette;
  initialSubTab?: QuickLogSubTab;
}

const SUB_TABS: Array<{ key: QuickLogSubTab; label: string }> = [
  { key: 'barcode', label: 'Barkod' },
  { key: 'photo', label: 'Fotoğraf' },
  { key: 'voice', label: 'Ses / Metin' },
  { key: 'cafeteria', label: 'Yemekhane' },
];

export const QuickLogScreen: React.FC<QuickLogScreenProps> = ({
  theme,
  initialSubTab = 'barcode',
}) => {
  const { activePlan, remainingMacros, settings, logMealEntry } = useAppStore();

  const [subTab, setSubTab] = useState<QuickLogSubTab>(initialSubTab);
  const [confirmDraft, setConfirmDraft] = useState<MealConfirmDraft | null>(
    null
  );

  // Barcode state
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [foundProduct, setFoundProduct] =
    useState<OpenFoodFactsMealProduct | null>(null);
  const [barcodeGrams, setBarcodeGrams] = useState('100');
  const [barcodeNotFound, setBarcodeNotFound] = useState(false);

  // Photo state
  const [photoNote, setPhotoNote] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);

  // Voice & natural language state
  const [naturalText, setNaturalText] = useState('');
  const [voiceLoading, setVoiceLoading] = useState(false);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(audioRecorder);

  // Cafeteria state
  const [cafeteriaLoading, setCafeteriaLoading] = useState(false);
  const [cafeteriaRec, setCafeteriaRec] =
    useState<CafeteriaRecommendation | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const handleLookupBarcode = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    setScannerOpen(false);
    setBarcodeLoading(true);
    setBarcodeNotFound(false);
    setFoundProduct(null);
    try {
      const product = await lookupBarcodeOpenFoodFacts(trimmed);
      if (!product) {
        setBarcodeNotFound(true);
      } else {
        setFoundProduct(product);
        setBarcodeGrams(String(Math.min(200, product.packageGrams || 100)));
      }
    } finally {
      setBarcodeLoading(false);
    }
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (!scannerOpen || barcodeLoading) return;
    if (result.data) {
      setManualBarcode(result.data);
      void handleLookupBarcode(result.data);
    }
  };

  const handleConfirmBarcodeProduct = () => {
    if (!foundProduct) return;
    const grams = Math.max(1, Math.round(Number(barcodeGrams) || 100));
    const ratio = grams / 100;
    const n = foundProduct.nutritionPer100g;

    const item: DietMealItem = {
      id: `bar-${Date.now()}`,
      name: foundProduct.brand
        ? `${foundProduct.brand} ${foundProduct.name}`
        : foundProduct.name,
      grams,
      unit: 'g',
      displayAmount: `${grams} g`,
      calories: roundMacro(n.energyKcal * ratio),
      protein: roundMacro(n.proteinG * ratio),
      carbs: roundMacro(n.carbsG * ratio),
      fat: roundMacro(n.fatG * ratio),
      fiber: roundMacro(n.fiberG * ratio),
    };

    setConfirmDraft({
      mealName: foundProduct.name,
      source: 'barcode',
      items: [item],
      defaultDeductPantry: true,
    });
  };

  const handleFoodPhoto = async (fromCamera: boolean, labelNote?: string) => {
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
            quality: 0.7,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            base64: true,
            quality: 0.7,
          });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setPhotoLoading(true);
      const base64 = asset.base64 || (await new File(asset.uri).base64());
      const analyzed = await analyzeFoodPhotoWithGemini(
        base64,
        asset.mimeType || 'image/jpeg',
        labelNote ?? photoNote,
        settings.customGeminiKey
      );
      setConfirmDraft({
        mealName: analyzed.mealName,
        source: 'photo',
        items: analyzed.items,
        defaultDeductPantry: true,
      });
    } catch (err) {
      Alert.alert(
        'Fotoğraf Analiz Hatası',
        err instanceof Error ? err.message : 'Fotoğraf analiz edilemedi.'
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleNaturalTextSubmit = async () => {
    if (!naturalText.trim()) {
      Alert.alert('Boş Giriş', 'Ne yediğinizi yazın veya ses kaydı alın.');
      return;
    }
    setVoiceLoading(true);
    try {
      const parsed = await parseNaturalMealWithGemini(
        { text: naturalText },
        settings.customGeminiKey
      );
      setConfirmDraft({
        mealName: parsed.mealName,
        source: 'voice_text',
        items: parsed.items,
        defaultDeductPantry: true,
      });
    } catch (err) {
      Alert.alert(
        'Ayrıştırma Hatası',
        err instanceof Error ? err.message : 'Metin analiz edilemedi.'
      );
    } finally {
      setVoiceLoading(false);
    }
  };

  const handleToggleRecording = async () => {
    if (recorderState.isRecording) {
      setVoiceLoading(true);
      try {
        await audioRecorder.stop();
        const uri = audioRecorder.uri;
        if (!uri) {
          throw new Error('Ses kaydı dosyası oluşturulamadı.');
        }
        const audioBase64 = await new File(uri).base64();
        const parsed = await parseNaturalMealWithGemini(
          { audioBase64, audioMimeType: 'audio/mp4' },
          settings.customGeminiKey
        );
        setConfirmDraft({
          mealName: parsed.mealName,
          source: 'voice_text',
          items: parsed.items,
          defaultDeductPantry: true,
        });
      } catch (err) {
        Alert.alert(
          'Ses Analizi Hatası',
          err instanceof Error ? err.message : 'Ses işlenemedi.'
        );
      } finally {
        setVoiceLoading(false);
      }
      return;
    }

    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Mikrofon İzni', 'Sesli giriş için mikrofon izni gerekir.');
      return;
    }
    await setAudioModeAsync({
      allowsRecording: true,
      playsInSilentMode: true,
    });
    await audioRecorder.prepareToRecordAsync();
    audioRecorder.record();
  };

  const handleCafeteriaPhoto = async (fromCamera: boolean) => {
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
      setCafeteriaLoading(true);
      const base64 = asset.base64 || (await new File(asset.uri).base64());
      const rec = await matchCafeteriaMenuWithGemini(
        base64,
        asset.mimeType || 'image/jpeg',
        activePlan,
        remainingMacros,
        settings.dislikedFoods,
        settings.customGeminiKey
      );
      setCafeteriaRec(rec);
    } catch (err) {
      Alert.alert(
        'Menü Eşleştirme Hatası',
        err instanceof Error ? err.message : 'Menü okunamadı.'
      );
    } finally {
      setCafeteriaLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>
          Öğün Kayıt Merkezi
        </Text>

        {/* Alt Sekme Seçici */}
        <View style={styles.segmentRow}>
          {SUB_TABS.map((t) => {
            const active = subTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[
                  styles.segmentBtn,
                  {
                    backgroundColor: active ? theme.accent : theme.card,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
                onPress={() => setSubTab(t.key)}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? theme.accentText : theme.textSecondary },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 1. BARKOD TARAYICI */}
        {subTab === 'barcode' && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              Barkod Tarayıcı (OpenFoodFacts)
            </Text>

            {scannerOpen ? (
              <View style={styles.cameraWrap}>
                <CameraView
                  style={styles.camera}
                  facing="back"
                  barcodeScannerSettings={{
                    barcodeTypes: [
                      'ean13',
                      'ean8',
                      'upc_a',
                      'upc_e',
                      'code128',
                      'qr',
                    ],
                  }}
                  onBarcodeScanned={handleBarcodeScanned}
                />
                <TouchableOpacity
                  style={[styles.closeCamBtn, { backgroundColor: theme.card }]}
                  onPress={() => setScannerOpen(false)}
                >
                  <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                    Kamerayı Kapat
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                onPress={async () => {
                  if (!cameraPermission?.granted) {
                    const perm = await requestCameraPermission();
                    if (!perm.granted) {
                      Alert.alert('İzin Gerekli', 'Barkod için kamera izni verin.');
                      return;
                    }
                  }
                  setScannerOpen(true);
                }}
              >
                <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
                  📷 Kamerayla Barkod Okut
                </Text>
              </TouchableOpacity>
            )}

            <View style={styles.rowGap}>
              <TextInput
                value={manualBarcode}
                onChangeText={setManualBarcode}
                keyboardType="numeric"
                placeholder="Barkod numarası girin (ör: 8690504...)"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  TABULAR_NUMS,
                  {
                    flex: 1,
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                    color: theme.textPrimary,
                  },
                ]}
              />
              <TouchableOpacity
                style={[
                  styles.searchBtn,
                  { backgroundColor: theme.cardElevated, borderColor: theme.border },
                ]}
                onPress={() => void handleLookupBarcode(manualBarcode)}
              >
                <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                  Ara
                </Text>
              </TouchableOpacity>
            </View>

            {barcodeLoading && <ActivityIndicator color={theme.accent} />}

            {foundProduct && (
              <View
                style={[
                  styles.resultBox,
                  { backgroundColor: theme.background, borderColor: theme.accent },
                ]}
              >
                <Text style={[styles.resultTitle, { color: theme.textPrimary }]}>
                  {foundProduct.brand ? `${foundProduct.brand} · ` : ''}
                  {foundProduct.name}
                </Text>
                <Text
                  style={[
                    styles.resultSub,
                    TABULAR_NUMS,
                    { color: theme.textMuted },
                  ]}
                >
                  100g: {foundProduct.nutritionPer100g.energyKcal} kcal · P:{' '}
                  {foundProduct.nutritionPer100g.proteinG}g · K:{' '}
                  {foundProduct.nutritionPer100g.carbsG}g · Y:{' '}
                  {foundProduct.nutritionPer100g.fatG}g
                </Text>

                <View style={styles.rowGap}>
                  <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>
                    Tüketilen Gram:
                  </Text>
                  <TextInput
                    value={barcodeGrams}
                    onChangeText={setBarcodeGrams}
                    keyboardType="numeric"
                    style={[
                      styles.gramInput,
                      TABULAR_NUMS,
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.border,
                        color: theme.textPrimary,
                      },
                    ]}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                  onPress={handleConfirmBarcodeProduct}
                >
                  <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
                    Porsiyonu Onayla
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {barcodeNotFound && (
              <View
                style={[
                  styles.resultBox,
                  { backgroundColor: theme.warningSoft, borderColor: theme.warning },
                ]}
              >
                <Text style={[styles.resultTitle, { color: theme.warning }]}>
                  Ürün OpenFoodFacts veritabanında bulunamadı
                </Text>
                <Text style={[styles.resultSub, { color: theme.textSecondary }]}>
                  Ambalajın arkasındaki besin değerleri tablosunu fotoğraflayarak
                  yapay zeka ile saniyede ekleyebilirsin.
                </Text>
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                  onPress={() =>
                    void handleFoodPhoto(
                      true,
                      'Bu ürünün besin değerleri etiketini oku ve 1 porsiyon makrolarını çıkar.'
                    )
                  }
                >
                  <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
                    🏷️ Besin Etiketini Fotoğrafla (AI)
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* 2. FOTOĞRAF ANALİZİ */}
        {subTab === 'photo' && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              Yemek Fotoğrafı Analizi (Gemini AI)
            </Text>
            <Text style={[styles.hint, { color: theme.textMuted }]}>
              Tabağınızın fotoğrafını çekin; tahmini gramaj ve makroları çıkarıp
              onayınıza sunalım.
            </Text>

            <TextInput
              value={photoNote}
              onChangeText={setPhotoNote}
              placeholder="İsteğe bağlı not (Örn: Pilav tereyağsız, 150g tavuk)"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.border,
                  color: theme.textPrimary,
                },
              ]}
            />

            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[
                  styles.primaryBtn,
                  { flex: 1, backgroundColor: theme.accent },
                ]}
                onPress={() => void handleFoodPhoto(true)}
                disabled={photoLoading}
              >
                <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
                  📸 Fotoğraf Çek
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.secondaryBtn,
                  {
                    flex: 1,
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => void handleFoodPhoto(false)}
                disabled={photoLoading}
              >
                <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                  🖼️ Galeriden Seç
                </Text>
              </TouchableOpacity>
            </View>

            {photoLoading && (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={theme.accent} />
                <Text style={{ color: theme.textMuted }}>
                  Tabak analiz ediliyor...
                </Text>
              </View>
            )}
          </View>
        )}

        {/* 3. TÜRKÇE DOĞAL DİL & SESLİ GİRİŞ */}
        {subTab === 'voice' && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              Türkçe Sesli & Doğal Dil Girişi
            </Text>
            <Text style={[styles.hint, { color: theme.textMuted }]}>
              Örnek: "1 kase mercimek çorbası ve 150g ızgara tavuk yedim"
            </Text>

            <TouchableOpacity
              style={[
                styles.micButton,
                {
                  backgroundColor: recorderState.isRecording
                    ? theme.danger
                    : theme.accentSoft,
                  borderColor: recorderState.isRecording
                    ? theme.danger
                    : theme.accent,
                },
              ]}
              onPress={() => void handleToggleRecording()}
              disabled={voiceLoading}
            >
              <Ionicons
                name={recorderState.isRecording ? 'stop-circle' : 'mic'}
                size={28}
                color={
                  recorderState.isRecording ? '#FFFFFF' : theme.accentDark
                }
              />
              <Text
                style={{
                  color: recorderState.isRecording
                    ? '#FFFFFF'
                    : theme.accentDark,
                  fontWeight: '700',
                  fontSize: 15,
                }}
              >
                {recorderState.isRecording
                  ? `Kaydı Durdur ve Analiz Et (${Math.round(
                      (recorderState.durationMillis || 0) / 1000
                    )} sn)`
                  : 'Mikrofona Bas ve Öğününü Anlat'}
              </Text>
            </TouchableOpacity>

            <TextInput
              value={naturalText}
              onChangeText={setNaturalText}
              multiline
              numberOfLines={3}
              placeholder="Veya buraya doğal Türkçe ile yazın..."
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
              onPress={() => void handleNaturalTextSubmit()}
              disabled={voiceLoading}
            >
              {voiceLoading ? (
                <ActivityIndicator color={theme.accentText} />
              ) : (
                <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
                  Metni Analiz Et
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* 4. YEMEKHANE & RESTORAN MENÜ EŞLEŞTİRİCİ */}
        {subTab === 'cafeteria' && (
          <View
            style={[
              styles.card,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              🏢 Yemekhane & Menü Eşleştirici
            </Text>
            <Text style={[styles.hint, TABULAR_NUMS, { color: theme.textMuted }]}>
              Kalan Bütçen: {remainingMacros.calories} kcal · P:{' '}
              {remainingMacros.protein}g · K: {remainingMacros.carbs}g · Y:{' '}
              {remainingMacros.fat}g
            </Text>

            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[
                  styles.primaryBtn,
                  { flex: 1, backgroundColor: theme.accent },
                ]}
                onPress={() => void handleCafeteriaPhoto(true)}
                disabled={cafeteriaLoading}
              >
                <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
                  📷 Menü Fotoğrafla
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.secondaryBtn,
                  {
                    flex: 1,
                    backgroundColor: theme.background,
                    borderColor: theme.border,
                  },
                ]}
                onPress={() => void handleCafeteriaPhoto(false)}
                disabled={cafeteriaLoading}
              >
                <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>
                  🖼️ Galeriden Menü
                </Text>
              </TouchableOpacity>
            </View>

            {cafeteriaLoading && (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={theme.accent} />
                <Text style={{ color: theme.textMuted }}>
                  Menü diyet planınla eşleştiriliyor...
                </Text>
              </View>
            )}

            {cafeteriaRec && (
              <View
                style={[
                  styles.resultBox,
                  { backgroundColor: theme.background, borderColor: theme.accent },
                ]}
              >
                <Text style={[styles.resultTitle, { color: theme.textPrimary }]}>
                  {cafeteriaRec.mealTitle}
                </Text>
                <Text style={[styles.adviceText, { color: theme.accentDark }]}>
                  💡 {cafeteriaRec.portionAdvice}
                </Text>
                <Text style={[styles.resultSub, { color: theme.textMuted }]}>
                  {cafeteriaRec.rationale}
                </Text>

                {cafeteriaRec.suggestedItems.map((it) => (
                  <Text
                    key={it.id}
                    style={[styles.itemLine, { color: theme.textPrimary }]}
                  >
                    • {it.name} ({it.displayAmount || `${it.grams}${it.unit}`}) —{' '}
                    {it.calories} kcal
                  </Text>
                ))}

                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
                  onPress={() =>
                    setConfirmDraft({
                      mealName: cafeteriaRec.mealTitle,
                      source: 'cafeteria',
                      items: cafeteriaRec.suggestedItems,
                      defaultDeductPantry: false,
                      notes: cafeteriaRec.portionAdvice,
                    })
                  }
                >
                  <Text style={[styles.primaryBtnText, { color: theme.accentText }]}>
                    Tek Tıkla Öğün Olarak Kaydet
                  </Text>
                </TouchableOpacity>
              </View>
            )}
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
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 12,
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
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  searchBtn: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  cameraWrap: {
    height: 240,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  closeCamBtn: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  resultBox: {
    borderWidth: 1,
    borderRadius: 13,
    padding: 12,
    gap: 8,
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  resultSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  gramInput: {
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 6,
    width: 84,
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 14,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  micButton: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 82,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  adviceText: {
    fontSize: 13,
    fontWeight: '700',
  },
  itemLine: {
    fontSize: 13,
    fontWeight: '500',
  },
});
