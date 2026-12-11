import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../src/data/defaults';
import { EXERCISES, ROUTINES, ROUTINE_MAP, routineMinutes } from '../src/data/routines';
import { movementPlan, sessionForSlot, stiffnessComparison } from '../src/lib/movement';
import { resolveDay } from '../src/lib/schedule';
import { addDays } from '../src/lib/dates';
import { emptyJournal } from '../src/state/actions';
import type { MovementSession } from '../src/types';

const s = defaultSettings('2026-12-09'); // anchor Mon 2026-12-07: Tue = morning shift, Sat = off

describe('routine content', () => {
  it('every step references a known exercise and every routine is short', () => {
    for (const r of ROUTINES) {
      expect(r.steps.length, r.id).toBeGreaterThan(0);
      for (const st of r.steps) {
        expect(EXERCISES[st.exerciseId], `${r.id}:${st.exerciseId}`).toBeDefined();
        expect(st.seconds ?? st.reps, `${r.id}:${st.exerciseId}`).toBeTruthy();
      }
      expect(routineMinutes(r), r.id).toBeLessThanOrEqual(10);
    }
    for (const e of Object.values(EXERCISES)) {
      expect(e.how.length).toBeGreaterThan(0);
      expect(e.easier).not.toBe('');
    }
  });
  it('never mentions calorie burning', () => {
    const text = JSON.stringify({ ROUTINES, EXERCISES }).toLowerCase();
    expect(text).not.toMatch(/calor|burn|fat loss|weight loss/);
  });
  it('strength routine is optional and carries a care-team caution', () => {
    expect(ROUTINE_MAP['gentle-strength'].optional).toBe(true);
    expect(ROUTINE_MAP['gentle-strength'].caution).toMatch(/care team/);
  });
});

describe('movementPlan', () => {
  it('morning shift: wake before breakfast, mid-shift, after work, wind-down', () => {
    const plan = movementPlan(s, resolveDay(s, '2026-12-08'));
    expect(plan.map((p) => [p.slot, p.time])).toEqual([
      ['wake', '05:15'],
      ['midshift', '10:00'],
      ['aftershift', '14:15'],
      ['winddown', '21:15'],
    ]);
  });
  it('evening shift uses its own hours', () => {
    const plan = movementPlan(s, resolveDay(s, '2026-12-08', { date: '2026-12-08', shift: 'evening' }));
    expect(plan.map((p) => [p.slot, p.time])).toEqual([
      ['wake', '08:45'],
      ['midshift', '15:00'],
      ['aftershift', '19:15'],
      ['winddown', '22:15'],
    ]);
  });
  it('day off: afternoon wake-up instead of shift routines; strength only when enabled', () => {
    const plan = movementPlan(s, resolveDay(s, '2026-12-12'));
    expect(plan.map((p) => p.slot)).toEqual(['wake', 'afternoon', 'winddown']);
    expect(plan.find((p) => p.slot === 'afternoon')!.time).toBe('14:30');
    expect(plan.find((p) => p.slot === 'afternoon')!.alternatives).not.toContain('gentle-strength');
    const s2 = { ...s, movement: { ...s.movement, suggestStrength: true } };
    expect(movementPlan(s2, resolveDay(s2, '2026-12-12')).find((p) => p.slot === 'afternoon')!.alternatives).toContain('gentle-strength');
  });
  it('follows day-specific block changes and can be turned off', () => {
    const plan = movementPlan(s, resolveDay(s, '2026-12-12', { date: '2026-12-12', blocks: { breakfast: { time: '10:30' } } }));
    expect(plan[0].time).toBe('10:15');
    expect(movementPlan({ ...s, movement: { ...s.movement, enabled: false } }, resolveDay(s, '2026-12-12'))).toEqual([]);
  });
});

describe('sessions and stiffness', () => {
  const sess = (date: string, slot: MovementSession['slot'] = 'wake', done = 5): MovementSession => ({ id: date + slot + done, date, routineId: 'wake-unstiffen', slot, completedAt: '', stepsDone: done, stepsTotal: 11 });
  it('finds the most complete session for a slot', () => {
    const list = [sess('2026-12-08', 'wake', 3), sess('2026-12-08', 'wake', 11)];
    expect(sessionForSlot(list, '2026-12-08', 'wake')!.stepsDone).toBe(11);
    expect(sessionForSlot(list, '2026-12-08', 'winddown')).toBeUndefined();
  });
  it('compares next-morning stiffness only with enough data', () => {
    const journal = [];
    const sessions: MovementSession[] = [];
    for (let i = 0; i < 8; i++) {
      const d = addDays('2026-12-01', i);
      const movedYesterday = i % 2 === 1;
      if (i % 2 === 0) sessions.push(sess(d, 'winddown'));
      journal.push({ ...emptyJournal(d), stiffness: movedYesterday ? 2 : 4 });
    }
    expect(stiffnessComparison(journal.slice(0, 3), sessions)).toBeNull();
    const c = stiffnessComparison(journal, sessions)!;
    expect(c.withAvg).toBe(2);
    expect(c.withoutAvg).toBe(4);
    expect(c.nWith).toBe(4);
  });
});
