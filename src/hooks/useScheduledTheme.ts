import { useEffect, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { DARK_THEME, LIGHT_THEME, ThemePalette } from '../config/theme';
import { ThemeMode, ThemeSchedule } from '../types';
import { isTimeInSchedule } from '../utils/dateHelpers';

function computeIsDark(
  mode: ThemeMode,
  schedule: ThemeSchedule,
  systemScheme: ReturnType<typeof useColorScheme>,
  now: Date
): boolean {
  switch (mode) {
    case 'light':
      return false;
    case 'dark':
      return true;
    case 'system':
      return systemScheme === 'dark';
    case 'scheduled':
      return isTimeInSchedule(now, schedule);
  }
}

export function useScheduledTheme(
  mode: ThemeMode,
  schedule: ThemeSchedule
): { isDark: boolean; theme: ThemePalette } {
  const systemScheme = useColorScheme();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (mode !== 'scheduled') return;

    const bump = () => setTick((t) => t + 1);

    // Check every 60 seconds and immediately when app comes to foreground
    const interval = setInterval(bump, 60000);
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        bump();
      }
    });

    // Also schedule an exact timer for the next minute boundary
    const now = new Date();
    const msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
    const minuteTimer = setTimeout(bump, Math.max(500, msToNextMinute));

    return () => {
      clearInterval(interval);
      clearTimeout(minuteTimer);
      sub.remove();
    };
  }, [
    mode,
    schedule.startHour,
    schedule.startMinute,
    schedule.endHour,
    schedule.endMinute,
    tick,
  ]);

  const isDark = computeIsDark(mode, schedule, systemScheme, new Date());
  return {
    isDark,
    theme: isDark ? DARK_THEME : LIGHT_THEME,
  };
}
