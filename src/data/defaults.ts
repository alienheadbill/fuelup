import type { BlockId, BlockTemplate, Settings, ShiftDefinition, ShiftType, SlotKind } from '../types';
import { addDays, startOfWeek } from '../lib/dates';

export const SCHEMA_VERSION = 1;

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
      blocks: blocks(['05:30', '09:00', '11:30', '14:30', '17:30', '20:30']),
    },
    evening: {
      type: 'evening',
      label: 'Evening shift',
      start: '11:00',
      end: '19:00',
      blocks: blocks(['09:00', '11:00', '13:30', '16:00', '19:30', '21:30']),
    },
    off: {
      type: 'off',
      label: 'Day off',
      start: null,
      end: null,
      blocks: blocks(['09:00', '11:00', '13:00', '15:30', '18:00', '21:00']),
    },
  };
}

/**
 * Alternating-weekend cycle, Monday first.
 * Week A: off Monday (after the worked weekend), work Tue–Fri, weekend off.
 * Week B: work Mon–Thu, off Friday, work the weekend.
 */
export function defaultCycle(workShift: ShiftType = 'morning'): ShiftType[] {
  const w = workShift;
  return ['off', w, w, w, w, 'off', 'off', w, w, w, w, 'off', w, w];
}

/**
 * Build a pattern anchored so that the week containing `today` is week A or B.
 * `workingThisWeekend` = true puts today's week in week B.
 */
export function anchorFor(today: string, workingThisWeekend: boolean): string {
  const monday = startOfWeek(today);
  return workingThisWeekend ? addDays(monday, -7) : monday;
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
    },
    calorieTarget: null,
    proteinTarget: null,
    targetNote: '',
    targetHistory: [],
    shifts: defaultShifts(),
    pattern: { anchorDate: anchorFor(today, false), cycle: defaultCycle('morning') },
    dayStartHour: 3,
    theme: 'system',
    reminders: { enabled: false, leadMinutes: 0 },
    planner: { maxPrepMinutes: null, workBlocksUseWorkMeals: true, chainLeftovers: true, preferPantry: true },
    movement: { enabled: true, includeInCalendar: false, suggestStrength: false, wakeLeadMinutes: 15 },
  };
}
