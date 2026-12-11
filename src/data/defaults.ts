import type { BlockId, BlockTemplate, PatternPreset, Settings, ShiftDefinition, ShiftType, SlotKind } from '../types';
import { addDays, minutesToTime, parseTime, startOfWeek } from '../lib/dates';

// v2: added tracking mode (default) and goal weight.
export const SCHEMA_VERSION = 2;

export const BLOCK_ORDER: BlockId[] = ['breakfast', 'am_snack', 'lunch', 'pm_snack', 'dinner', 'evening_snack'];

const BLOCK_META: Record<BlockId, { label: string; kinds: SlotKind[] }> = {
  breakfast: { label: 'Breakfast', kinds: ['breakfast'] },
  am_snack: { label: 'Morning snack', kinds: ['snack', 'drink'] },
  lunch: { label: 'Lunch', kinds: ['meal'] },
  pm_snack: { label: 'Smoothie or snack', kinds: ['drink', 'snack'] },
  dinner: { label: 'Dinner', kinds: ['meal'] },
  evening_snack: { label: 'Evening snack', kinds: ['snack', 'drink'] },
};

export function blockLabel(id: BlockId): string {
  return BLOCK_META[id].label;
}

function blocks(times: string[]): BlockTemplate[] {
  return BLOCK_ORDER.map((id, i) => ({ id, label: BLOCK_META[id].label, time: times[i], enabled: true, kinds: BLOCK_META[id].kinds }));
}

export function defaultShifts(): Record<ShiftType, ShiftDefinition> {
  return {
    morning: {
      type: 'morning',
      label: 'Morning shift',
      start: '06:00',
      end: '14:00',
      wake: '05:00',
      bed: '21:30',
      enabled: true,
      blocks: blocks(['05:30', '09:00', '11:30', '14:30', '17:30', '20:30']),
    },
    evening: {
      type: 'evening',
      label: 'Evening shift',
      start: '11:00',
      end: '19:00',
      wake: '08:30',
      bed: '22:30',
      enabled: true,
      blocks: blocks(['09:00', '11:00', '13:30', '16:00', '19:30', '21:30']),
    },
    off: {
      type: 'off',
      label: 'Day off',
      start: null,
      end: null,
      wake: '08:30',
      bed: '22:00',
      enabled: true,
      blocks: blocks(['09:00', '11:00', '13:00', '15:30', '18:00', '21:00']),
    },
  };
}

/** Eating blocks for a set of times, keeping labels and slot kinds. */
export function blocksFromTimes(times: string[], previous?: BlockTemplate[]): BlockTemplate[] {
  return blocks(times).map((b, i) => ({ ...b, enabled: previous?.[i]?.enabled ?? true }));
}

/**
 * Six eating times spread evenly across the waking day: the first 30 minutes after waking,
 * the last an hour before bed, rounded to 15 minutes. Handles bedtimes after midnight.
 */
export function suggestBlockTimes(wake: string, bed: string): string[] {
  const w = parseTime(wake);
  let b = parseTime(bed);
  if (b <= w) b += 1440;
  const first = w + 30;
  const last = Math.max(first + 5 * 60, b - 60); // at least an hour between blocks
  const step = (last - first) / 5;
  return Array.from({ length: 6 }, (_, i) => minutesToTime(Math.round((first + i * step) / 15) * 15));
}

export interface CycleOptions {
  /** Weekend pattern: one worked weekend every `weeks` weeks (1 = every weekend). */
  weeks?: number;
  /** Friday before a worked Saturday and Monday after a worked Sunday are days off. */
  bridgeDaysOff?: boolean;
  /** Which days of the worked weekend are worked. */
  weekendDays?: 'both' | 'sat' | 'sun';
  /** Fixed pattern: which weekdays are work days, Monday first. */
  workDays?: boolean[];
  shift?: ShiftType;
}

/**
 * Build a repeating cycle from a preset. For weekend patterns the worked weekend is the last
 * week of the cycle, and (with bridge days) the Monday that starts the cycle is the day off
 * after it.
 */
