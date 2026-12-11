import { useMemo } from 'react';
import type { BlockId, DateKey, JournalEntry, Leftover, LogEntry, Nutrition, PlanEntry, PortionKey, Recipe } from '../types';
import { useStore, type Store } from './store';
import { uid } from '../lib/id';
import { addDays, daysBetween, foodDayKey } from '../lib/dates';
import { consumedNutrition, recipeNutrition, roundN, scaleN } from '../lib/nutrition';
import { generatePlan, hashString, planId, type PlanContext } from '../lib/generator';

export interface LogInput {
  date: DateKey;
  blockId: BlockId | null;
  recipeId: string | null;
  name: string;
  /** Nutrition for one serving. */
  perServing: Nutrition;
  servings: number;
  portion: PortionKey;
  fraction: number;
  note?: string;
  /** Save whatever was not eaten as a leftover. */
  saveRest?: boolean;
  /** Logged from a saved leftover. */
  leftoverId?: string;
  foodId?: string;
  foodName?: string;
  foodLabel?: string;
  amount?: number;
  unit?: string;
  /** Clock time it was eaten ("HH:MM") on `date`'s food day. Defaults to now. */
  time?: string;
}

export function planContext(store: Store): PlanContext {
  return {
    settings: store.settings,
    overrides: store.overrideMap,
    recipes: store.recipes,
    metaMap: store.metaMap,
    foods: store.data.foods,
    pantry: store.data.pantry,
  };
}

/** Plan entry + its recipe and per-serving nutrition, resolving leftovers. */
export function describeEntry(store: Store, entry: PlanEntry | undefined): { name: string; recipe: Recipe | null; perServing: Nutrition | null; leftover: Leftover | null } | null {
  if (!entry) return null;
  const leftover = entry.leftoverId ? store.data.leftovers.find((l) => l.id === entry.leftoverId) ?? null : null;
  const recipe = entry.recipeId ? store.recipeMap[entry.recipeId] ?? null : null;
  if (leftover) {
    const per = scaleN(leftover.nutrition, 1 / Math.max(leftover.servings, 0.01));
    return { name: `Leftover: ${leftover.name}`, recipe, perServing: per, leftover };
  }
  if (!recipe) return null;
  return { name: entry.source === 'leftover' ? `${recipe.name} (leftovers)` : recipe.name, recipe, perServing: recipeNutrition(recipe), leftover: null };
}

