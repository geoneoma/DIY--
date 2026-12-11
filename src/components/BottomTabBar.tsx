import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemePalette } from '../config/theme';
import { AppTab } from '../types';

interface BottomTabBarProps {
  activeTab: AppTab;
  theme: ThemePalette;
  onSelect: (tab: AppTab) => void;
}

const TABS: Array<{
  key: AppTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'today', label: 'Bugün', icon: 'today-outline', activeIcon: 'today' },
  {
    key: 'plan',
    label: 'Plan',
    icon: 'calendar-outline',
    activeIcon: 'calendar',
  },
  {
    key: 'quick-log',
    label: 'Ekle',
    icon: 'add-circle-outline',
    activeIcon: 'add-circle',
  },
  {
    key: 'kitchen',
    label: 'Mutfak',
    icon: 'restaurant-outline',
    activeIcon: 'restaurant',
  },
  {
    key: 'settings',
    label: 'Ayarlar',
    icon: 'settings-outline',
    activeIcon: 'settings',
  },
];

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  theme,
  onSelect,
}) => {
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.tabBar,
          borderTopColor: theme.border,
        },
      ]}
    >
      {TABS.map((t) => {
        const active = activeTab === t.key;
        return (
          <TouchableOpacity
            key={t.key}
            style={styles.tab}
            onPress={() => onSelect(t.key)}
            activeOpacity={0.75}
          >
            <Ionicons
              name={active ? t.activeIcon : t.icon}
              size={22}
              color={active ? theme.accent : theme.textMuted}
            />
            <Text
              style={[
                styles.label,
                {
                  color: active ? theme.accent : theme.textMuted,
                  fontWeight: active ? '700' : '500',
                },
              ]}
            >
              {t.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingBottom: 10,
    paddingHorizontal: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontSize: 11,
  },
});
