import type { ClockTime, DateKey } from '../types';

// All date math uses local calendar fields (never adding milliseconds) so it is correct
// across daylight-saving transitions.

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: DateKey, n: number): DateKey {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + n);
  return toDateKey(d);
}

/** Whole calendar days from a to b (b - a). */
export function daysBetween(a: DateKey, b: DateKey): number {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  return Math.round((Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) -
    Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86_400_000);
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayIndex(key: DateKey): number {
  return (parseDateKey(key).getDay() + 6) % 7;
}

export function startOfWeek(key: DateKey): DateKey {
  return addDays(key, -weekdayIndex(key));
}

export function rangeDays(start: DateKey, count: number): DateKey[] {
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}

/**
 * The "food day" a moment belongs to. Before `dayStartHour` (e.g. 3 AM) food still counts
 * toward the previous day, so a late snack after an evening shift stays with that day.
 */
export function foodDayKey(now: Date, dayStartHour: number): DateKey {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (now.getHours() < dayStartHour) d.setDate(d.getDate() - 1);
  return toDateKey(d);
}

export function parseTime(t: ClockTime): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(min: number): ClockTime {
  const m = ((min % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/**
 * Position of a clock time within a food day that starts at `dayStartHour`: times before the
 * boundary (e.g. a 1 AM snack when the day starts at 3 AM) count as the end of the day.
 */
export function dayMinutes(t: ClockTime, dayStartHour: number): number {
  const m = parseTime(t);
  return m < dayStartHour * 60 ? m + 1440 : m;
}

/** Calendar date on which a block at `t` actually happens for food day `dateKey`. */
export function calendarDateFor(dateKey: DateKey, t: ClockTime, dayStartHour: number): DateKey {
  return parseTime(t) < dayStartHour * 60 ? addDays(dateKey, 1) : dateKey;
}

/** Minutes since midnight of `dateKey` for `now` (can exceed 1440 or be negative). */
export function minutesIntoDay(now: Date, dateKey: DateKey): number {
  const dayDiff = daysBetween(dateKey, toDateKey(now));
  return dayDiff * 1440 + now.getHours() * 60 + now.getMinutes();
}

export function formatTime(t: ClockTime): string {
  const min = parseTime(t);
  const h = Math.floor(min / 60);
  const m = min % 60;
  const suffix = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function weekdayName(key: DateKey, short = false): string {
  const n = WEEKDAYS[weekdayIndex(key)];
  return short ? n.slice(0, 3) : n;
}

export function formatDate(key: DateKey, opts: { weekday?: boolean; year?: boolean } = {}): string {
  const d = parseDateKey(key);
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  const wd = opts.weekday ? `${weekdayName(key, true)}, ` : '';
  return `${wd}${base}${opts.year ? `, ${d.getFullYear()}` : ''}`;
}

export function monthLabel(key: DateKey): string {
  const d = parseDateKey(key);
  return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getMonth()]} ${d.getFullYear()}`;
}

/** Local Date for a clock time on a date. */
export function dateAt(key: DateKey, t: ClockTime): Date {
  const d = parseDateKey(key);
  const min = parseTime(t);
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d;
}

export function relativeDayLabel(key: DateKey, today: DateKey): string {
  const diff = daysBetween(today, key);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatDate(key, { weekday: true });
}
