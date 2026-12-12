import { describe, expect, it } from 'vitest';
import { FOOD_DB } from '../src/data/foodDb';
import { CHAINS, RESTAURANT_FOODS } from '../src/data/restaurants';
import { detectChain, parseMeal } from '../src/lib/foodParser';

const foods = [...FOOD_DB, ...RESTAURANT_FOODS];
const ids = (t: string) => parseMeal(t, foods).map((i) => i.food?.id ?? null);

describe('restaurant menus', () => {
  it('every item belongs to a known chain and macros roughly add up', () => {
    const chainIds = new Set(CHAINS.map((c) => c.id));
    expect(RESTAURANT_FOODS.length).toBeGreaterThan(120);
    expect(new Set(RESTAURANT_FOODS.map((f) => f.id)).size).toBe(RESTAURANT_FOODS.length);
    for (const f of RESTAURANT_FOODS) {
      expect(chainIds.has(f.restaurant!), f.id).toBe(true);
      if (f.per.calories < 50) continue;
      const fromMacros = f.per.protein * 4 + f.per.carbs * 4 + f.per.fat * 9;
      expect(Math.abs(fromMacros - f.per.calories) / f.per.calories, f.id).toBeLessThan(0.15);
    }
  });
  it('detects restaurant names in many spellings', () => {
    expect(detectChain("a big mac from mcdonalds").chain?.id).toBe('mcdonalds');
    expect(detectChain('mcdonalds big mac').rest).toBe('big mac');
    expect(detectChain('wendys frosty').chain?.id).toBe('wendys');
    expect(detectChain('chick fil a nuggets').chain?.id).toBe('chick-fil-a');
    expect(detectChain('regular fries').chain).toBeNull();
  });
  it('uses the chain for every following item', () => {
    expect(ids("McDonald's: Big Mac, large fries and a coke")).toEqual(['r:mcdonalds:big-mac', 'r:mcdonalds:mcd-fries', 'r:mcdonalds:mcd-coke']);
    const r = parseMeal("mcdonalds 10 piece nuggets and a large fries", foods);
    expect(r[1].nutrition.calories).toBe(480);
  });
  it('different chains in one sentence', () => {
    expect(ids('a whopper from burger king and a frosty from wendys')).toEqual(['r:burger-king:whopper', 'r:wendys:frosty']);
  });
  it('brand-specific items are found without naming the chain; generic words stay generic', () => {
    expect(ids('a big mac')).toEqual(['r:mcdonalds:big-mac']);
    expect(ids('a baconator')).toEqual(['r:wendys:baconator']);
    expect(ids('large fries')).toEqual(['fries']);
    expect(ids('a cheeseburger')).toEqual(['cheeseburger']);
  });
  it('size words like grande work for Starbucks', () => {
    const r = parseMeal('venti caramel frappuccino from starbucks', foods)[0];
    expect(r.food?.id).toBe('r:starbucks:sb-caramel-frap');
    expect(r.nutrition.calories).toBe(475);
  });
});
