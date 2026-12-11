import { describe, expect, it } from 'vitest';
import { anchorFor, buildCycle, cycleWeekIndex, defaultCycle, defaultSettings, suggestBlockTimes, suggestDayStartHour, weekIndexForNextWorkedWeekend } from '../src/data/defaults';
import { blockTiming, patternShift, resolveDay, shiftShort, shiftTiny } from '../src/lib/schedule';
import { calendarDateFor, dayMinutes, foodDayKey } from '../src/lib/dates';
import { movementPlan } from '../src/lib/movement';
import { migrateSettings } from '../src/state/store';
import type { Settings } from '../src/types';

const W = 'morning', O = 'off';

describe('pattern presets', () => {
  it('reproduces the original alternating-weekend cycle', () => {
    expect(defaultCycle()).toEqual([O, W, W, W, W, O, O, W, W, W, W, O, W, W]);
  });
  it('same days every week', () => {
    expect(buildCycle('fixed')).toEqual([W, W, W, W, W, O, O]);
    expect(buildCycle('fixed', { workDays: [false, false, true, true, true, true, true] })).toEqual([O, O, W, W, W, W, W]);
  });
  it('every weekend, with and without bridge days off', () => {
    expect(buildCycle('weekends', { weeks: 1 })).toEqual([O, W, W, W, O, W, W]);
    expect(buildCycle('weekends', { weeks: 1, bridgeDaysOff: false })).toEqual([W, W, W, W, W, W, W]);
  });
  it('one weekend in four: only the last week works the weekend', () => {
    const c = buildCycle('weekends', { weeks: 4 });
    expect(c.length).toBe(28);
    expect(c.slice(0, 7)).toEqual([O, W, W, W, W, O, O]); // Monday off after the worked weekend
    expect(c.slice(7, 14)).toEqual([W, W, W, W, W, O, O]);
    expect(c.slice(14, 21)).toEqual([W, W, W, W, W, O, O]);
    expect(c.slice(21, 28)).toEqual([W, W, W, W, O, W, W]);
  });
  it('only one weekend day worked', () => {
    expect(buildCycle('weekends', { weeks: 2, weekendDays: 'sat' })).toEqual([W, W, W, W, W, O, O, W, W, W, W, O, W, O]);
    expect(buildCycle('weekends', { weeks: 2, weekendDays: 'sun' })).toEqual([O, W, W, W, W, O, O, W, W, W, W, W, O, W]);
    expect(buildCycle('weekends', { weeks: 1, weekendDays: 'sat', bridgeDaysOff: false })).toEqual([W, W, W, W, W, W, O]);
  });
  it('not working / varies: every day off', () => {
    expect(buildCycle('none')).toEqual(Array(7).fill(O));
    expect(buildCycle('varies')).toEqual(Array(7).fill(O));
  });
  it('anchors so the chosen upcoming weekend is the worked one', () => {
    const s = defaultSettings('2026-12-09'); // Wed
    for (const weeks of [2, 3, 4]) {
      for (let away = 0; away < weeks; away++) {
        const cycle = buildCycle('weekends', { weeks });
        const pattern = { anchorDate: anchorFor('2026-12-09', weekIndexForNextWorkedWeekend(weeks, away)), cycle, preset: 'weekends' as const };
        const st: Settings = { ...s, pattern };
        // Saturday `away` weeks from now is worked; the Saturdays before it are not.
        const sat = (k: number) => new Date(2026, 11, 12 + 7 * k).toLocaleDateString('sv');
        expect(patternShift(st, sat(away)), `weeks=${weeks} away=${away}`).toBe(W);
        for (let k = 0; k < away; k++) expect(patternShift(st, sat(k))).toBe(O);
      }
    }
  });
  it('cycleWeekIndex tracks the current week', () => {
    const p = { anchorDate: anchorFor('2026-12-09', 2), cycle: buildCycle('weekends', { weeks: 4 }) };
    expect(cycleWeekIndex(p, '2026-12-09')).toBe(2);
    expect(cycleWeekIndex(p, '2026-12-16')).toBe(3);
    expect(cycleWeekIndex(p, '2026-12-23')).toBe(0);
  });
});

describe('eating times from wake and bed', () => {
  it('spreads six blocks from 30 min after waking to an hour before bed', () => {
    expect(suggestBlockTimes('05:00', '21:30')).toEqual(['05:30', '08:30', '11:30', '14:30', '17:30', '20:30']);
    expect(suggestBlockTimes('07:00', '23:00')).toEqual(['07:30', '10:30', '13:15', '16:15', '19:00', '22:00']);
  });
  it('handles bedtimes after midnight (night shift)', () => {
    const t = suggestBlockTimes('14:00', '07:00');
    expect(t[0]).toBe('14:30');
    expect(t[5]).toBe('06:00');
    expect(t).toHaveLength(6);
  });
  it('keeps at least an hour between blocks for short days', () => {
    const t = suggestBlockTimes('09:00', '12:00');
    expect(t).toEqual(['09:30', '10:30', '11:30', '12:30', '13:30', '14:30']);
  });
});

