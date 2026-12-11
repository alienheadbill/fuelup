import { describe, expect, it } from 'vitest';
import { makeBackup, parseBackup } from '../src/lib/backup';
import { defaultSettings } from '../src/data/defaults';
import { appetiteInsights, blockState, pearson, weightTrendPerWeek } from '../src/lib/stats';
import { buildIcs } from '../src/lib/ics';
import type { BackupData, JournalEntry, LogEntry } from '../src/types';
import { addDays } from '../src/lib/dates';
import { emptyJournal } from '../src/state/actions';

const empty = (): BackupData => ({ settings: [defaultSettings('2026-12-11')], foods: [], recipes: [], recipeMeta: [], plan: [], logs: [], leftovers: [], weights: [], journal: [], pantry: [], grocery: [], overrides: [], movement: [] });

describe('backup', () => {
  it('round-trips through JSON', () => {
    const data = empty();
    data.weights.push({ id: 'w1', date: '2026-12-11', weightLb: 105, note: '' });
    const res = parseBackup(JSON.stringify(makeBackup(data)));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.backup.data.weights[0].weightLb).toBe(105);
      expect(res.counts.weights).toBe(1);
    }
  });
  it('rejects invalid files with a helpful message', () => {
    expect(parseBackup('not json')).toMatchObject({ ok: false });
    expect(parseBackup('{"app":"other"}')).toMatchObject({ ok: false });
    expect(parseBackup(JSON.stringify({ app: 'fuelup', schemaVersion: 99, data: {} }))).toMatchObject({ ok: false });
    const bad = makeBackup(empty()) as unknown as { data: Record<string, unknown> };
    bad.data.weights = [{ nope: 1 }];
    expect(parseBackup(JSON.stringify(bad))).toMatchObject({ ok: false });
  });
  it('treats missing collections as empty', () => {
    const b = makeBackup(empty()) as unknown as { data: Record<string, unknown> };
    delete b.data.journal;
    const res = parseBackup(JSON.stringify(b));
    expect(res.ok && res.backup.data.journal).toEqual([]);
  });
});

const log = (date: string, calories: number, blockId: LogEntry['blockId'] = 'lunch', fraction = 1): LogEntry => ({ id: date + Math.random(), date, blockId, loggedAt: '', recipeId: null, name: 'x', servings: 1, portion: 'full', fraction, nutrition: { calories, protein: 0, carbs: 0, fat: 0 }, note: '' });

describe('stats', () => {
  it('block state never marks partial as failure', () => {
    expect(blockState([log('d', 100, 'lunch', 0.1)], 'lunch')).toBe('some');
    expect(blockState([log('d', 100, 'lunch', 0.5), log('d', 100, 'lunch', 0.25)], 'lunch')).toBe('eaten');
    expect(blockState([], 'lunch')).toBe('none');
  });
  it('weight trend per week', () => {
    const w = [0, 7, 14].map((d, i) => ({ id: String(i), date: addDays('2026-11-01', d), weightLb: 105 + i * 0.5, note: '' }));
    expect(weightTrendPerWeek(w)).toBeCloseTo(0.5, 5);
    expect(weightTrendPerWeek(w.slice(0, 1))).toBeNull();
  });
  it('pearson', () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1);
    expect(pearson([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1);
    expect(pearson([1, 1, 1], [1, 2, 3])).toBeNull();
  });
  it('needs at least 7 paired days before describing patterns', () => {
    const journal: JournalEntry[] = [];
    const logs: LogEntry[] = [];
    for (let i = 0; i < 6; i++) {
      const d = addDays('2026-12-01', i);
      journal.push({ ...emptyJournal(d), hunger: i % 5 + 1 });
      logs.push(log(d, 1000 + i * 100));
    }
    expect(appetiteInsights(journal, logs).insights).toEqual([]);
  });
  it('describes numeric and yes/no associations', () => {
    const journal: JournalEntry[] = [];
    const logs: LogEntry[] = [];
    for (let i = 0; i < 12; i++) {
      const d = addDays('2026-12-01', i);
      const sleep = 5 + (i % 4);
      const cannabis = i % 2 === 0;
      journal.push({ ...emptyJournal(d), sleepHours: sleep, cannabis });
      logs.push(log(d, 1000 + sleep * 150 + (cannabis ? 300 : 0)));
    }
    const { insights, days } = appetiteInsights(journal, logs);
    expect(days).toBe(12);
    const sleep = insights.find((x) => x.field === 'sleepHours');
    expect(sleep && sleep.kind === 'numeric' && sleep.r).toBeGreaterThan(0.3);
    const can = insights.find((x) => x.field === 'cannabis');
    expect(can && can.kind === 'boolean' && can.diff).toBeGreaterThan(100);
    expect(can!.text).toContain('more');
  });
});

describe('ics', () => {
  it('produces a valid calendar with alarms', () => {
    const ics = buildIcs([{ uid: 'a@fuelup', date: '2026-12-11', time: '11:30', durationMin: 30, title: 'Lunch, chicken; fries', alarmMinutesBefore: 10 }], new Date('2026-12-11T00:00:00Z'));
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART:20261211T113000');
    expect(ics).toContain('DTEND:20261211T120000');
    expect(ics).toContain('SUMMARY:Lunch\\, chicken\; fries');
    expect(ics).toContain('TRIGGER:-PT10M');
    expect(ics.split('\r\n').every((l) => l.length <= 75)).toBe(true);
  });
});
