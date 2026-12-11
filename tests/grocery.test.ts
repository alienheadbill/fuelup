import { describe, expect, it } from 'vitest';
import { RECIPE_MAP } from '../src/data/recipes';
import { buildGroceryList, groceryText, recipeBatches, roundUpQty } from '../src/lib/grocery';
import type { PlanEntry } from '../src/types';

const e = (id: string, recipeId: string, servings = 1, extra: Partial<PlanEntry> = {}): PlanEntry => ({ id, date: '2026-12-07', blockId: 'dinner', recipeId, servings, locked: false, source: 'generated', ...extra });

describe('grocery', () => {
  it('cooks batch recipes whole and scales single-serving ones', () => {
    const b = recipeBatches([e('a', 'baked-mac-cheese'), e('b', 'baked-mac-cheese', 1, { source: 'leftover' }), e('c', 'cheese-crackers', 2)], RECIPE_MAP);
    expect(b.get('baked-mac-cheese')).toBe(1);
    expect(b.get('cheese-crackers')).toBe(2);
    expect(recipeBatches([e('a', 'baked-mac-cheese', 7)], RECIPE_MAP).get('baked-mac-cheese')).toBe(2);
  });
  it('consolidates shared ingredients across recipes', () => {
    const list = buildGroceryList([e('a', 'cheesy-scrambled-eggs-toast'), e('b', 'bacon-eggs-toast')], RECIPE_MAP, [], []);
    const eggs = list.find((g) => g.ingredientId === 'egg')!;
    expect(eggs.qty).toBe(5);
    const bread = list.find((g) => g.ingredientId === 'white-bread')!;
    expect(bread.qty).toBe(4);
  });
  it('skips saved leftovers and optional ingredients', () => {
    const list = buildGroceryList([e('a', 'baked-mac-cheese', 1, { leftoverId: 'lo1' })], RECIPE_MAP, [], []);
    expect(list).toEqual([]);
    const tacos = buildGroceryList([e('a', 'beef-tacos')], RECIPE_MAP, [], []);
    expect(tacos.some((g) => g.ingredientId === 'sour-cream')).toBe(false);
  });
  it('subtracts pantry amounts and excludes items marked as on hand', () => {
    const list = buildGroceryList([e('a', 'cheesy-scrambled-eggs-toast')], RECIPE_MAP, [
      { id: 'p1', ingredientId: 'egg', name: 'egg', qty: 2, unit: '' },
      { id: 'p2', ingredientId: 'butter', name: 'butter', qty: null, unit: 'tbsp' },
    ], []);
    expect(list.find((g) => g.ingredientId === 'egg')!.qty).toBe(1);
    expect(list.some((g) => g.ingredientId === 'butter')).toBe(false);
  });
  it('preserves manual items and checked state on rebuild', () => {
    const first = buildGroceryList([e('a', 'cheese-crackers')], RECIPE_MAP, [], []);
    const checked = first.map((g) => ({ ...g, checked: g.ingredientId === 'crackers' }));
    const manual = { id: 'm1', ingredientId: null, name: 'Paper towels', qty: null, unit: '', aisle: 'other' as const, checked: false, manual: true };
    const second = buildGroceryList([e('a', 'cheese-crackers')], RECIPE_MAP, [], [...checked, manual]);
    expect(second.find((g) => g.ingredientId === 'crackers')!.checked).toBe(true);
    expect(second.find((g) => g.id === 'm1')).toEqual(manual);
    expect(groceryText(second)).toContain('Paper towels');
  });
  it('rounds quantities up sensibly', () => {
    expect(roundUpQty(2.2, '')).toBe(3);
    expect(roundUpQty(0.3, 'cup')).toBe(0.5);
    expect(roundUpQty(1.2, 'tbsp')).toBe(1.5);
  });
});
