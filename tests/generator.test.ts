import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../src/data/defaults';
import { RECIPES } from '../src/data/recipes';
import { SEED_FOODS } from '../src/data/foods';
import { alternatives, candidates, generatePlan, planId, type PlanContext } from '../src/lib/generator';
import { rangeDays } from '../src/lib/dates';
import { recipeConflicts } from '../src/lib/preferences';
import type { PlanEntry } from '../src/types';

function ctx(patch: Partial<PlanContext> = {}): PlanContext {
  return { settings: defaultSettings('2026-12-07'), overrides: {}, recipes: RECIPES, metaMap: {}, foods: SEED_FOODS, pantry: [], ...patch };
}
const week = rangeDays('2026-12-07', 7);

describe('generatePlan', () => {
  it('fills every enabled block for the week with a suitable recipe', () => {
    const plan = generatePlan(ctx(), { dates: week, existing: {}, seed: 1 });
    expect(plan.length).toBe(42);
    const byId = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
    for (const e of plan) {
      expect(e.recipeId).not.toBeNull();
      const r = byId[e.recipeId!];
      if (e.blockId === 'breakfast') expect(r.kinds).toContain('breakfast');
      if (e.blockId === 'lunch' || e.blockId === 'dinner') expect(r.kinds).toContain('meal');
    }
  });
  it('is deterministic for a seed and varies between seeds', () => {
    const a = generatePlan(ctx(), { dates: week, existing: {}, seed: 42 });
    const b = generatePlan(ctx(), { dates: week, existing: {}, seed: 42 });
    const c = generatePlan(ctx(), { dates: week, existing: {}, seed: 43 });
    expect(a).toEqual(b);
    expect(a.map((e) => e.recipeId)).not.toEqual(c.map((e) => e.recipeId));
  });
  it('avoids repeating a recipe on the same day', () => {
    const plan = generatePlan(ctx({ settings: { ...defaultSettings('2026-12-07'), planner: { maxPrepMinutes: null, workBlocksUseWorkMeals: true, chainLeftovers: false, preferPantry: false } } }), { dates: week, existing: {}, seed: 7 });
    for (const d of week) {
      const ids = plan.filter((e) => e.date === d).map((e) => e.recipeId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
  it('keeps locked entries when regenerating', () => {
    const locked: PlanEntry = { id: planId('2026-12-08', 'dinner'), date: '2026-12-08', blockId: 'dinner', recipeId: 'steak-fries', servings: 1.5, locked: true, source: 'manual' };
    const plan = generatePlan(ctx(), { dates: week, existing: { [locked.id]: locked }, seed: 99 });
    expect(plan.find((e) => e.id === locked.id)).toEqual(locked);
  });
  it('never plans recipes that conflict with dislikes or allergies', () => {
    const foods = [...SEED_FOODS, { id: 'a1', name: 'Peanuts', category: 'other' as const, preference: 'allergy' as const, keywords: ['peanut'], preparations: [], notes: '' }];
    const c = ctx({ foods });
    for (let seed = 0; seed < 5; seed++) {
      const plan = generatePlan(c, { dates: week, existing: {}, seed });
      for (const e of plan) {
        const r = RECIPES.find((x) => x.id === e.recipeId)!;
        expect(recipeConflicts(r, foods)).toEqual([]);
        expect(r.name.toLowerCase()).not.toContain('peanut');
      }
    }
  });
  it('uses portable / work meals during work-shift blocks', () => {
    const plan = generatePlan(ctx(), { dates: ['2026-12-08'], existing: {}, seed: 3 }); // Tue, morning shift 6–14
    const snack = plan.find((e) => e.blockId === 'am_snack')!; // 9:00 during work
    const lunch = plan.find((e) => e.blockId === 'lunch')!; // 11:30 during work
    for (const e of [snack, lunch]) {
      const r = RECIPES.find((x) => x.id === e.recipeId)!;
      expect(r.tags.some((t) => t === 'portable' || t === 'work-friendly'), r.id).toBe(true);
    }
  });
  it('respects max prep time when possible', () => {
    const s = defaultSettings('2026-12-07');
    s.planner.maxPrepMinutes = 10;
    const plan = generatePlan(ctx({ settings: s }), { dates: week, existing: {}, seed: 5 });
    for (const e of plan) {
      if (e.source === 'leftover') continue;
      expect(RECIPES.find((x) => x.id === e.recipeId)!.prepMinutes).toBeLessThanOrEqual(10);
    }
  });
  it('places saved leftovers into an upcoming block', () => {
    const plan = generatePlan(ctx(), {
      dates: week, existing: {}, seed: 1,
      leftovers: [{ id: 'lo1', recipeId: 'baked-mac-cheese', name: 'Baked macaroni and cheese', servings: 0.5, nutrition: { calories: 360, protein: 15, carbs: 30, fat: 20 }, savedAt: '2026-12-07T18:00:00Z', useBy: '2026-12-09', status: 'available' }],
    });
    const placed = plan.filter((e) => e.leftoverId === 'lo1');
    expect(placed.length).toBe(1);
    expect(placed[0].date <= '2026-12-09').toBe(true);
  });
  it('chains leftover-friendly dinners into the next lunch sometimes', () => {
    let chained = 0;
    for (let seed = 0; seed < 20; seed++) {
      const plan = generatePlan(ctx(), { dates: week, existing: {}, seed });
      chained += plan.filter((e) => e.source === 'leftover' && !e.leftoverId).length;
    }
    expect(chained).toBeGreaterThan(0);
  });
});

describe('alternatives and candidates', () => {
  it('returns drinks for the drink filter and excludes the current recipe', () => {
    const alts = alternatives(ctx(), { kinds: ['drink'], date: '2026-12-07', exclude: ['vanilla-milkshake'], seed: 1, limit: 5 });
    expect(alts.length).toBe(5);
    for (const r of alts) {
      expect(r.kinds).toContain('drink');
      expect(r.id).not.toBe('vanilla-milkshake');
    }
  });
  it('hidden recipes are never candidates', () => {
    const metaMap = { 'glass-chocolate-milk': { recipeId: 'glass-chocolate-milk', favorite: false, availableAtWork: false, hidden: true } };
    expect(candidates(ctx({ metaMap }), { kinds: ['drink'] }).some((r) => r.id === 'glass-chocolate-milk')).toBe(false);
  });
  it('relaxes filters rather than returning nothing', () => {
    expect(candidates(ctx(), { kinds: ['meal'], maxPrep: 1 }).length).toBeGreaterThan(0);
  });
});