export function useActions() {
  const store = useStore();
  return useMemo(() => {
    const { put, putMany, remove, removeMany, data } = store;

    async function logFood(input: LogInput): Promise<LogEntry> {
      const entry: LogEntry = {
        id: uid('log'),
        date: input.date,
        blockId: input.blockId,
        loggedAt: input.time ? timestampFor(input.date, input.time, store.settings.dayStartHour) : loggedAtFor(input.date, store.settings.dayStartHour),
        recipeId: input.recipeId,
        name: input.name,
        servings: input.servings,
        portion: input.portion,
        fraction: input.fraction,
        nutrition: consumedNutrition(input.perServing, input.servings, input.fraction),
        note: input.note ?? '',
        ...(input.foodId ? { foodId: input.foodId } : {}),
        ...(input.foodName ? { foodName: input.foodName } : {}),
        ...(input.foodLabel ? { foodLabel: input.foodLabel } : {}),
        ...(input.amount !== undefined ? { amount: input.amount, unit: input.unit } : {}),
      };
      await put('logs', entry);
      if (input.leftoverId) {
        const lo = data.leftovers.find((l) => l.id === input.leftoverId);
        if (lo) {
          const eatenServings = input.servings * input.fraction;
          const remaining = Math.max(0, lo.servings - eatenServings);
          await put('leftovers', remaining < 0.1
            ? { ...lo, status: 'eaten' }
            : { ...lo, servings: remaining, nutrition: roundN(scaleN(lo.nutrition, remaining / lo.servings)) });
        }
      } else if (input.saveRest && input.fraction < 1) {
        const restServings = input.servings * (1 - input.fraction);
        await saveLeftover({
          recipeId: input.recipeId,
          name: input.name,
          servings: restServings,
          nutrition: roundN(scaleN(input.perServing, restServings)),
          fromPlanId: input.blockId ? planId(input.date, input.blockId) : undefined,
          date: input.date,
        });
      }
      return entry;
    }

    async function saveLeftover(p: { recipeId: string | null; name: string; servings: number; nutrition: Nutrition; fromPlanId?: string; date: DateKey; days?: number }): Promise<Leftover> {
      const lo: Leftover = {
        id: uid('lo'),
        recipeId: p.recipeId,
        name: p.name,
        servings: Math.round(p.servings * 100) / 100,
        nutrition: p.nutrition,
        savedAt: new Date().toISOString(),
        useBy: addDays(p.date, p.days ?? 3),
        status: 'available',
        ...(p.fromPlanId ? { fromPlanId: p.fromPlanId } : {}),
      };
      await put('leftovers', lo);
      return lo;
    }

    async function setLeftoverStatus(id: string, status: Leftover['status']) {
      const lo = data.leftovers.find((l) => l.id === id);
      if (lo) await put('leftovers', { ...lo, status });
    }

    async function deleteLog(id: string): Promise<LogEntry | undefined> {
      const prev = data.logs.find((l) => l.id === id);
      await remove('logs', id);
      return prev;
    }

    async function setPlan(date: DateKey, blockId: BlockId, patch: Partial<PlanEntry>) {
      const id = planId(date, blockId);
      const prev = data.plan.find((p) => p.id === id);
      const next: PlanEntry = { id, date, blockId, recipeId: null, servings: 1, locked: false, source: 'manual', ...prev, ...patch };
      if (patch.recipeId !== undefined && patch.leftoverId === undefined) delete next.leftoverId;
      await put('plan', next);
    }

    async function clearPlan(date: DateKey, blockId: BlockId) {
      await remove('plan', planId(date, blockId));
    }

    /** Generate (or regenerate) the plan for the given dates, keeping locked and already-logged blocks. */
    async function generate(dates: DateKey[], round = 0): Promise<number> {
      const existing = Object.fromEntries(data.plan.map((p) => [p.id, p]));
      const keep = new Set(data.logs.filter((l) => l.blockId && dates.includes(l.date)).map((l) => planId(l.date, l.blockId!)));
      const entries = generatePlan(planContext(store), {
        dates,
        existing,
        keep,
        leftovers: data.leftovers,
        seed: hashString(`${dates[0]}:${round}:${data.plan.length}`),
      });
      // Remove stale entries for those dates (e.g. blocks that were disabled since).
      const ids = new Set(entries.map((e) => e.id));
      const stale = data.plan.filter((p) => dates.includes(p.date) && !ids.has(p.id)).map((p) => p.id);
      await removeMany('plan', stale);
      await putMany('plan', entries);
      return entries.length;
    }

    async function addWeight(date: DateKey, weightLb: number, note = '') {
      await put('weights', { id: uid('w'), date, weightLb: Math.round(weightLb * 10) / 10, note });
    }

    async function saveJournal(entry: JournalEntry) {
      await put('journal', entry);
    }

    function todayKey() {
      return foodDayKey(new Date(), store.settings.dayStartHour);
    }

    /** Leftovers that are still available and not past their use-by date. */
    function availableLeftovers(today: DateKey): Leftover[] {
      return data.leftovers.filter((l) => l.status === 'available' && daysBetween(today, l.useBy) >= 0);
    }

    return { logFood, saveLeftover, setLeftoverStatus, deleteLog, setPlan, clearPlan, generate, addWeight, saveJournal, todayKey, availableLeftovers, restoreLog: (l: LogEntry) => put('logs', l) };
  }, [store]);
}

/** Now, or — when logging to another day — that day at the current clock time. */
export function loggedAtFor(date: DateKey, dayStartHour: number, now = new Date()): string {
  if (foodDayKey(now, dayStartHour) === date) return now.toISOString();
  const d = new Date(`${date}T00:00:00`);
  d.setHours(now.getHours(), now.getMinutes(), 0, 0);
  if (now.getHours() < dayStartHour) d.setDate(d.getDate() + 1);
  return d.toISOString();
}

/**
 * Timestamp for a clock time on a food day. Times before the day boundary (e.g. 1 AM when
 * the day starts at 3 AM) happen on the next calendar date.
 */
export function timestampFor(date: DateKey, time: string, dayStartHour: number): string {
  const [h, m] = time.split(':').map(Number);
  const d = new Date(`${date}T00:00:00`);
  d.setHours(h, m, 0, 0);
  if (h < dayStartHour) d.setDate(d.getDate() + 1);
  return d.toISOString();
}

/** Current clock time as "HH:MM". */
export function clockNow(now = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function emptyJournal(date: DateKey): JournalEntry {
  return { date, hunger: null, interest: null, energy: null, sleepHours: null, caffeine: null, cannabis: null, coldExtremities: null, nausea: null, earlyFullness: null, stiffness: null, notes: '' };
}
