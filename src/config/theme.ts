import { TextStyle } from 'react-native';

export interface ThemePalette {
  isDark: boolean;
  background: string;
  card: string;
  cardElevated: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentDark: string;
  accentSoft: string;
  accentText: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  ringTrack: string;
  tabBar: string;
  shadowColor: string;
}

export const LIGHT_THEME: ThemePalette = {
  isDark: false,
  background: '#F9FAFB',
  card: '#FFFFFF',
  cardElevated: '#F3F4F6',
  border: '#E5E7EB',
  borderSubtle: '#F1F5F9',
  textPrimary: '#0F2922',
  textSecondary: '#1F2937',
  textMuted: '#6B7280',
  accent: '#10B981',
  accentDark: '#059669',
  accentSoft: '#D1FAE5',
  accentText: '#FFFFFF',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  info: '#2563EB',
  infoSoft: '#DBEAFE',
  protein: '#10B981',
  carbs: '#3B82F6',
  fat: '#F59E0B',
  fiber: '#8B5CF6',
  ringTrack: '#E5E7EB',
  tabBar: '#FFFFFF',
  shadowColor: '#0F2922',
};

export const DARK_THEME: ThemePalette = {
  isDark: true,
  background: '#0E1116',
  card: '#181C24',
  cardElevated: '#222834',
  border: '#2A313E',
  borderSubtle: '#1F2530',
  textPrimary: '#E2E8F0',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  accent: '#34D399',
  accentDark: '#10B981',
  accentSoft: 'rgba(52, 211, 153, 0.16)',
  accentText: '#0E1116',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.16)',
  danger: '#F87171',
  dangerSoft: 'rgba(248, 113, 113, 0.16)',
  info: '#60A5FA',
  infoSoft: 'rgba(96, 165, 250, 0.16)',
  protein: '#34D399',
  carbs: '#60A5FA',
  fat: '#FBBF24',
  fiber: '#A78BFA',
  ringTrack: '#262E3B',
  tabBar: '#141820',
  shadowColor: '#000000',
};

export const TABULAR_NUMS: TextStyle = {
  fontVariant: ['tabular-nums'],
};
