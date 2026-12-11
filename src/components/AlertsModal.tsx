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
import { ThemePalette } from '../config/theme';
import { AppAlertItem } from '../hooks/useAppStore';

interface AlertsModalProps {
  visible: boolean;
  alerts: AppAlertItem[];
  theme: ThemePalette;
  onClose: () => void;
}

export const AlertsModal: React.FC<AlertsModalProps> = ({
  visible,
  alerts,
  theme,
  onClose,
}) => {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.textPrimary }]}>
              Mutfak & Sistem Uyarıları
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={theme.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 340 }}>
            {alerts.length === 0 ? (
              <Text style={[styles.empty, { color: theme.textMuted }]}>
                Şu anda kritik stok veya senkronizasyon uyarısı bulunmuyor.
              </Text>
            ) : (
              alerts.map((a) => (
                <View
                  key={a.id}
                  style={[
                    styles.item,
                    {
                      backgroundColor:
                        a.tone === 'warning'
                          ? theme.warningSoft
                          : theme.infoSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.itemTitle,
                      {
                        color:
                          a.tone === 'warning' ? theme.warning : theme.info,
                      },
                    ]}
                  >
                    {a.tone === 'warning' ? '⚠️ ' : 'ℹ️ '}
                    {a.title}
                  </Text>
                  <Text style={[styles.itemDetail, { color: theme.textSecondary }]}>
                    {a.detail}
                  </Text>
                </View>
              ))
            )}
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
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  empty: {
    fontSize: 13,
    lineHeight: 20,
    paddingVertical: 12,
  },
  item: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 3,
  },
  itemDetail: {
    fontSize: 12,
    lineHeight: 17,
  },
});
