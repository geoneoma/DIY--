import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { formatClock } from '../utils/dateHelpers';

interface TimePickerRowProps {
  label: string;
  hour: number;
  minute: number;
  theme: ThemePalette;
  onChange: (hour: number, minute: number) => void;
}

export const TimePickerRow: React.FC<TimePickerRowProps> = ({
  label,
  hour,
  minute,
  theme,
  onChange,
}) => {
  const stepMinutes = (delta: number) => {
    const total = (hour * 60 + minute + delta + 1440) % 1440;
    onChange(Math.floor(total / 60), total % 60);
  };

  return (
    <View
      style={[
        styles.row,
        { backgroundColor: theme.background, borderColor: theme.border },
      ]}
    >
      <Text style={[styles.label, { color: theme.textSecondary }]}>
        {label}
      </Text>
      <View style={styles.controls}>
        <TouchableOpacity
          style={[
            styles.stepBtn,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
          onPress={() => stepMinutes(-30)}
        >
          <Text style={[styles.stepText, { color: theme.textPrimary }]}>-30dk</Text>
        </TouchableOpacity>
        <View style={[styles.clockBox, { backgroundColor: theme.accentSoft }]}>
          <Text
            style={[
              styles.clockText,
              TABULAR_NUMS,
              { color: theme.accentDark },
            ]}
          >
            {formatClock(hour, minute)}
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.stepBtn,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
          onPress={() => stepMinutes(30)}
        >
          <Text style={[styles.stepText, { color: theme.textPrimary }]}>+30dk</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  stepText: {
    fontSize: 12,
    fontWeight: '600',
  },
  clockBox: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    minWidth: 62,
    alignItems: 'center',
  },
  clockText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
