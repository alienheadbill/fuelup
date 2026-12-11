import type { DateKey, JournalEntry, MovementSession, MovementSlot, Settings } from '../types';
import { addDays, dayMinutes, minutesToTime } from './dates';
import { enabledBlocks, workWindow, type ResolvedDay } from './schedule';
import { average } from './stats';

export interface MovementPlanItem {
  slot: MovementSlot;
  time: string; // HH:MM
  routineId: string;
  /** Other routines that suit this slot (e.g. the one-minute version). */
  alternatives: string[];
}

const round15 = (m: number) => Math.round(m / 15) * 15;

/**
 * Suggested movement times for a day, anchored to that day's shift and eating blocks
 * (so day-specific schedule changes move them too).
 */
export function movementPlan(settings: Settings, day: ResolvedDay): MovementPlanItem[] {
  if (!settings.movement.enabled) return [];
  const ds = settings.dayStartHour;
  // Work in minutes within the food day so overnight schedules stay in order.
  const dm = (t: string) => dayMinutes(t, ds);
  const lo = ds * 60;
  const hi = lo + 1440 - 15;
  const clampDay = (m: number) => Math.min(Math.max(m, lo), hi);
  const blocks = enabledBlocks(day);
  const items: MovementPlanItem[] = [];
  const first = blocks[0] ? dm(blocks[0].time) : 9 * 60;
  const last = blocks.length ? dm(blocks[blocks.length - 1].time) : 21 * 60;

  items.push({ slot: 'wake', time: minutesToTime(clampDay(first - settings.movement.wakeLeadMinutes)), routineId: 'wake-unstiffen', alternatives: ['one-minute'] });

  if (day.shift !== 'off' && day.workStart && day.workEnd) {
    const { start: s, end: e } = workWindow(day.workStart, day.workEnd, ds) as { start: number; end: number };
    items.push({ slot: 'midshift', time: minutesToTime(round15((s + e) / 2)), routineId: 'kitchen-reset', alternatives: ['one-minute'] });
    items.push({ slot: 'aftershift', time: minutesToTime(clampDay(e + 15)), routineId: 'after-shift', alternatives: [] });
  } else {
    const pm = blocks.find((b) => b.id === 'pm_snack');
    const t = pm ? dm(pm.time) - 60 : 14 * 60 + 30;
    items.push({
      slot: 'afternoon',
      time: minutesToTime(clampDay(round15(t))),
      routineId: 'afternoon-wake',
      alternatives: settings.movement.suggestStrength ? ['gentle-strength', 'one-minute'] : ['one-minute'],
    });
  }

  items.push({ slot: 'winddown', time: minutesToTime(clampDay(last + 45)), routineId: 'wind-down', alternatives: [] });
  return items.sort((a, b) => dm(a.time) - dm(b.time));
}

export function sessionForSlot(sessions: MovementSession[], date: DateKey, slot: MovementSlot): MovementSession | undefined {
  return sessions.filter((s) => s.date === date && s.slot === slot).sort((a, b) => b.stepsDone / b.stepsTotal - a.stepsDone / a.stepsTotal)[0];
}

/**
 * Compare stiffness rated on waking, for mornings after a day with at least one routine
 * versus mornings after a day without. Descriptive only; needs at least 3 mornings in each group.
 */
export function stiffnessComparison(journal: JournalEntry[], sessions: MovementSession[]): { withAvg: number; withoutAvg: number; nWith: number; nWithout: number } | null {
  const rated = journal.filter((j) => typeof j.stiffness === 'number');
  const movedDays = new Set(sessions.filter((s) => s.stepsDone > 0).map((s) => s.date));
  const after = (j: JournalEntry) => movedDays.has(addDays(j.date, -1));
  const yes = rated.filter(after).map((j) => j.stiffness as number);
  const no = rated.filter((j) => !after(j)).map((j) => j.stiffness as number);
  if (yes.length < 3 || no.length < 3) return null;
  return { withAvg: average(yes)!, withoutAvg: average(no)!, nWith: yes.length, nWithout: no.length };
}
