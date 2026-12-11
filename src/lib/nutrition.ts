import type { Ingredient, LogEntry, Nutrition, PortionKey, Recipe } from '../types';
import { INGREDIENTS } from '../data/ingredients';

export const ZERO: Nutrition = { calories: 0, protein: 0, carbs: 0, fat: 0 };

export function addN(a: Nutrition, b: Nutrition): Nutrition {
  return { calories: a.calories + b.calories, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat };
}

export function scaleN(n: Nutrition, k: number): Nutrition {
  return { calories: n.calories * k, protein: n.protein * k, carbs: n.carbs * k, fat: n.fat * k };
}

export function roundN(n: Nutrition): Nutrition {
  return { calories: Math.round(n.calories), protein: Math.round(n.protein), carbs: Math.round(n.carbs), fat: Math.round(n.fat) };
}

export function sumN(list: Nutrition[]): Nutrition {
  return list.reduce(addN, ZERO);
}

export function ingredientById(id: string): Ingredient | undefined {
  return INGREDIENTS[id];
}

/** Estimated nutrition for ONE serving of a recipe. Optional ingredients are not counted. */
export function recipeNutrition(recipe: Recipe): Nutrition {
  if (recipe.nutritionOverride) return recipe.nutritionOverride;
  const total = sumN(
    recipe.ingredients
      .filter((i) => !i.optional)
      .map((i) => {
        const ing = INGREDIENTS[i.ingredientId];
        return ing ? scaleN(ing.per, i.qty) : ZERO;
      }),
  );
  return scaleN(total, 1 / Math.max(recipe.yield, 0.0001));
}

export const PORTIONS: { key: PortionKey; label: string; fraction: number }[] = [
  { key: 'few_bites', label: 'A few bites', fraction: 0.1 },
  { key: 'quarter', label: '¼', fraction: 0.25 },
  { key: 'half', label: '½', fraction: 0.5 },
  { key: 'three_quarter', label: '¾', fraction: 0.75 },
  { key: 'full', label: 'All of it', fraction: 1 },
];

export function portionFraction(key: PortionKey, custom?: number): number {
  if (key === 'custom') return clamp(custom ?? 1, 0, 3);
  return PORTIONS.find((p) => p.key === key)?.fraction ?? 1;
}

export function portionLabel(entry: Pick<LogEntry, 'portion' | 'fraction'>): string {
  if (entry.portion === 'custom') return `${Math.round(entry.fraction * 100)}%`;
  const p = PORTIONS.find((x) => x.key === entry.portion);
  if (!p) return '';
  return p.key === 'few_bites' || p.key === 'full' ? p.label : `${p.label} portion`;
}

/** Nutrition actually eaten: per-serving × servings served × fraction eaten. */
export function consumedNutrition(perServing: Nutrition, servings: number, fraction: number): Nutrition {
  return roundN(scaleN(perServing, servings * fraction));
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

const FRACTIONS: [number, string][] = [
  [0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'],
];

/** Friendly quantity: 1.5 → "1½", 0.33 → "⅓", 2.4 → "2.4". */
export function formatQty(q: number): string {
  if (!isFinite(q) || q <= 0) return '0';
  const whole = Math.floor(q + 1e-9);
  const frac = q - whole;
  if (frac < 0.04) return String(whole);
  if (frac > 0.96) return String(whole + 1);
  for (const [v, s] of FRACTIONS) {
    if (Math.abs(frac - v) < 0.04) return whole ? `${whole}${s}` : s;
  }
  return String(Math.round(q * 10) / 10);
}

const NO_PLURAL = new Set(['tbsp', 'tsp', 'oz', 'lb']);
export function pluralize(word: string, n: number): string {
  if (n <= 1 + 1e-9 || NO_PLURAL.has(word)) return word;
  if (/(ch|sh|x|s)$/.test(word)) return word + 'es';
  if (/[^aeiou]y$/.test(word)) return word.slice(0, -1) + 'ies';
  if (/potato$|tomato$/.test(word)) return word + 'es';
  return word + 's';
}

/** "2 eggs", "1½ cups whole milk", "4 slices bacon". */
export function formatAmount(qty: number | null, unit: string, name: string): string {
  if (qty === null) return name;
  const q = formatQty(qty);
  if (!unit) {
    // Counted item: pluralise the first word group ("russet potato (medium)" → "russet potatoes (medium)")
    const m = name.match(/^([^(,]+?)(\s*[(,].*)?$/);
    const head = m ? m[1] : name;
    const tail = m?.[2] ?? '';
    return `${q} ${pluralize(head, qty)}${tail}`;
  }
  return `${q} ${pluralize(unit, qty)} ${name}`;
}

export function formatKcal(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}
