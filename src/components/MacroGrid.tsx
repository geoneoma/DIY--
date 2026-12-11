import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { MacroTotals } from '../types';
import { calculatePercent } from '../utils/macroHelpers';

interface MacroGridProps {
  consumed: MacroTotals;
  target: MacroTotals;
  theme: ThemePalette;
}

export const MacroGrid: React.FC<MacroGridProps> = ({
  consumed,
  target,
  theme,
}) => {
  const columns = [
    {
      key: 'protein',
      label: 'Protein',
      val: consumed.protein,
      max: target.protein,
      color: theme.protein,
    },
    {
      key: 'carbs',
      label: 'Karb.',
      val: consumed.carbs,
      max: target.carbs,
      color: theme.carbs,
    },
    {
      key: 'fat',
      label: 'Yağ',
      val: consumed.fat,
      max: target.fat,
      color: theme.fat,
    },
    {
      key: 'fiber',
      label: 'Lif',
      val: consumed.fiber,
      max: target.fiber,
      color: theme.fiber,
    },
  ];

  return (
    <View style={styles.row}>
      {columns.map((col) => {
        const pct = calculatePercent(col.val, col.max);
        const barWidth = Math.min(100, pct);
        return (
          <View
            key={col.key}
            style={[
              styles.card,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
              },
            ]}
          >
            <Text style={[styles.label, { color: theme.textMuted }]}>
              {col.label}
            </Text>
            <Text
              style={[
                styles.numbers,
                TABULAR_NUMS,
                { color: theme.textPrimary },
              ]}
              numberOfLines={1}
            >
              {Math.round(col.val)}
              <Text style={[styles.target, { color: theme.textMuted }]}>
                /{Math.round(col.max)}g
              </Text>
            </Text>
            <View
              style={[styles.track, { backgroundColor: theme.ringTrack }]}
            >
              <View
                style={[
                  styles.fill,
                  { width: `${barWidth}%`, backgroundColor: col.color },
                ]}
              />
            </View>
            <Text style={[styles.pct, TABULAR_NUMS, { color: col.color }]}>
              %{pct}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  card: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  numbers: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  target: {
    fontSize: 11,
    fontWeight: '500',
  },
  track: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 5,
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  pct: {
    fontSize: 10,
    fontWeight: '700',
  },
});
