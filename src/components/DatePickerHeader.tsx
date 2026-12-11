import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import {
  formatDateSelectorLabel,
  formatTurkishLongDate,
  getTodayDateKey,
  shiftDateKey,
} from '../utils/dateHelpers';

interface DatePickerHeaderProps {
  selectedDateKey: string;
  streakDays: number;
  alertCount: number;
  theme: ThemePalette;
  onSelectDate: (dateKey: string) => void;
  onPressAlerts: () => void;
}

export const DatePickerHeader: React.FC<DatePickerHeaderProps> = ({
  selectedDateKey,
  streakDays,
  alertCount,
  theme,
  onSelectDate,
  onPressAlerts,
}) => {
  const isToday = selectedDateKey === getTodayDateKey();

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <View>
          <Text style={[styles.brand, { color: theme.textPrimary }]}>
            DIY-@
          </Text>
          <Text style={[styles.subtitle, { color: theme.textMuted }]}>
            Kişisel Beslenme Asistanı
          </Text>
        </View>

        <View style={styles.rightBadges}>
          <View
            style={[
              styles.streakBadge,
              {
                backgroundColor: theme.warningSoft,
              },
            ]}
          >
            <Text
              style={[
                styles.streakText,
                TABULAR_NUMS,
                { color: theme.warning },
              ]}
            >
              🔥 {streakDays}
            </Text>
          </View>

          <TouchableOpacity
            onPress={onPressAlerts}
            style={[
              styles.bellBtn,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
            ]}
          >
            <Ionicons
              name={alertCount > 0 ? 'notifications' : 'notifications-outline'}
              size={19}
              color={alertCount > 0 ? theme.warning : theme.textSecondary}
            />
            {alertCount > 0 && (
              <View
                style={[styles.dot, { backgroundColor: theme.danger }]}
              />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <View
        style={[
          styles.dateBar,
          { backgroundColor: theme.card, borderColor: theme.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => onSelectDate(shiftDateKey(selectedDateKey, -1))}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={20} color={theme.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dateCenter}
          onPress={() => onSelectDate(getTodayDateKey())}
          activeOpacity={0.7}
        >
          <Text style={[styles.dateLabel, { color: theme.textPrimary }]}>
            {formatDateSelectorLabel(selectedDateKey)} ▾
          </Text>
          <Text style={[styles.dateFull, { color: theme.textMuted }]}>
            ({formatTurkishLongDate(selectedDateKey)})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => onSelectDate(shiftDateKey(selectedDateKey, 1))}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          disabled={isToday}
          style={{ opacity: isToday ? 0.3 : 1 }}
        >
          <Ionicons
            name="chevron-forward"
            size={20}
            color={theme.textSecondary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
  },
  rightBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  streakBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  streakText: {
    fontSize: 13,
    fontWeight: '800',
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  dateCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  dateFull: {
    fontSize: 12,
    fontWeight: '500',
  },
});
