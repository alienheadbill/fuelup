import type { BlockId, DateKey, DayOverride, FoodItem, Leftover, PantryItem, PlanEntry, Recipe, RecipeMeta, Settings, SlotKind } from '../types';
import { addDays, daysBetween } from './dates';
import { enabledBlocks, resolveDay, type ResolvedBlock } from './schedule';
import { isExcluded, preferenceScore } from './preferences';

// Deterministic, preference-based meal planning. The same inputs and seed always give the
// same plan, so "regenerate" is predictable and testable, and nothing needs an AI service.

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32 PRNG → floats in [0, 1). */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const planId = (date: DateKey, blockId: BlockId) => `${date}|${blockId}`;

const STAPLES = new Set(['salt', 'pepper', 'vegetable-oil', 'garlic-powder', 'paprika', 'cinnamon', 'vanilla', 'baking-powder', 'sugar']);

export interface PlanContext {
  settings: Settings;
  overrides: Record<string, DayOverride>;
  recipes: Recipe[];
  metaMap: Record<string, RecipeMeta>;
  foods: FoodItem[];
  pantry: PantryItem[];
}

export interface CandidateFilter {
  kinds: SlotKind[];
  maxPrep?: number | null;
  workOnly?: boolean;
  tagsAny?: string[];
}

function isWorkFriendly(r: Recipe, meta?: RecipeMeta): boolean {
  return Boolean(meta?.availableAtWork) || r.tags.includes('portable') || r.tags.includes('work-friendly');
}

/** Recipes the user could reasonably have for a block, after hard filters (with graceful relaxation). */
export function candidates(ctx: PlanContext, f: CandidateFilter): Recipe[] {
  const base = ctx.recipes.filter((r) => !ctx.metaMap[r.id]?.hidden && !isExcluded(r, ctx.foods) && r.kinds.some((k) => f.kinds.includes(k)));
  const tiers: ((r: Recipe) => boolean)[] = [
    (r) => (!f.maxPrep || r.prepMinutes <= f.maxPrep) && (!f.workOnly || isWorkFriendly(r, ctx.metaMap[r.id])) && (!f.tagsAny || f.tagsAny.some((t) => r.tags.includes(t as never))),
    (r) => (!f.workOnly || isWorkFriendly(r, ctx.metaMap[r.id])) && (!f.tagsAny || f.tagsAny.some((t) => r.tags.includes(t as never))),
    (r) => !f.workOnly || isWorkFriendly(r, ctx.metaMap[r.id]),
    () => true,
  ];
  for (const t of tiers) {
    const list = base.filter(t);
    if (list.length) return list;
  }
  return [];
}

export function pantryCoverage(r: Recipe, pantry: PantryItem[]): number {
  const have = new Set(pantry.map((p) => p.ingredientId).filter(Boolean));
  const relevant = r.ingredients.filter((i) => !i.optional && !STAPLES.has(i.ingredientId));
  if (!relevant.length) return 0;
  return relevant.filter((i) => have.has(i.ingredientId)).length / relevant.length;
}

interface ScoreInput {
  recipe: Recipe;
  ctx: PlanContext;
  block: { kinds: SlotKind[] };
  date: DateKey;
  history: { date: DateKey; recipeId: string | null }[];
  rand: () => number;
}

function score({ recipe, ctx, block, date, history, rand }: ScoreInput): number {
  let s = preferenceScore(recipe, ctx.foods);
  if (ctx.metaMap[recipe.id]?.favorite) s += 4;
  if (recipe.kinds.includes(block.kinds[0])) s += 1.5;
  // Breakfast dishes can appear at lunch/dinner, just less often.
  if (recipe.kinds[0] === 'breakfast' && !block.kinds.includes('breakfast')) s -= 2.5;
  if (recipe.tags.includes('calorie-dense')) s += 0.5;
  if (ctx.settings.planner.preferPantry) s += 3 * pantryCoverage(recipe, ctx.pantry);
  for (const h of history) {
    if (h.recipeId !== recipe.id) continue;
    const gap = Math.abs(daysBetween(h.date, date));
    if (gap === 0) s -= 20;
    else if (gap <= 2) s -= 6;
    else s -= 2.5;
  }
  return s + rand() * 3;
}

export interface GenerateOptions {
  dates: DateKey[];
  existing: Record<string, PlanEntry>;
  /** Plan ids that must not change (e.g. blocks already logged). */
  keep?: Set<string>;
  leftovers?: Leftover[];
  seed: number;
}

/**
 * Build plan entries for every enabled block on `dates`. Locked entries and `keep` ids are
 * preserved; everything else is (re)generated. Returns the complete set for those dates.
 */
