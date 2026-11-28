import type { RecurrenceType } from '../types';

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

const TURKISH_MONTHS_SHORT = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
];

const TURKISH_DAYS = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
];

export const TURKISH_DAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayKey(): string {
  return toLocalDateKey(new Date());
}

export function addDays(dateStr: string, days: number): string {
  const d = parseDateKey(dateStr);
  d.setDate(d.getDate() + days);
  return toLocalDateKey(d);
}

export function getDaysRemaining(dateStr: string, fromDateStr = getTodayKey()): number {
  const target = parseDateKey(dateStr);
  const from = parseDateKey(fromDateStr);
  const diffMs = target.getTime() - from.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function formatTurkishDate(date: Date = new Date()): string {
  const dayNum = date.getDate();
  const month = TURKISH_MONTHS[date.getMonth()];
  const weekday = TURKISH_DAYS[date.getDay()];
  return `${dayNum} ${month} ${weekday}`;
}

export function formatShortDate(dateStr: string): string {
  const d = parseDateKey(dateStr);
  return `${d.getDate()} ${TURKISH_MONTHS_SHORT[d.getMonth()]}`;
}

export function formatFullDate(dateStr: string): string {
  const d = parseDateKey(dateStr);
  return `${d.getDate()} ${TURKISH_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function getGreeting(date: Date = new Date()): string {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'Günaydın';
  if (h >= 12 && h < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

export function getLast7DayKeys(): string[] {
  const today = getTodayKey();
  const keys: string[] = [];
  for (let i = 6; i >= 0; i--) {
    keys.push(addDays(today, -i));
  }
  return keys;
}

/**
 * Returns 0 = Pazartesi .. 6 = Pazar
 */
export function getDayOfWeekIndex(dateStr: string = getTodayKey()): number {
  const jsDay = parseDateKey(dateStr).getDay(); // 0 = Sun .. 6 = Sat
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function advanceRecurrenceDate(dateStr: string, recurrence: RecurrenceType): string {
  if (recurrence === 'none') return dateStr;
  const d = parseDateKey(dateStr);
  const originalDay = d.getDate();

  if (recurrence === 'monthly') {
    d.setMonth(d.getMonth() + 1, 1);
    const maxDays = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(originalDay, maxDays));
    return toLocalDateKey(d);
  }

  if (recurrence === 'yearly') {
    d.setFullYear(d.getFullYear() + 1, d.getMonth(), 1);
    const maxDays = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(originalDay, maxDays));
    return toLocalDateKey(d);
  }

  return dateStr;
}

export function formatCountdownLabel(days: number): string {
  if (days === 0) return 'BUGÜN';
  if (days === 1) return 'YARIN';
  if (days === -1) return 'DÜN GEÇTİ';
  if (days < -1) return `${Math.abs(days)} GÜN GEÇTİ`;
  return `${days} GÜN`;
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return `${TURKISH_MONTHS[monthIndex]} ${year}`;
}

export interface CalendarGridDay {
  dateKey: string;
  day: number;
  inCurrentMonth: boolean;
}

/**
 * Returns a Monday-first (Pzt..Paz) calendar grid for the given year & 0-indexed month.
 */
export function getMonthGridDays(year: number, monthIndex: number): CalendarGridDay[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startOffset = firstOfMonth.getDay() === 0 ? 6 : firstOfMonth.getDay() - 1;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

  const gridStart = new Date(year, monthIndex, 1 - startOffset);
  const cells: CalendarGridDay[] = [];

  for (let i = 0; i < totalCells; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    cells.push({
      dateKey: toLocalDateKey(d),
      day: d.getDate(),
      inCurrentMonth: d.getMonth() === monthIndex && d.getFullYear() === year,
    });
  }

  return cells;
}

export function matchesDeadlineOnDate(
  deadline: { dueDate: string; recurrence: RecurrenceType; completed: boolean },
  dateKey: string
): 'exact' | 'projected' | null {
  if (deadline.dueDate === dateKey) return 'exact';
  if (deadline.completed || deadline.recurrence === 'none' || dateKey <= deadline.dueDate) {
    return null;
  }

  const [baseY, baseM, baseD] = deadline.dueDate.split('-').map(Number);
  const [targetY, targetM, targetD] = dateKey.split('-').map(Number);

  if (deadline.recurrence === 'monthly') {
    const maxDay = new Date(targetY, targetM, 0).getDate();
    if (targetD === Math.min(baseD, maxDay)) {
      return 'projected';
    }
    return null;
  }

  if (deadline.recurrence === 'yearly') {
    if (targetY > baseY && targetM === baseM) {
      const maxDay = new Date(targetY, targetM, 0).getDate();
      if (targetD === Math.min(baseD, maxDay)) {
        return 'projected';
      }
    }
    return null;
  }

  return null;
}
