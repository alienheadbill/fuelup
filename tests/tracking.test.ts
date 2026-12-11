import { describe, expect, it } from 'vitest';
import { eatingOccasions, formatDuration, frequencySeries, goalProgress, lastAteAt, longestGapMinutes } from '../src/lib/stats';
import { defaultSettings } from '../src/data/defaults';
import { migrateSettings } from '../src/state/store';
import type { LogEntry } from '../src/types';

const log = (date: string, time: string, calories: number): LogEntry => ({
  id: date + time + calories, date, blockId: null, loggedAt: new Date(`${date}T${time}:00`).toISOString(), recipeId: null, name: 'x', servings: 1, portion: 'full', fraction: 1,
  nutrition: { calories, protein: 0, carbs: 0, fat: 0 }, note: '',
});

describe('eating frequency', () => {
  const day = [log('2026-12-11', '12:00', 400), log('2026-12-11', '12:20', 200), log('2026-12-11', '15:30', 300), log('2026-12-11', '20:00', 500)];
  it('groups items eaten close together into one occasion', () => {
    const occ = eatingOccasions(day);
    expect(occ.map((o) => o.calories)).toEqual([600, 300, 500]);
  });
  it('finds the last time eaten and the longest gap', () => {
    expect(lastAteAt(day)!.toISOString()).toBe(new Date('2026-12-11T20:00:00').toISOString());
    expect(longestGapMinutes(eatingOccasions(day))).toBe(270);
    expect(longestGapMinutes(eatingOccasions(day.slice(0, 1)))).toBeNull();
  });
  it('builds a daily series', () => {
    const s = frequencySeries(day, '2026-12-10', 2);
    expect(s[0]).toMatchObject({ date: '2026-12-10', times: 0, calories: 0 });
    expect(s[1]).toMatchObject({ times: 3, calories: 1400, longestGap: 270 });
  });
  it('formats durations', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(135)).toBe('2 hr 15 min');
    expect(formatDuration(180)).toBe('3 hr');
  });
  it('goal progress', () => {
    expect(goalProgress(105, 110, 125)).toBeCloseTo(0.25);
    expect(goalProgress(105, 104, 125)).toBe(0);
    expect(goalProgress(105, 110, null)).toBeNull();
  });
});

describe('tracking mode settings', () => {
  it('is the default, and older saves switch to it once', () => {
    expect(defaultSettings('2026-12-11').mode).toBe('track');
    const old = { ...defaultSettings('2026-12-11'), schemaVersion: 1, mode: undefined } as never;
    expect(migrateSettings(old, '2026-12-11').mode).toBe('track');
    const chose = { ...defaultSettings('2026-12-11'), mode: 'schedule' as const };
    expect(migrateSettings(chose, '2026-12-11').mode).toBe('schedule');
  });
});

import { timestampFor } from '../src/state/actions';
describe('time eaten', () => {
  it('places a clock time on the food day, with after-midnight times on the next date', () => {
    expect(timestampFor('2026-12-11', '13:05', 3)).toBe(new Date(2026, 11, 11, 13, 5).toISOString());
    expect(timestampFor('2026-12-11', '01:30', 3)).toBe(new Date(2026, 11, 12, 1, 30).toISOString());
    expect(timestampFor('2026-12-11', '01:30', 0)).toBe(new Date(2026, 11, 11, 1, 30).toISOString());
  });
});