export function buildCycle(preset: PatternPreset, opts: CycleOptions = {}): ShiftType[] {
  const w = opts.shift ?? 'morning';
  if (preset === 'none' || preset === 'varies') return Array(7).fill('off');
  if (preset === 'fixed') {
    const days = opts.workDays ?? [true, true, true, true, true, false, false];
    return days.map((d) => (d ? w : 'off'));
  }
  const weeks = Math.min(4, Math.max(1, opts.weeks ?? 2));
  const bridge = opts.bridgeDaysOff ?? true;
  const days = opts.weekendDays ?? 'both';
  const sat = days !== 'sun';
  const sun = days !== 'sat';
  const cycle: ShiftType[] = [];
  for (let k = 0; k < weeks; k++) {
    const worked = k === weeks - 1;
    const week: ShiftType[] = worked
      ? [w, w, w, w, bridge && sat ? 'off' : w, sat ? w : 'off', sun ? w : 'off']
      : [w, w, w, w, w, 'off', 'off'];
    cycle.push(...week);
  }
  if (bridge && sun) cycle[0] = 'off'; // Monday after the worked Sunday (the cycle wraps around)
  return cycle;
}

/** The original alternating-weekend cycle. */
export function defaultCycle(workShift: ShiftType = 'morning'): ShiftType[] {
  return buildCycle('weekends', { weeks: 2, shift: workShift });
}

/**
 * Anchor a pattern so that the week containing `today` is week `weekIndex` (0-based) of the
 * cycle. For weekend patterns, the worked weekend `weeksAway` weeks from now (0 = this weekend)
 * is week index `weeks - 1 - weeksAway`.
 */
export function anchorFor(today: string, weekIndex: number): string {
  return addDays(startOfWeek(today), -7 * weekIndex);
}

export function weekIndexForNextWorkedWeekend(weeks: number, weeksAway: number): number {
  return (((weeks - 1 - weeksAway) % weeks) + weeks) % weeks;
}

/** Which week of the cycle `date` falls in (0-based). */
export function cycleWeekIndex(pattern: { anchorDate: string; cycle: unknown[] }, date: string): number {
  const weeks = Math.max(1, Math.round(pattern.cycle.length / 7));
  const diff = Math.round((new Date(startOfWeek(date) + 'T12:00').getTime() - new Date(pattern.anchorDate + 'T12:00').getTime()) / (7 * 86_400_000));
  return ((diff % weeks) + weeks) % weeks;
}

/**
 * Pick a "day starts at" hour that keeps a whole waking day together when bedtimes run past
 * midnight (night shifts). Returns at least `current`'s default of 3 and at most 11.
 */
export function suggestDayStartHour(shifts: Record<ShiftType, ShiftDefinition>): number {
  let latest = 0; // minutes after midnight of the latest bedtime that crosses midnight
  for (const d of Object.values(shifts)) {
    if (!d.enabled || !d.wake || !d.bed) continue;
    const w = parseTime(d.wake);
    const b = parseTime(d.bed);
    if (b < w) latest = Math.max(latest, b);
  }
  if (latest < 3 * 60) return 3;
  return Math.min(11, Math.ceil((latest + 1) / 60));
}

export function defaultSettings(today: string): Settings {
  return {
    id: 'settings',
    schemaVersion: SCHEMA_VERSION,
    onboarded: false,
    safetyAcknowledgedAt: null,
    profile: {
      name: '',
      // Personal details are entered during onboarding and stored only on the device.
      age: null,
      heightIn: null,
      startWeightLb: null,
      milestones: [],
      goalWeightLb: null,
    },
    calorieTarget: null,
    proteinTarget: null,
    targetNote: '',
    targetHistory: [],
    shifts: defaultShifts(),
    pattern: { anchorDate: anchorFor(today, 0), cycle: defaultCycle('morning'), preset: 'weekends' },
    dayStartHour: 3,
    theme: 'system',
    reminders: { enabled: false, leadMinutes: 0, gapHours: 3 },
    mode: 'track',
    planner: { maxPrepMinutes: null, workBlocksUseWorkMeals: true, chainLeftovers: true, preferPantry: true },
    movement: { enabled: true, includeInCalendar: false, suggestStrength: false, wakeLeadMinutes: 15 },
  };
}
