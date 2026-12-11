import type { BlockId, DateKey, JournalEntry, LogEntry, Nutrition, WeightEntry } from '../types';
import { addDays, daysBetween, rangeDays } from './dates';
import { sumN, ZERO } from './nutrition';

export function logsByDate(logs: LogEntry[]): Map<DateKey, LogEntry[]> {
  const m = new Map<DateKey, LogEntry[]>();
  for (const l of logs) {
    const list = m.get(l.date) ?? [];
    list.push(l);
    m.set(l.date, list);
  }
  return m;
}

export function dayTotals(logs: LogEntry[]): Nutrition {
  return logs.length ? sumN(logs.map((l) => l.nutrition)) : ZERO;
}

export type BlockState = 'eaten' | 'some' | 'none';

/** "eaten" once ≥ ¾ of the served amount was logged in total; any smaller amount is "some". */
export function blockState(logs: LogEntry[], blockId: BlockId): BlockState {
  const mine = logs.filter((l) => l.blockId === blockId);
  if (!mine.length) return 'none';
  const total = mine.reduce((a, l) => a + l.fraction, 0);
  return total >= 0.75 ? 'eaten' : 'some';
}

export interface DailyPoint {
  date: DateKey;
  calories: number;
  protein: number;
  blocksWithFood: number;
  hasLogs: boolean;
}

export function dailySeries(logs: LogEntry[], start: DateKey, days: number): DailyPoint[] {
  const by = logsByDate(logs);
  return rangeDays(start, days).map((date) => {
    const list = by.get(date) ?? [];
    const t = dayTotals(list);
    return {
      date,
      calories: Math.round(t.calories),
      protein: Math.round(t.protein),
      blocksWithFood: new Set(list.map((l) => l.blockId ?? `x-${l.id}`)).size,
      hasLogs: list.length > 0,
    };
  });
}

