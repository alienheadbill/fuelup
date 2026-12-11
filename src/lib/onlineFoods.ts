import type { FoodEntry } from '../data/foodDb';
import type { LogEntry } from '../types';

// Optional online lookup of packaged / branded foods via Open Food Facts (free, no account).
// Only the words the user typed are sent, and only when they tap "Search online".

const ENDPOINT = 'https://search.openfoodfacts.org/search';

interface OffHit {
  code?: string;
  product_name?: string;
  brands?: string | string[];
  serving_quantity?: number | string;
  serving_size?: string;
  nutriments?: Record<string, number | string | undefined>;
}

const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN);

/** Convert one search hit into a FoodEntry (per serving when known, else per 100 g). */
export function offHitToFood(h: OffHit): FoodEntry | null {
  const n = h.nutriments ?? {};
  const kcal100 = num(n['energy-kcal_100g']);
  if (!h.product_name || !Number.isFinite(kcal100)) return null;
  const serving = num(h.serving_quantity);
  const grams = Number.isFinite(serving) && serving > 0 ? serving : 100;
  const k = grams / 100;
  const v = (key: string) => {
    const x = num(n[key]);
    return Number.isFinite(x) ? Math.round(x * k * 10) / 10 : 0;
  };
  const brand = Array.isArray(h.brands) ? h.brands[0] : h.brands?.split(',')[0];
  const cleanBrand = brand?.replace(/^xx:/, '').trim();
  const name = `${h.product_name.trim()}${cleanBrand ? ` (${cleanBrand})` : ''}`;
  return {
    id: `off:${h.code ?? name}`,
    name,
    aliases: [h.product_name.toLowerCase()],
    unit: 'serving',
    label: Number.isFinite(serving) && serving > 0 ? `1 serving${h.serving_size ? ` (${h.serving_size})` : ` (${grams} g)`}` : '100 g',
    grams,
    per: { calories: Math.round(kcal100 * k), protein: v('proteins_100g'), carbs: v('carbohydrates_100g'), fat: v('fat_100g') },
    units: { serving: 1 },
    source: 'online',
  };
}

export async function searchOnlineFoods(query: string, signal?: AbortSignal): Promise<FoodEntry[]> {
  const url = `${ENDPOINT}?q=${encodeURIComponent(query)}&page_size=12&fields=code,product_name,brands,nutriments,serving_quantity,serving_size`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = (await res.json()) as { hits?: OffHit[] };
  const seen = new Set<string>();
  const out: FoodEntry[] = [];
  for (const h of data.hits ?? []) {
    const f = offHitToFood(h);
    if (!f || seen.has(f.name.toLowerCase())) continue;
    seen.add(f.name.toLowerCase());
    out.push(f);
  }
  return out;
}

/**
 * Foods the user has logged before with their own numbers (custom items and online finds),
 * so typing the same name again is recognised.
 */
export function myFoodsFromLogs(logs: LogEntry[]): FoodEntry[] {
  const byKey = new Map<string, FoodEntry>();
  for (const l of [...logs].sort((a, b) => a.loggedAt.localeCompare(b.loggedAt))) {
    if (l.recipeId) continue;
    if (l.foodId && !l.foodId.startsWith('mine:') && !l.foodId.startsWith('off:')) continue;
    const eaten = l.servings * l.fraction;
    if (eaten <= 0) continue;
    const base = (l.foodName ?? l.name).trim();
    const key = base.toLowerCase();
    byKey.set(key, {
      id: l.foodId ?? `mine:${key}`,
      name: base,
      aliases: [key],
      unit: 'serving',
      label: l.foodLabel ?? '1 serving (your entry)',
      grams: null,
      per: { calories: Math.round(l.nutrition.calories / eaten), protein: Math.round(l.nutrition.protein / eaten), carbs: Math.round(l.nutrition.carbs / eaten), fat: Math.round(l.nutrition.fat / eaten) },
      units: { serving: 1 },
      source: 'mine',
    });
  }
  return [...byKey.values()];
}
