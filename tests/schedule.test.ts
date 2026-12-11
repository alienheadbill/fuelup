import { describe, expect, it } from 'vitest';
import { anchorFor, defaultSettings } from '../src/data/defaults';
import { blockTiming, mergeOverride, patternShift, resolveDay } from '../src/lib/schedule';
import { addDays } from '../src/lib/dates';

const s = defaultSettings('2026-12-09'); // Wed; anchor = Mon 2026-12-07 (week A)

describe('shift pattern', () => {
  it('week A: Monday off, Tue–Fri work, weekend off', () => {
    expect(patternShift(s, '2026-12-07')).toBe('off');
    expect(patternShift(s, '2026-12-08')).toBe('morning');
    expect(patternShift(s, '2026-12-11')).toBe('morning');
    expect(patternShift(s, '2026-12-12')).toBe('off');
    expect(patternShift(s, '2026-12-13')).toBe('off');
  });
  it('week B: Friday off, works the weekend, following Monday off', () => {
    expect(patternShift(s, '2026-12-14')).toBe('morning');
    expect(patternShift(s, '2026-12-18')).toBe('off');
    expect(patternShift(s, '2026-12-19')).toBe('morning');
    expect(patternShift(s, '2026-12-20')).toBe('morning');
    expect(patternShift(s, '2026-12-21')).toBe('off');
  });
  it('repeats every 14 days, including before the anchor', () => {
    for (let i = -30; i < 60; i++) {
      const d = addDays('2026-12-07', i);
      expect(patternShift(s, d)).toBe(patternShift(s, addDays(d, 14)));
    }
  });
  it('anchorFor puts this week in week B when working this weekend', () => {
    const s2 = { ...s, pattern: { ...s.pattern, anchorDate: anchorFor('2026-12-09', true) } };
    expect(patternShift(s2, '2026-12-11')).toBe('off'); // Friday off
    expect(patternShift(s2, '2026-12-12')).toBe('morning');
    expect(patternShift(s2, '2026-12-14')).toBe('off'); // following Monday off
  });
});

describe('resolveDay', () => {
  it('uses the morning template on a morning day', () => {
    const d = resolveDay(s, '2026-12-08');
    expect(d.shift).toBe('morning');
    expect(d.blocks.map((b) => b.time)).toEqual(['05:30', '09:00', '11:30', '14:30', '17:30', '20:30']);
    expect(d.blocks.find((b) => b.id === 'am_snack')?.duringWork).toBe(true);
    expect(d.blocks.find((b) => b.id === 'breakfast')?.duringWork).toBe(false);
  });
  it('applies shift and block overrides', () => {
    const d = resolveDay(s, '2026-12-08', { date: '2026-12-08', shift: 'evening', blocks: { dinner: { time: '20:00' }, evening_snack: { enabled: false } } });
    expect(d.shift).toBe('evening');
    expect(d.shiftOverridden).toBe(true);
    const dinner = d.blocks.find((b) => b.id === 'dinner')!;
    expect(dinner.time).toBe('20:00');
    expect(dinner.overridden).toBe(true);
    expect(d.blocks.find((b) => b.id === 'evening_snack')!.enabled).toBe(false);
  });
  it('sorts blocks by time when an override reorders them', () => {
    const d = resolveDay(s, '2026-12-12', { date: '2026-12-12', blocks: { am_snack: { time: '08:00' } } });
    expect(d.blocks[0].id).toBe('am_snack');
  });
});

describe('blockTiming', () => {
  const day = resolveDay(s, '2026-12-12'); // off: 9:00, 11:00, 13:00, 15:30, 18:00, 21:00
  it('finds current and next blocks', () => {
    const t = blockTiming(day, new Date(2026, 11, 12, 9, 30));
    expect(t.current?.id).toBe('breakfast');
    expect(t.next?.id).toBe('am_snack');
  });
  it('current ends at the next block', () => {
    const t = blockTiming(day, new Date(2026, 11, 12, 11, 5));
    expect(t.current?.id).toBe('am_snack');
  });
  it('handles after-midnight on the same food day', () => {
    const t = blockTiming(day, new Date(2026, 11, 13, 0, 30));
    expect(t.current).toBeNull();
    expect(t.next).toBeNull();
  });
});

describe('mergeOverride', () => {
  it('drops empty overrides', () => {
    expect(mergeOverride(undefined, '2026-12-08', { shift: undefined })).toBeNull();
    const o = mergeOverride(undefined, '2026-12-08', { blocks: { lunch: { time: '12:00' } } })!;
    expect(o.blocks?.lunch?.time).toBe('12:00');
    const cleared = mergeOverride(o, '2026-12-08', { blocks: { lunch: {} } });
    expect(cleared).toBeNull();
  });
});
