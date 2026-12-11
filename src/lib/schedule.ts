import type { BlockId, BlockTemplate, DateKey, DayOverride, Settings, ShiftType } from '../types';
import { dayMinutes, daysBetween, formatTime, minutesIntoDay } from './dates';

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
  const requested = override?.shift ?? base;
  // A pattern or override can still point at a shift slot the user has since turned off.
  const shift: ShiftType = settings.shifts[requested]?.enabled === false ? 'off' : requested;
  const def = settings.shifts[shift];
  const ds = settings.dayStartHour;
  const { start, end } = workWindow(def.start, def.end, ds);
  const blocks = def.blocks
    .map((b): ResolvedBlock => {
      const o = override?.blocks?.[b.id];
      const time = o?.time ?? b.time;
      const enabled = o?.enabled ?? b.enabled;
      const t = dayMinutes(time, ds);
      return {
        ...b,
        time,
        enabled,
        overridden: (o?.time !== undefined && o.time !== b.time) || (o?.enabled !== undefined && o.enabled !== b.enabled),
        duringWork: start !== null && end !== null && t >= start && t < end,
      };
    })
    .sort((a, b) => dayMinutes(a.time, ds) - dayMinutes(b.time, ds));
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

/** Work hours as minutes within the food day; an end at or before the start runs past midnight. */
export function workWindow(start: string | null, end: string | null, dayStartHour: number): { start: number | null; end: number | null } {
  if (!start || !end) return { start: null, end: null };
  const s = dayMinutes(start, dayStartHour);
  let e = dayMinutes(end, dayStartHour);
  if (e <= s) e += 1440;
  return { start: s, end: e };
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
export function blockTiming(day: ResolvedDay, now: Date, dayStartHour = 0): BlockTiming {
  const mins = minutesIntoDay(now, day.date);
  const list = enabledBlocks(day);
  let current: ResolvedBlock | null = null;
  let next: ResolvedBlock | null = null;
  for (let i = 0; i < list.length; i++) {
    const t = dayMinutes(list[i].time, dayStartHour);
    const nextT = i + 1 < list.length ? dayMinutes(list[i + 1].time, dayStartHour) : Infinity;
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

/** Short name for a shift, from the user's label ("Morning shift" → "Morning"). */
export function shiftShort(settings: Settings, type: ShiftType): string {
  if (type === 'off') return 'Off';
  const label = settings.shifts[type]?.label?.trim() || (type === 'morning' ? 'Shift 1' : 'Shift 2');
  return label.replace(/\s+shift$/i, '') || label;
}

/** Very short calendar label: the start time, e.g. "6a", "11a", "10p". */
export function shiftTiny(settings: Settings, type: ShiftType): string {
  const d = settings.shifts[type];
  if (type === 'off' || !d?.start) return 'off';
  const [h, m] = d.start.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'a' : 'p'}`;
}

/** "6:00 AM–2:00 PM" (or null for days off). */
export function shiftHours(settings: Settings, type: ShiftType): string | null {
  const d = settings.shifts[type];
  return d?.start && d.end ? `${formatTime(d.start)}–${formatTime(d.end)}` : null;
}

/** Shift types the user has turned on, work shifts first. */
export function activeShiftTypes(settings: Settings): ShiftType[] {
  return (['morning', 'evening', 'off'] as ShiftType[]).filter((t) => t === 'off' || settings.shifts[t]?.enabled !== false);
}