export function generatePlan(ctx: PlanContext, opts: GenerateOptions): PlanEntry[] {
  const rand = prng(opts.seed);
  const out: PlanEntry[] = [];
  const history: { date: DateKey; recipeId: string | null }[] = [];
  const sorted = [...opts.dates].sort();
  // Context: what is already planned just before the range, for variety.
  for (let i = 1; i <= 3; i++) {
    const d = addDays(sorted[0], -i);
    for (const e of Object.values(opts.existing)) if (e.date === d) history.push({ date: d, recipeId: e.recipeId });
  }
  const placedLeftovers = new Set<string>();
  const available = (opts.leftovers ?? []).filter((l) => l.status === 'available');
  for (const e of Object.values(opts.existing)) if (e.leftoverId) placedLeftovers.add(e.leftoverId);

  for (const date of sorted) {
    const day = resolveDay(ctx.settings, date, ctx.overrides[date]);
    const working = day.shift !== 'off';
    for (const block of enabledBlocks(day)) {
      const id = planId(date, block.id);
      const prev = opts.existing[id];
      if (prev && (prev.locked || opts.keep?.has(id))) {
        out.push(prev);
        history.push({ date, recipeId: prev.recipeId });
        continue;
      }
      // 1) Saved leftovers go into the earliest snack/lunch block before they expire.
      if (ctx.settings.planner.preferPantry && (block.id === 'lunch' || block.kinds.includes('snack'))) {
        const lo = available.find((l) => !placedLeftovers.has(l.id) && daysBetween(date, l.useBy) >= 0 && daysBetween(l.savedAt.slice(0, 10), date) >= 0);
        if (lo) {
          placedLeftovers.add(lo.id);
          out.push({ id, date, blockId: block.id, recipeId: lo.recipeId, servings: lo.servings, locked: false, source: 'leftover', leftoverId: lo.id });
          history.push({ date, recipeId: lo.recipeId });
          continue;
        }
      }
      // 2) Leftover-friendly dinner → next day's lunch.
      if (ctx.settings.planner.chainLeftovers && block.id === 'lunch') {
        const yesterday = out.find((e) => e.date === addDays(date, -1) && e.blockId === 'dinner') ?? opts.existing[planId(addDays(date, -1), 'dinner')];
        const r = yesterday?.recipeId ? ctx.recipes.find((x) => x.id === yesterday.recipeId) : undefined;
        if (r && r.tags.includes('leftover-friendly') && r.yield >= 2 && yesterday?.source !== 'leftover' && rand() < 0.5 && !isExcluded(r, ctx.foods)) {
          out.push({ id, date, blockId: block.id, recipeId: r.id, servings: 1, locked: false, source: 'leftover' });
          history.push({ date, recipeId: r.id });
          continue;
        }
      }
      const recipe = pickRecipe(ctx, block, date, working, history, rand);
      out.push({ id, date, blockId: block.id, recipeId: recipe?.id ?? null, servings: 1, locked: false, source: 'generated' });
      history.push({ date, recipeId: recipe?.id ?? null });
    }
  }
  return out;
}

export function pickRecipe(ctx: PlanContext, block: ResolvedBlock | { kinds: SlotKind[]; duringWork?: boolean }, date: DateKey, working: boolean, history: { date: DateKey; recipeId: string | null }[], rand: () => number): Recipe | null {
  const list = candidates(ctx, {
    kinds: block.kinds,
    maxPrep: ctx.settings.planner.maxPrepMinutes,
    workOnly: working && Boolean(block.duringWork) && ctx.settings.planner.workBlocksUseWorkMeals,
  });
  let best: Recipe | null = null;
  let bestScore = -Infinity;
  for (const r of list) {
    const s = score({ recipe: r, ctx, block, date, history, rand });
    if (s > bestScore) {
      bestScore = s;
      best = r;
    }
  }
  return best;
}

/** Ranked alternatives for swapping one block. Deterministic for a given seed. */
export function alternatives(ctx: PlanContext, opts: { kinds: SlotKind[]; date: DateKey; duringWork?: boolean; working?: boolean; exclude?: (string | null)[]; history?: { date: DateKey; recipeId: string | null }[]; seed: number; limit?: number; tagsAny?: string[]; maxPrep?: number | null }): Recipe[] {
  const rand = prng(opts.seed);
  const list = candidates(ctx, {
    kinds: opts.kinds,
    maxPrep: opts.maxPrep === undefined ? ctx.settings.planner.maxPrepMinutes : opts.maxPrep,
    workOnly: Boolean(opts.working && opts.duringWork && ctx.settings.planner.workBlocksUseWorkMeals),
    tagsAny: opts.tagsAny,
  }).filter((r) => !opts.exclude?.includes(r.id));
  return list
    .map((r) => ({ r, s: score({ recipe: r, ctx, block: { kinds: opts.kinds }, date: opts.date, history: opts.history ?? [], rand }) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, opts.limit ?? 8)
    .map((x) => x.r);
}
