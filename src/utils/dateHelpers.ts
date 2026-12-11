import { DietMeal, MealLogEntry, ThemeSchedule } from '../types';

const TURKISH_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const TURKISH_WEEKDAYS = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
];

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return getTodayDateKey(d);
}

export function formatTurkishLongDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const day = d.getDate();
  const month = TURKISH_MONTHS[d.getMonth()] || '';
  const weekday = TURKISH_WEEKDAYS[d.getDay()] || '';
  return `${day} ${month} ${weekday}`;
}

export function formatDateSelectorLabel(dateKey: string): string {
  const today = getTodayDateKey();
  if (dateKey === today) return 'Bugün';
  if (dateKey === shiftDateKey(today, -1)) return 'Dün';
  if (dateKey === shiftDateKey(today, 1)) return 'Yarın';
  const d = parseDateKey(dateKey);
  return `${d.getDate()} ${TURKISH_MONTHS[d.getMonth()]}`;
}

export function formatTimeShort(isoOrHhMm: string): string {
  if (/^\d{2}:\d{2}$/.test(isoOrHhMm)) return isoOrHhMm;
  const d = new Date(isoOrHhMm);
  if (Number.isNaN(d.getTime())) return isoOrHhMm;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function isTimeInSchedule(now: Date, schedule: ThemeSchedule): boolean {
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = schedule.startHour * 60 + schedule.startMinute;
  const endMins = schedule.endHour * 60 + schedule.endMinute;

  if (startMins === endMins) return false;
  if (startMins < endMins) {
    return currentMins >= startMins && currentMins < endMins;
  }
  // Overnight span e.g. 20:00 -> 07:00
  return currentMins >= startMins || currentMins < endMins;
}

export function formatClock(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function mealTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 12 * 60;
  return h * 60 + m;
}

export function pickNextMeal(
  meals: DietMeal[],
  todayLogs: MealLogEntry[],
  now = new Date()
): DietMeal | null {
  if (meals.length === 0) return null;
  const completedIds = new Set(
    todayLogs.map((l) => l.mealId).filter((id): id is string => Boolean(id))
  );
  const pending = [...meals]
    .filter((m) => !completedIds.has(m.id))
    .sort((a, b) => mealTimeToMinutes(a.time) - mealTimeToMinutes(b.time));

  if (pending.length === 0) return null;

  const nowMins = now.getHours() * 60 + now.getMinutes();
  const upcomingOrRecent = pending.find(
    (m) => mealTimeToMinutes(m.time) >= nowMins - 90
  );
  return upcomingOrRecent || pending[0];
}

export function calculateStreakDays(
  logsByDate: Record<string, MealLogEntry[]>,
  referenceDateKey = getTodayDateKey()
): number {
  let streak = 0;
  const todayHasLogs = (logsByDate[referenceDateKey]?.length ?? 0) > 0;
  let cursor = todayHasLogs
    ? referenceDateKey
    : shiftDateKey(referenceDateKey, -1);

  for (let i = 0; i < 365; i++) {
    const entries = logsByDate[cursor];
    if (!entries || entries.length === 0) break;
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}
