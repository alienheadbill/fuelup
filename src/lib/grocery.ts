import type { GroceryItem, PantryItem, PlanEntry, Recipe } from '../types';
import { AISLE_LABELS, AISLE_ORDER, INGREDIENTS } from '../data/ingredients';
import { formatAmount } from './nutrition';

/** Round a shopping quantity up to something sensible for its unit. */
export function roundUpQty(qty: number, unit: string): number {
  const up = (step: number) => Math.ceil(qty / step - 1e-9) * step;
  switch (unit) {
    case '':
    case 'slice':
    case 'clove':
    case 'scoop':
      return up(1);
    case 'oz':
      return up(1);
    case 'tbsp':
      return up(0.5);
    case 'tsp':
      return up(0.25);
    case 'cup':
    case 'lb':
      return up(0.25);
    default:
      return up(0.25);
  }
}

/**
 * How many times each recipe must be made. Batch recipes (yield > 1) are cooked whole:
 * two servings of a 6-serving casserole is still one batch. Saved leftovers need no shopping.
 */
export function recipeBatches(entries: PlanEntry[], recipeMap: Record<string, Recipe>): Map<string, number> {
  const servings = new Map<string, number>();
  for (const e of entries) {
    if (!e.recipeId || e.leftoverId || !recipeMap[e.recipeId]) continue;
    servings.set(e.recipeId, (servings.get(e.recipeId) ?? 0) + e.servings);
  }
  const batches = new Map<string, number>();
  for (const [id, s] of servings) {
    const r = recipeMap[id];
    batches.set(id, r.yield <= 1 ? s : Math.max(1, Math.ceil(s / r.yield - 1e-9)));
  }
  return batches;
}

export function buildGroceryList(entries: PlanEntry[], recipeMap: Record<string, Recipe>, pantry: PantryItem[], previous: GroceryItem[]): GroceryItem[] {
  const need = new Map<string, number>();
  for (const [recipeId, batches] of recipeBatches(entries, recipeMap)) {
    const r = recipeMap[recipeId];
    // For yield-1 recipes "batches" is the servings count; otherwise whole batches.
    for (const ing of r.ingredients) {
      if (ing.optional || !INGREDIENTS[ing.ingredientId]) continue;
      need.set(ing.ingredientId, (need.get(ing.ingredientId) ?? 0) + ing.qty * batches);
    }
  }
  const prevByIng = new Map(previous.filter((g) => g.ingredientId && !g.manual).map((g) => [g.ingredientId!, g]));
  const out: GroceryItem[] = [];
  for (const [ingredientId, qty] of need) {
    const ing = INGREDIENTS[ingredientId];
    const have = pantry.find((p) => p.ingredientId === ingredientId);
    let remaining = qty;
    if (have) {
      if (have.qty === null) continue;
      if (have.unit === ing.unit) remaining = qty - have.qty;
    }
    if (remaining <= 1e-6) continue;
    const prev = prevByIng.get(ingredientId);
    out.push({
      id: `g-${ingredientId}`,
      ingredientId,
      name: ing.name,
      qty: roundUpQty(remaining, ing.unit),
      unit: ing.unit,
      aisle: ing.aisle,
      checked: prev?.checked ?? false,
      manual: false,
    });
  }
  const manual = previous.filter((g) => g.manual);
  return [...sortGrocery(out), ...manual];
}

export function sortGrocery(items: GroceryItem[]): GroceryItem[] {
  return [...items].sort((a, b) => AISLE_ORDER.indexOf(a.aisle) - AISLE_ORDER.indexOf(b.aisle) || a.name.localeCompare(b.name));
}

export function groceryLine(g: GroceryItem): string {
  return formatAmount(g.qty, g.unit, g.name);
}

export function groceryText(items: GroceryItem[], opts: { includeChecked?: boolean } = {}): string {
  const lines: string[] = [];
  for (const aisle of AISLE_ORDER) {
    const group = items.filter((g) => g.aisle === aisle && (opts.includeChecked || !g.checked));
    if (!group.length) continue;
    lines.push(AISLE_LABELS[aisle].toUpperCase());
    for (const g of group) lines.push(`${g.checked ? '[x]' : '[ ]'} ${groceryLine(g)}`);
    lines.push('');
  }
  return lines.join('\n').trim();
}