export function average(nums: number[]): number | null {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

/** Linear-regression slope of weight in lb per week. Needs ≥ 2 points spanning ≥ 5 days. */
export function weightTrendPerWeek(entries: WeightEntry[]): number | null {
  if (entries.length < 2) return null;
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const t0 = sorted[0].date;
  const xs = sorted.map((e) => daysBetween(t0, e.date));
  if (xs[xs.length - 1] < 5) return null;
  const ys = sorted.map((e) => e.weightLb);
  const mx = average(xs)!;
  const my = average(ys)!;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? null : (num / den) * 7;
}

export function latestWeight(entries: WeightEntry[]): WeightEntry | null {
  // Latest date wins; for the same date, the most recently added entry wins.
  let best: WeightEntry | null = null;
  for (const e of entries) if (!best || e.date >= best.date) best = e;
  return best;
}

export interface PeriodSummary {
  label: string;
  start: DateKey;
  avgWeight: number | null;
  avgCalories: number | null;
  daysLogged: number;
}

/** Average weight and intake per calendar month (most recent first). */
export function monthlySummaries(weights: WeightEntry[], logs: LogEntry[], count = 6, today: DateKey): PeriodSummary[] {
  const out: PeriodSummary[] = [];
  const [y, m] = today.split('-').map(Number);
  const byDate = logsByDate(logs);
  for (let i = 0; i < count; i++) {
    const d = new Date(y, m - 1 - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const ws = weights.filter((w) => w.date.startsWith(key)).map((w) => w.weightLb);
    const days = [...byDate.entries()].filter(([date]) => date.startsWith(key));
    out.push({
      label: d.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      start: `${key}-01`,
      avgWeight: average(ws),
      avgCalories: average(days.map(([, l]) => dayTotals(l).calories)),
      daysLogged: days.length,
    });
  }
  return out;
}

export interface WeeklySummary {
  start: DateKey;
  avgWeight: number | null;
  avgCalories: number | null;
  daysLogged: number;
}

export function weeklySummaries(weights: WeightEntry[], logs: LogEntry[], weekStarts: DateKey[]): WeeklySummary[] {
  const byDate = logsByDate(logs);
  return weekStarts.map((start) => {
    const days = rangeDays(start, 7);
    const ws = weights.filter((w) => days.includes(w.date)).map((w) => w.weightLb);
    const logged = days.filter((d) => byDate.has(d));
    return {
      start,
      avgWeight: average(ws),
      avgCalories: average(logged.map((d) => dayTotals(byDate.get(d)!).calories)),
      daysLogged: logged.length,
    };
  });
}

/** Average fraction eaten per block, for blocks that had something logged. */
export function blockAverages(logs: LogEntry[], since: DateKey): Partial<Record<BlockId, { avgFraction: number; count: number }>> {
  const out: Partial<Record<BlockId, { sum: number; count: number }>> = {};
  for (const l of logs) {
    if (!l.blockId || l.date < since) continue;
    const o = (out[l.blockId] ??= { sum: 0, count: 0 });
    o.sum += Math.min(l.fraction, 1);
    o.count++;
  }
  const res: Partial<Record<BlockId, { avgFraction: number; count: number }>> = {};
  for (const [k, v] of Object.entries(out)) res[k as BlockId] = { avgFraction: v!.sum / v!.count, count: v!.count };
  return res;
}

// ───── Appetite correlations (descriptive only) ─────

export function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const mx = average(xs)!;
  const my = average(ys)!;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

export type Insight =
  | { kind: 'numeric'; field: string; label: string; r: number; n: number; text: string }
  | { kind: 'boolean'; field: string; label: string; diff: number; yesAvg: number; noAvg: number; nYes: number; nNo: number; text: string };

const NUMERIC_FIELDS: { field: keyof JournalEntry; label: string }[] = [
  { field: 'hunger', label: 'Hunger rating' },
  { field: 'interest', label: 'Interest in food' },
  { field: 'energy', label: 'Energy rating' },
  { field: 'sleepHours', label: 'Hours of sleep' },
  { field: 'caffeine', label: 'Caffeine servings' },
];

const BOOLEAN_FIELDS: { field: keyof JournalEntry; label: string; yes: string }[] = [
  { field: 'cannabis', label: 'Cannabis use', yes: 'you noted cannabis use' },
  { field: 'coldExtremities', label: 'Cold hands or feet', yes: 'you noted cold hands or feet' },
  { field: 'nausea', label: 'Nausea', yes: 'you noted nausea' },
  { field: 'earlyFullness', label: 'Early fullness', yes: 'you noted early fullness' },
];

export const MIN_DAYS_FOR_INSIGHTS = 7;

function strength(r: number): string {
  const a = Math.abs(r);
  if (a >= 0.6) return 'a strong';
  if (a >= 0.35) return 'a moderate';
  return 'a weak';
}

/**
 * Describe how journal fields line up with logged calories on the same day.
 * Only days with both a journal entry and at least one food log are used.
 */
export function appetiteInsights(journal: JournalEntry[], logs: LogEntry[]): { days: number; insights: Insight[] } {
  const by = logsByDate(logs);
  const days = journal.filter((j) => by.has(j.date));
  const cal = (j: JournalEntry) => dayTotals(by.get(j.date)!).calories;
  const insights: Insight[] = [];
  if (days.length < MIN_DAYS_FOR_INSIGHTS) return { days: days.length, insights };

  for (const { field, label } of NUMERIC_FIELDS) {
    const pairs = days.filter((j) => typeof j[field] === 'number') as JournalEntry[];
    if (pairs.length < MIN_DAYS_FOR_INSIGHTS) continue;
    const r = pearson(pairs.map((j) => j[field] as number), pairs.map(cal));
    if (r === null || Math.abs(r) < 0.2) continue;
    const dir = r > 0 ? 'higher' : 'lower';
    insights.push({
      kind: 'numeric', field, label, r, n: pairs.length,
      text: `${label} shows ${strength(r)} ${r > 0 ? 'positive' : 'negative'} association with calories logged: on days it was higher, intake tended to be ${dir} (r = ${r.toFixed(2)}, ${pairs.length} days).`,
    });
  }
  for (const { field, label, yes } of BOOLEAN_FIELDS) {
    const y = days.filter((j) => j[field] === true);
    const n = days.filter((j) => j[field] === false);
    if (y.length < 3 || n.length < 3) continue;
    const yesAvg = average(y.map(cal))!;
    const noAvg = average(n.map(cal))!;
    const diff = yesAvg - noAvg;
    if (Math.abs(diff) < 100) continue;
    insights.push({
      kind: 'boolean', field, label, diff, yesAvg, noAvg, nYes: y.length, nNo: n.length,
      text: `On days ${yes}, you logged about ${Math.round(Math.abs(diff))} kcal ${diff > 0 ? 'more' : 'less'} on average (${y.length} days vs ${n.length} days without).`,
    });
  }
  insights.sort((a, b) => (b.kind === 'numeric' ? Math.abs(b.r) : Math.abs(b.diff) / 500) - (a.kind === 'numeric' ? Math.abs(a.r) : Math.abs(a.diff) / 500));
  return { days: days.length, insights };
}

export function journalAverages(journal: JournalEntry[], since: DateKey) {
  const recent = journal.filter((j) => j.date >= since);
  const avg = (f: keyof JournalEntry) => average(recent.map((j) => j[f]).filter((v): v is number => typeof v === 'number'));
  return { days: recent.length, hunger: avg('hunger'), interest: avg('interest'), energy: avg('energy'), sleep: avg('sleepHours') };
}

export function weekStartsBack(today: DateKey, startOfWeekFn: (d: DateKey) => DateKey, count: number): DateKey[] {
  const first = startOfWeekFn(today);
  return Array.from({ length: count }, (_, i) => addDays(first, -7 * i));
}

// ───── How often (tracking mode) ─────

export interface Occasion {
  start: Date;
  logs: LogEntry[];
  calories: number;
}

/** Items logged within `windowMin` of each other count as one time eating. */
export function eatingOccasions(logs: LogEntry[], windowMin = 30): Occasion[] {
  const sorted = [...logs].sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
  const out: Occasion[] = [];
  let lastTime = -Infinity;
  for (const l of sorted) {
    const t = new Date(l.loggedAt).getTime();
    if (!out.length || t - lastTime > windowMin * 60_000) out.push({ start: new Date(t), logs: [], calories: 0 });
    const o = out[out.length - 1];
    o.logs.push(l);
    o.calories += l.nutrition.calories;
    lastTime = t;
  }
  return out;
}

export function lastAteAt(logs: LogEntry[]): Date | null {
  let best: string | null = null;
  for (const l of logs) if (!best || l.loggedAt > best) best = l.loggedAt;
  return best ? new Date(best) : null;
}

/** Longest gap between eating occasions within the list, in minutes (null if fewer than 2). */
export function longestGapMinutes(occasions: Occasion[]): number | null {
  if (occasions.length < 2) return null;
  let best = 0;
  for (let i = 1; i < occasions.length; i++) best = Math.max(best, (occasions[i].start.getTime() - occasions[i - 1].start.getTime()) / 60_000);
  return Math.round(best);
}

export interface FrequencyDay {
  date: DateKey;
  times: number;
  calories: number;
  longestGap: number | null;
}

export function frequencySeries(logs: LogEntry[], start: DateKey, days: number): FrequencyDay[] {
  const by = logsByDate(logs);
  return rangeDays(start, days).map((date) => {
    const list = by.get(date) ?? [];
    const occ = eatingOccasions(list);
    return { date, times: occ.length, calories: Math.round(dayTotals(list).calories), longestGap: longestGapMinutes(occ) };
  });
}

/** "2 hr 15 min", "45 min". */
export function formatDuration(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} hr ${r} min` : `${h} hr`;
}

/** Progress from start weight toward the goal weight (0..1), or null when not set. */
export function goalProgress(start: number | null, current: number | null, goal: number | null | undefined): number | null {
  if (start === null || current === null || !goal || goal === start) return null;
  return Math.min(1, Math.max(0, (current - start) / (goal - start)));
}
