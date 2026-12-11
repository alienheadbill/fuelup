import type { BlockId, BlockTemplate, DateKey, DayOverride, Settings, ShiftType } from '../types';
import { daysBetween, minutesIntoDay, parseTime } from './dates';

export interface ResolvedBlock extends BlockTemplate {
  /** True when the time or enabled state differs from the shift template. */
  overridden: boolean;
  /** True when the block falls inside work hours. */
  duringWork: boolean;
}

export interface ResolvedDay {
  date: DateKey;
  shift: ShiftType;
  /** Shift came from a manual override rather than the repeating pattern. */
  shiftOverridden: boolean;
  workStart: string | null;
  workEnd: string | null;
  blocks: ResolvedBlock[]; // enabled + disabled, sorted by time
  note: string;
}

/** Shift from the repeating 14-day pattern (ignores overrides). */
export function patternShift(settings: Settings, date: DateKey): ShiftType {
  const { anchorDate, cycle } = settings.pattern;
  const n = cycle.length || 14;
  const idx = ((daysBetween(anchorDate, date) % n) + n) % n;
  return cycle[idx] ?? 'off';
}

export function resolveDay(settings: Settings, date: DateKey, override?: DayOverride): ResolvedDay {
  const base = patternShift(settings, date);
  const shift = override?.shift ?? base;
  const def = settings.shifts[shift];
  const start = def.start ? parseTime(def.start) : null;
  const end = def.end ? parseTime(def.end) : null;
  const blocks = def.blocks
    .map((b): ResolvedBlock => {
      const o = override?.blocks?.[b.id];
      const time = o?.time ?? b.time;
      const enabled = o?.enabled ?? b.enabled;
      const t = parseTime(time);
      return {
        ...b,
        time,
        enabled,
        overridden: (o?.time !== undefined && o.time !== b.time) || (o?.enabled !== undefined && o.enabled !== b.enabled),
        duringWork: start !== null && end !== null && t >= start && t < end,
      };
    })
    .sort((a, b) => parseTime(a.time) - parseTime(b.time));
  return {
    date,
    shift,
    shiftOverridden: override?.shift !== undefined && override.shift !== base,
    workStart: def.start,
    workEnd: def.end,
    blocks,
    note: override?.note ?? '',
  };
}

export function enabledBlocks(day: ResolvedDay): ResolvedBlock[] {
  return day.blocks.filter((b) => b.enabled);
}

export interface BlockTiming {
  current: ResolvedBlock | null; // block whose window we're in (from its time until the next block)
  next: ResolvedBlock | null; // first block whose time is still ahead
}

/**
 * Where `now` sits within a day's blocks. A block stays "current" for up to 90 minutes or until
 * the next block starts, whichever comes first.
 */
export function blockTiming(day: ResolvedDay, now: Date): BlockTiming {
  const mins = minutesIntoDay(now, day.date);
  const list = enabledBlocks(day);
  let current: ResolvedBlock | null = null;
  let next: ResolvedBlock | null = null;
  for (let i = 0; i < list.length; i++) {
    const t = parseTime(list[i].time);
    const nextT = i + 1 < list.length ? parseTime(list[i + 1].time) : Infinity;
    if (mins >= t && mins < Math.min(t + 90, nextT)) current = list[i];
    if (t > mins && !next) next = list[i];
  }
  return { current, next };
}

export function findBlock(day: ResolvedDay, id: BlockId): ResolvedBlock | undefined {
  return day.blocks.find((b) => b.id === id);
}

/** Merge a change into an existing override, removing it entirely if nothing is left. */
export function mergeOverride(existing: DayOverride | undefined, date: DateKey, patch: Partial<DayOverride>): DayOverride | null {
  const next: DayOverride = { ...(existing ?? { date }), ...patch, date };
  if (patch.blocks) next.blocks = { ...(existing?.blocks ?? {}), ...patch.blocks };
  const hasBlocks = next.blocks && Object.values(next.blocks).some((b) => b && (b.time !== undefined || b.enabled !== undefined));
  if (!hasBlocks) delete next.blocks;
  if (next.shift === undefined) delete next.shift;
  if (!next.note) delete next.note;
  return next.shift !== undefined || next.blocks || next.note ? next : null;
}

export const SHIFT_SHORT: Record<ShiftType, string> = { morning: 'Morning', evening: 'Evening', off: 'Off' };
