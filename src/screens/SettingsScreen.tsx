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
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { TimePickerRow } from '../components/TimePickerRow';
import { useAppStore } from '../hooks/useAppStore';
import {
  getDb,
  isFirebaseConfigured,
  testFirebaseConnection,
} from '../services/firebaseService';
import { ThemeMode } from '../types';

interface SettingsScreenProps {
  theme: ThemePalette;
}

const THEME_OPTIONS: Array<{ key: ThemeMode; label: string }> = [
  { key: 'light', label: 'Açık' },
  { key: 'dark', label: 'Koyu' },
  { key: 'scheduled', label: 'Zamanlı' },
  { key: 'system', label: 'Sistem' },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ theme }) => {
  const {
    settings,
    syncStatus,
    syncError,
    pendingSyncCount,
    houseData,
    selectedDateKey,
    updateSettings,
    flushSyncQueue,
    resetDateLogs,
    restoreDefaultPlan,
  } = useAppStore();

  const [dislikeInput, setDislikeInput] = useState('');
  const [houseCodeInput, setHouseCodeInput] = useState(settings.houseCode);
  const [geminiKeyInput, setGeminiKeyInput] = useState(settings.customGeminiKey);
  const [showAdvancedKeys, setShowAdvancedKeys] = useState(false);
  const [fbApiKey, setFbApiKey] = useState(settings.customFirebaseConfig.apiKey);
  const [fbProjectId, setFbProjectId] = useState(
    settings.customFirebaseConfig.projectId
  );
  const [fbAppId, setFbAppId] = useState(settings.customFirebaseConfig.appId);
  const [testingFb, setTestingFb] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const handleAddDislike = async () => {
    const clean = dislikeInput.trim();
    if (!clean) return;
    if (
      settings.dislikedFoods.some(
        (d) => d.toLocaleLowerCase('tr-TR') === clean.toLocaleLowerCase('tr-TR')
      )
    ) {
      setDislikeInput('');
      return;
    }
    await updateSettings({
      dislikedFoods: [...settings.dislikedFoods, clean],
    });
    setDislikeInput('');
  };

  const handleRemoveDislike = async (item: string) => {
    await updateSettings({
      dislikedFoods: settings.dislikedFoods.filter((d) => d !== item),
    });
  };

  const handleSaveConnections = async () => {
    await updateSettings({
      houseCode: houseCodeInput.trim() || '482915',
      customGeminiKey: geminiKeyInput.trim(),
      customFirebaseConfig: {
        ...settings.customFirebaseConfig,
        apiKey: fbApiKey.trim(),
        projectId: fbProjectId.trim(),
        appId: fbAppId.trim(),
        authDomain: fbProjectId.trim()
          ? `${fbProjectId.trim()}.firebaseapp.com`
          : settings.customFirebaseConfig.authDomain,
        storageBucket: fbProjectId.trim()
          ? `${fbProjectId.trim()}.firebasestorage.app`
          : settings.customFirebaseConfig.storageBucket,
      },
    });
    Alert.alert('Kaydedildi', 'Bağlantı ayarları güncellendi.');
  };

  const handleTestFirebase = async () => {
    setTestingFb(true);
    setTestResult(null);
    try {
      const res = await testFirebaseConnection(
        houseCodeInput.trim() || settings.houseCode,
        {
          ...settings.customFirebaseConfig,
          apiKey: fbApiKey.trim(),
          projectId: fbProjectId.trim(),
          appId: fbAppId.trim(),
        }
      );
      setTestResult(res.message);
    } finally {
      setTestingFb(false);
    }
  };

  const syncBadgeLabel =
    syncStatus === 'connected'
      ? 'Bağlı'
      : syncStatus === 'connecting'
        ? 'Bağlanıyor'
        : syncStatus === 'error'
          ? 'Hata'
          : 'Yerel Mod';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.pageTitle, { color: theme.textPrimary }]}>
        Ayarlar & Tema
      </Text>

      {/* Dinamik Tema Motoru */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
          Görünüm ve Zamanlanmış Gece Teması
        </Text>
        <View style={styles.segmentRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = settings.themeMode === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                style={[
                  styles.segmentBtn,
                  {
                    backgroundColor: active ? theme.accent : theme.background,
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
                onPress={() => void updateSettings({ themeMode: opt.key })}
              >
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? theme.accentText : theme.textSecondary },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {settings.themeMode === 'scheduled' && (
          <View style={{ gap: 8, marginTop: 4 }}>
            <TimePickerRow
              label="Karanlık Tema Başlangıcı"
              hour={settings.themeSchedule.startHour}
              minute={settings.themeSchedule.startMinute}
              theme={theme}
              onChange={(startHour, startMinute) =>
                void updateSettings({
                  themeSchedule: {
                    ...settings.themeSchedule,
                    startHour,
                    startMinute,
                  },
                })
              }
            />
            <TimePickerRow
              label="Açık Tema Başlangıcı"
              hour={settings.themeSchedule.endHour}
              minute={settings.themeSchedule.endMinute}
              theme={theme}
              onChange={(endHour, endMinute) =>
                void updateSettings({
                  themeSchedule: {
                    ...settings.themeSchedule,
                    endHour,
                    endMinute,
                  },
                })
              }
            />
            <Text style={[styles.hint, { color: theme.textMuted }]}>
              Uygulama belirlediğiniz saat aralığında otomatik olarak karanlık
              temaya geçer.
            </Text>
          </View>
        )}
      </View>

      {/* Tercih Hafızası (Sevilmeyen Besinler) */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
          Sevilmeyen / Hariç Tutulan Besinler
        </Text>
        <Text style={[styles.hint, { color: theme.textMuted }]}>
          Yemekhane ve Akşam Kurtarıcı yapay zeka önerilerinde otomatik olarak
          dışlanır.
        </Text>

        <View style={styles.addRow}>
          <TextInput
            value={dislikeInput}
            onChangeText={setDislikeInput}
            placeholder="Örn: kereviz, bamya, sakatat"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                flex: 1,
                backgroundColor: theme.background,
                borderColor: theme.border,
                color: theme.textPrimary,
              },
            ]}
            onSubmitEditing={() => void handleAddDislike()}
          />
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: theme.accent }]}
            onPress={() => void handleAddDislike()}
          >
            <Text style={{ color: theme.accentText, fontWeight: '700' }}>
              Ekle
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.chipWrap}>
          {settings.dislikedFoods.length === 0 ? (
            <Text style={[styles.hint, { color: theme.textMuted }]}>
              Henüz hariç tutulan besin yok.
            </Text>
          ) : (
            settings.dislikedFoods.map((item) => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.chip,
                  { backgroundColor: theme.cardElevated, borderColor: theme.border },
                ]}
                onPress={() => void handleRemoveDislike(item)}
              >
                <Text style={[styles.chipText, { color: theme.textPrimary }]}>
                  {item} ✕
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      </View>

      {/* Mutfağımız & Firebase Köprüsü */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
            Mutfağımız & Firebase Köprüsü
          </Text>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor:
                  syncStatus === 'connected'
                    ? theme.accentSoft
                    : theme.warningSoft,
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                {
                  color:
                    syncStatus === 'connected' ? theme.accentDark : theme.warning,
                },
              ]}
            >
              {syncBadgeLabel}
            </Text>
          </View>
        </View>

        <Text style={[styles.hint, TABULAR_NUMS, { color: theme.textMuted }]}>
          Dolaptaki ürün önbelleği: {houseData.fridgeItems.length} ürün ·
          Bekleyen senkron: {pendingSyncCount}
        </Text>
        {syncError && (
          <Text style={[styles.hint, { color: theme.danger }]}>
            Son hata: {syncError}
          </Text>
        )}

        <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
          Mutfağımız Ev Kodu (6 hane)
        </Text>
        <TextInput
          value={houseCodeInput}
          onChangeText={setHouseCodeInput}
          keyboardType="numeric"
          placeholder="482915"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.input,
            TABULAR_NUMS,
            {
              backgroundColor: theme.background,
              borderColor: theme.border,
              color: theme.textPrimary,
            },
          ]}
        />

        <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
          Gemini API Anahtarı (.env yoksa buradan girin)
        </Text>
        <TextInput
          value={geminiKeyInput}
          onChangeText={setGeminiKeyInput}
          secureTextEntry
          placeholder="AIza..."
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

        <TouchableOpacity
          onPress={() => setShowAdvancedKeys((v) => !v)}
          style={{ paddingVertical: 4 }}
        >
          <Text style={{ color: theme.accent, fontWeight: '700', fontSize: 13 }}>
            {showAdvancedKeys
              ? '▲ Firebase Manuel Anahtarları Gizle'
              : '▼ Firebase Manuel Anahtarları Göster (.env yoksa)'}
          </Text>
        </TouchableOpacity>

        {showAdvancedKeys && (
          <View style={{ gap: 8 }}>
            <TextInput
              value={fbApiKey}
              onChangeText={setFbApiKey}
              placeholder="Firebase API Key"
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
            <TextInput
              value={fbProjectId}
              onChangeText={setFbProjectId}
              placeholder="Firebase Project ID"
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
            <TextInput
              value={fbAppId}
              onChangeText={setFbAppId}
              placeholder="Firebase App ID"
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
          </View>
        )}

        <View style={styles.btnRow}>
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { borderColor: theme.border, backgroundColor: theme.background },
            ]}
            onPress={() => void handleTestFirebase()}
            disabled={testingFb}
          >
            {testingFb ? (
              <ActivityIndicator size="small" color={theme.accent} />
            ) : (
              <Text style={[styles.secondaryBtnText, { color: theme.textPrimary }]}>
                Bağlantıyı Test Et
              </Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtnSmall, { backgroundColor: theme.accent }]}
            onPress={() => void handleSaveConnections()}
          >
            <Text style={{ color: theme.accentText, fontWeight: '700' }}>
              Ayarları Kaydet
            </Text>
          </TouchableOpacity>
        </View>

        {pendingSyncCount > 0 && isFirebaseConfigured(settings.customFirebaseConfig) && (
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { borderColor: theme.accent, backgroundColor: theme.accentSoft },
            ]}
            onPress={async () => {
              const count = await flushSyncQueue();
              Alert.alert(
                'Senkronizasyon',
                `${count} bekleyen işlem Firebase'e gönderildi.`
              );
            }}
          >
            <Text style={{ color: theme.accentDark, fontWeight: '700' }}>
              Bekleyen {pendingSyncCount} İşlemi Şimdi Gönder
            </Text>
          </TouchableOpacity>
        )}

        {testResult && (
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            {testResult}
          </Text>
        )}

        <Text style={[styles.hint, { color: theme.textMuted }]}>
          Firestore SDK durumu:{' '}
          {getDb(settings.customFirebaseConfig) ? 'Hazır' : 'Yapılandırılmadı'}
        </Text>
      </View>

      {/* Bakım & Sıfırlama */}
      <View
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
          Veri Yönetimi
        </Text>
        <View style={styles.btnRow}>
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { borderColor: theme.border, backgroundColor: theme.background },
            ]}
            onPress={() =>
              Alert.alert(
                'Günü Temizle',
                `${selectedDateKey} tarihindeki tüm öğün kayıtları silinsin mi? (Kiler stokları iade edilir)`,
                [
                  { text: 'Vazgeç', style: 'cancel' },
                  {
                    text: 'Temizle',
                    style: 'destructive',
                    onPress: () => void resetDateLogs(selectedDateKey),
                  },
                ]
              )
            }
          >
            <Text style={{ color: theme.danger, fontWeight: '700', fontSize: 13 }}>
              Seçili Günü Sıfırla
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              { borderColor: theme.border, backgroundColor: theme.background },
            ]}
            onPress={() => void restoreDefaultPlan()}
          >
            <Text style={{ color: theme.textPrimary, fontWeight: '700', fontSize: 13 }}>
              Örnek Planı Yükle
            </Text>
          </TouchableOpacity>
        </View>
      </View>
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
  segmentRow: {
    flexDirection: 'row',
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
  },
  addRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  addBtn: {
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  primaryBtnSmall: {
    flex: 1,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
