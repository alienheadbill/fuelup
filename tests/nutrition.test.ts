import { describe, expect, it } from 'vitest';
import { RECIPES } from '../src/data/recipes';
import { INGREDIENTS } from '../src/data/ingredients';
import { SEED_FOODS } from '../src/data/foods';
import { consumedNutrition, formatAmount, formatQty, portionFraction, recipeNutrition } from '../src/lib/nutrition';

describe('recipe library integrity', () => {
  it('has at least 60 recipes with unique ids', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(60);
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
  });
  it('every recipe is complete and references known ingredients and foods', () => {
    const foodIds = new Set(SEED_FOODS.map((f) => f.id));
    for (const r of RECIPES) {
      expect(r.ingredients.length, r.id).toBeGreaterThan(0);
      expect(r.steps.length, r.id).toBeGreaterThan(0);
      expect(r.substitutions.length, r.id).toBeGreaterThan(0);
      expect(r.storage, r.id).not.toBe('');
      expect(r.servingSize, r.id).not.toBe('');
      expect(r.prepMinutes, r.id).toBeGreaterThan(0);
      expect(r.kinds.length, r.id).toBeGreaterThan(0);
      for (const i of r.ingredients) expect(INGREDIENTS[i.ingredientId], `${r.id}:${i.ingredientId}`).toBeDefined();
      for (const f of r.foodIds) expect(foodIds.has(f), `${r.id}:${f}`).toBe(true);
    }
  });
  it('per-serving nutrition is plausible', () => {
    for (const r of RECIPES) {
      const n = recipeNutrition(r);
      expect(n.calories, r.id).toBeGreaterThan(80);
      expect(n.calories, r.id).toBeLessThan(1500);
      // energy from macros should roughly match calories (±25%)
      const fromMacros = n.protein * 4 + n.carbs * 4 + n.fat * 9;
      expect(Math.abs(fromMacros - n.calories) / n.calories, r.id).toBeLessThan(0.25);
    }
  });
  it('no built-in recipe contains a seeded dislike', () => {
    const banned = ['banana', 'ensure', 'boost', 'cream cheese', 'bagel'];
    for (const r of RECIPES) {
      for (const i of r.ingredients) {
        const name = INGREDIENTS[i.ingredientId].name.toLowerCase();
        for (const b of banned) expect(name.includes(b), `${r.id}:${name}`).toBe(false);
      }
      expect(r.foodIds.includes('pb-spread')).toBe(false);
    }
  });
});

describe('portion math', () => {
  it('scales by servings and fraction', () => {
    const per = { calories: 400, protein: 20, carbs: 40, fat: 15 };
    expect(consumedNutrition(per, 1, portionFraction('half'))).toEqual({ calories: 200, protein: 10, carbs: 20, fat: 8 });
    expect(consumedNutrition(per, 2, portionFraction('quarter')).calories).toBe(200);
    expect(consumedNutrition(per, 1, portionFraction('few_bites')).calories).toBe(40);
    expect(consumedNutrition(per, 1, portionFraction('custom', 0.6)).calories).toBe(240);
    expect(portionFraction('custom', 9)).toBe(3);
  });
});

describe('formatting', () => {
  it('formats quantities as friendly fractions', () => {
    expect(formatQty(1.5)).toBe('1½');
    expect(formatQty(0.333)).toBe('⅓');
    expect(formatQty(2)).toBe('2');
    expect(formatQty(2.4)).toBe('2.4');
  });
  it('formats amounts with plural units and counted items', () => {
    expect(formatAmount(2, '', 'egg')).toBe('2 eggs');
    expect(formatAmount(3, '', 'russet potato (medium)')).toBe('3 russet potatoes (medium)');
    expect(formatAmount(1.5, 'cup', 'whole milk')).toBe('1½ cups whole milk');
    expect(formatAmount(4, 'slice', 'bacon')).toBe('4 slices bacon');
    expect(formatAmount(2, 'tbsp', 'butter')).toBe('2 tbsp butter');
  });
});
