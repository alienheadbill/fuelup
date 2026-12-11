import type { FoodItem, Recipe } from '../types';
import { INGREDIENTS } from '../data/ingredients';

export interface Conflict {
  food: FoodItem;
  /** allergy/restriction are hard exclusions; disliked is a taste preference. */
  level: 'allergy' | 'restriction' | 'disliked';
}

function recipeText(recipe: Recipe): string {
  const ingNames = recipe.ingredients.map((i) => `${INGREDIENTS[i.ingredientId]?.name ?? i.ingredientId} ${i.note ?? ''}`);
  return [recipe.name, ...ingNames].join(' | ').toLowerCase();
}

/** Foods in the user's list that this recipe conflicts with. */
export function recipeConflicts(recipe: Recipe, foods: FoodItem[]): Conflict[] {
  const text = recipeText(recipe);
  const out: Conflict[] = [];
  for (const food of foods) {
    if (food.preference !== 'disliked' && food.preference !== 'allergy' && food.preference !== 'restriction') continue;
    const byId = recipe.foodIds.includes(food.id);
    const byKeyword = food.keywords.some((k) => k.trim() && text.includes(k.trim().toLowerCase()));
    if (byId || byKeyword) out.push({ food, level: food.preference });
  }
  return out;
}

export function isExcluded(recipe: Recipe, foods: FoodItem[]): boolean {
  return recipeConflicts(recipe, foods).length > 0;
}

/** Positive score from preferred/tolerated foods featured in the recipe. */
export function preferenceScore(recipe: Recipe, foods: FoodItem[]): number {
  const byId = new Map(foods.map((f) => [f.id, f]));
  let score = 0;
  for (const id of recipe.foodIds) {
    const f = byId.get(id);
    if (!f) continue;
    if (f.preference === 'preferred') score += 2;
    else if (f.preference === 'tolerated') score += 0.5;
  }
  return Math.min(score, 7);
}

/** Default keywords for a newly added food: its name, lowercased and singularised a little. */
export function defaultKeywords(name: string): string[] {
  const n = name.trim().toLowerCase();
  if (!n) return [];
  let singular = n;
  if (n.endsWith('ies')) singular = n.slice(0, -3) + 'y';
  else if (/(ch|sh|x|z|o|ss)es$/.test(n)) singular = n.slice(0, -2);
  else if (n.endsWith('s') && !n.endsWith('ss')) singular = n.slice(0, -1);
  return [singular];
}
