import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { TABULAR_NUMS, ThemePalette } from '../config/theme';
import { formatNumberTR } from '../utils/macroHelpers';

interface CalorieRingProps {
  consumed: number;
  target: number;
  theme: ThemePalette;
  size?: number;
}

export const CalorieRing: React.FC<CalorieRingProps> = ({
  consumed,
  target,
  theme,
  size = 148,
}) => {
  const strokeWidth = 13;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = target > 0 ? Math.min(1, Math.max(0, consumed / target)) : 0;
  const strokeDashoffset = circumference * (1 - ratio);
  const percent = target > 0 ? Math.round((consumed / target) * 100) : 0;
  const remaining = Math.max(0, Math.round(target - consumed));
  const over = consumed > target && target > 0 ? Math.round(consumed - target) : 0;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.ringTrack}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={over > 0 ? theme.warning : theme.accent}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center}>
        <Text
          style={[
            styles.value,
            TABULAR_NUMS,
            { color: theme.textPrimary },
          ]}
        >
          {formatNumberTR(consumed)}
        </Text>
        <Text style={[styles.unit, { color: theme.textMuted }]}>KALORİ</Text>
        <Text
          style={[
            styles.sub,
            TABULAR_NUMS,
            { color: over > 0 ? theme.warning : theme.accentDark },
          ]}
        >
          {over > 0
            ? `+${formatNumberTR(over)} aşıldı`
            : `${formatNumberTR(remaining)} kaldı`}
        </Text>
        <View
          style={[
            styles.badge,
            { backgroundColor: theme.accentSoft },
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              TABULAR_NUMS,
              { color: theme.accentDark },
            ]}
          >
            %{percent}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  unit: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 1,
  },
  sub: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  badge: {
    marginTop: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
