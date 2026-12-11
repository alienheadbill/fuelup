import { describe, expect, it } from 'vitest';
import { FOOD_DB } from '../src/data/foodDb';
import { amountLabel, parseAmount, parseMeal, splitItems } from '../src/lib/foodParser';

const parse = (t: string) => parseMeal(t, FOOD_DB);
const one = (t: string) => {
  const r = parse(t);
  expect(r, t).toHaveLength(1);
  return r[0];
};

describe('food database', () => {
  it('has unique ids, sane nutrition and macros that roughly add up', () => {
    expect(FOOD_DB.length).toBeGreaterThan(180);
    expect(new Set(FOOD_DB.map((f) => f.id)).size).toBe(FOOD_DB.length);
    for (const f of FOOD_DB) {
      expect(f.aliases.length, f.id).toBeGreaterThan(0);
      expect(f.units[f.unit], f.id).toBe(1);
      expect(f.per.calories, f.id).toBeGreaterThanOrEqual(0);
      if (f.alcohol || f.per.calories < 20) continue;
      const fromMacros = f.per.protein * 4 + f.per.carbs * 4 + f.per.fat * 9;
      expect(Math.abs(fromMacros - f.per.calories) / f.per.calories, f.id).toBeLessThan(0.25);
    }
  });
});

describe('splitting', () => {
  it('splits on commas, and, with, plus', () => {
    expect(splitItems('2 eggs, hash browns with ketchup and a coke', FOOD_DB)).toEqual(['2 eggs', 'hash browns', 'ketchup', 'a coke']);
    // "toast with butter" is itself a known food, so it stays together
    expect(splitItems('toast with butter and a coke', FOOD_DB)).toEqual(['toast with butter', 'a coke']);
  });
  it('keeps known names that contain "and"/"with"', () => {
    expect(splitItems('mac and cheese and a pb&j', FOOD_DB)).toEqual(['mac and cheese', 'a pb&j']);
    expect(splitItems('coffee with cream and sugar', FOOD_DB)).toEqual(['coffee with cream and sugar']);
    expect(splitItems('I had fish and chips for dinner', FOOD_DB)).toEqual(['fish and chips']);
  });
});

describe('amounts', () => {
  it('reads numbers, fractions and words', () => {
    expect(parseAmount('2 slices of pizza')).toMatchObject({ qty: 2, unit: 'slice', rest: 'pizza' });
    expect(parseAmount('half a sandwich')).toMatchObject({ qty: 0.5, rest: 'sandwich' });
    expect(parseAmount('1 1/2 cups rice')).toMatchObject({ qty: 1.5, unit: 'cup', rest: 'rice' });
    expect(parseAmount('a couple of cookies')).toMatchObject({ qty: 2, rest: 'cookies' });
    expect(parseAmount('a few bites of lasagna')).toMatchObject({ qty: 0.2, rest: 'lasagna' });
    expect(parseAmount('a large fries')).toMatchObject({ qty: 1, size: 'large', rest: 'fries' });
    expect(parseAmount('8oz steak')).toMatchObject({ qty: 8, unit: 'oz', rest: 'steak' });
    expect(parseAmount('a bowl of chili')).toMatchObject({ qty: 1, unit: 'bowl', rest: 'chili' });
  });
});

describe('parseMeal', () => {
  it('estimates a typical meal', () => {
    const r = parse('2 slices of pepperoni pizza and a large coke');
    expect(r.map((i) => i.food?.id)).toEqual(['pepperoni-pizza', 'soda']);
    expect(r[0].nutrition.calories).toBe(620);
    expect(r[1].sizeKey).toBe('large');
    expect(r[1].nutrition.calories).toBe(375);
  });
  it('prefers the more specific match', () => {
    expect(one('pepperoni pizza').food?.id).toBe('pepperoni-pizza');
    expect(one('protein shake').food?.id).toBe('protein-shake');
    expect(one('chocolate milkshake').food?.id).toBe('milkshake');
    expect(one('chicken sandwich').food?.id).toBe('chicken-sandwich');
    expect(one('diet coke').food?.id).toBe('diet-soda');
    expect(one('granola bar').food?.id).toBe('granola-bar');
  });
  it('counts pieces using the food’s own unit', () => {
    const r = one('10 nuggets');
    expect(r.food?.id).toBe('nuggets');
    expect(r.nutrition.calories).toBe(470);
    expect(amountLabel(one('3 eggs'))).toBe('3 eggs');
    expect(one('6 wings').nutrition.calories).toBe(540);
  });
  it('converts weights and named units', () => {
    expect(one('8 oz steak').nutrition.calories).toBeCloseTo(560, -1); // 6 oz default → 8 oz
    expect(one('a footlong sub').nutrition.calories).toBe(900);
    expect(one('a whole pizza').food?.id).toBe('pizza');
    expect(one('2 cups of rice').nutrition.calories).toBe(410);
  });
  it('uses a whole known phrase that includes a unit word', () => {
    expect(one('a bowl of cereal').food?.id).toBe('cereal-milk');
    expect(one('a bowl of chili').food?.id).toBe('chili');
  });
  it('handles filler words and plurals', () => {
    const r = parse('i had 2 pancakes with syrup for breakfast');
    expect(r.map((i) => i.food?.id)).toEqual(['pancake', 'syrup']);
    expect(r[0].nutrition.calories).toBe(300);
  });
  it('flags unknown foods instead of guessing', () => {
    expect(one('zorblax casserole').food).toBeNull();
    expect(one('staff meal special').food).toBeNull(); // one shared word is not enough
  });
  it('marks weak matches as a best guess', () => {
    const r = one('turkey club');
    expect(r.food).not.toBeNull();
    expect(r.lowConfidence).toBe(true);
    expect(one('pepperoni pizza').lowConfidence).toBeUndefined();
  });
  it('notes assumptions when a unit does not fit the food', () => {
    const r = one('a plate of fried chicken');
    expect(r.food?.id).toBe('fried-chicken');
    expect(r.note).toMatch(/Counted as/);
  });
});