function nightSettings(): Settings {
  const s = defaultSettings('2026-12-09');
  s.shifts.evening = { ...s.shifts.evening, label: 'Night shift', start: '22:00', end: '06:00', wake: '14:00', bed: '07:00', enabled: true };
  s.shifts.evening.blocks = s.shifts.evening.blocks.map((b, i) => ({ ...b, time: suggestBlockTimes('14:00', '07:00')[i] }));
  s.dayStartHour = suggestDayStartHour(s.shifts);
  return s;
}

describe('overnight shifts', () => {
  it('suggests a later day boundary when bedtime crosses midnight', () => {
    expect(suggestDayStartHour(defaultSettings('2026-12-09').shifts)).toBe(3);
    expect(nightSettings().dayStartHour).toBe(8);
  });
  it('orders blocks across midnight and marks the ones during work', () => {
    const s = nightSettings();
    const d = resolveDay(s, '2026-12-08', { date: '2026-12-08', shift: 'evening' });
    const times = d.blocks.map((b) => b.time);
    expect(times[0]).toBe('14:30');
    expect(times[5]).toBe('06:00');
    const sorted = [...times].sort((a, b) => dayMinutes(a, 8) - dayMinutes(b, 8));
    expect(times).toEqual(sorted);
    const during = d.blocks.filter((b) => b.duringWork).map((b) => b.time);
    expect(during.length).toBeGreaterThan(0);
    for (const t of during) expect(dayMinutes(t, 8)).toBeGreaterThanOrEqual(22 * 60);
  });
  it('a 2 AM snack belongs to the previous food day and to the next calendar date', () => {
    expect(foodDayKey(new Date(2026, 11, 9, 2, 0), 8)).toBe('2026-12-08');
    expect(calendarDateFor('2026-12-08', '02:00', 8)).toBe('2026-12-09');
    expect(calendarDateFor('2026-12-08', '14:30', 8)).toBe('2026-12-08');
  });
  it('block timing works after midnight', () => {
    const s = nightSettings();
    const d = resolveDay(s, '2026-12-08', { date: '2026-12-08', shift: 'evening' });
    const t = blockTiming(d, new Date(2026, 11, 9, 0, 30), 8);
    expect(t.next).not.toBeNull();
    expect(dayMinutes(t.next!.time, 8)).toBeGreaterThan(24 * 60 + 30);
  });
  it('movement plan stays in order for a night shift', () => {
    const s = nightSettings();
    const plan = movementPlan(s, resolveDay(s, '2026-12-08', { date: '2026-12-08', shift: 'evening' }));
    expect(plan.map((p) => p.slot)).toEqual(['wake', 'midshift', 'aftershift', 'winddown']);
    expect(plan.find((p) => p.slot === 'midshift')!.time).toBe('02:00');
    expect(plan.find((p) => p.slot === 'aftershift')!.time).toBe('06:15');
  });
});

describe('names and disabled shifts', () => {
  it('uses the user’s shift names', () => {
    const s = nightSettings();
    expect(shiftShort(s, 'evening')).toBe('Night');
    expect(shiftShort(s, 'morning')).toBe('Morning');
    expect(shiftTiny(s, 'evening')).toBe('10p');
    expect(shiftTiny(s, 'morning')).toBe('6a');
  });
  it('a disabled shift slot resolves to a day off', () => {
    const s = defaultSettings('2026-12-09');
    s.shifts.evening.enabled = false;
    expect(resolveDay(s, '2026-12-08', { date: '2026-12-08', shift: 'evening' }).shift).toBe('off');
  });
  it('older saved settings gain wake/bed/enabled without losing edits', () => {
    const old = defaultSettings('2026-12-09') as unknown as { shifts: Record<string, Record<string, unknown>> };
    for (const k of ['morning', 'evening', 'off']) { delete old.shifts[k].wake; delete old.shifts[k].bed; delete old.shifts[k].enabled; }
    old.shifts.morning.start = '07:00';
    const m = migrateSettings(old as unknown as Settings, '2026-12-09');
    expect(m.shifts.morning.start).toBe('07:00');
    expect(m.shifts.morning.wake).toBe('05:00');
    expect(m.shifts.evening.enabled).toBe(true);
  });
});
