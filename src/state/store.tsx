import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BackupData, DateKey, DayOverride, Recipe, RecipeMeta, Settings } from '../types';
import { mergeOverride } from '../lib/schedule';
import { COLLECTIONS, IdbDataStore, requestPersistentStorage, type CollectionName, type DataStore } from '../lib/db';
import { defaultSettings, SCHEMA_VERSION } from '../data/defaults';
import { SEED_FOODS } from '../data/foods';
import { RECIPES } from '../data/recipes';
import { foodDayKey } from '../lib/dates';

type Item<C extends CollectionName> = BackupData[C][number];

const KEY_OF: Record<CollectionName, string> = Object.fromEntries(COLLECTIONS.map((c) => [c.name, c.keyPath])) as Record<CollectionName, string>;

export function keyOf<C extends CollectionName>(c: C, item: Item<C>): string {
  return (item as unknown as Record<string, string>)[KEY_OF[c]];
}

/** Fill in settings fields that older saved data may lack. */
export function migrateSettings(saved: Partial<Settings> | undefined, today: string): Settings {
  const d = defaultSettings(today);
  if (!saved) return d;
  return {
    ...d,
    ...saved,
    profile: { ...d.profile, ...saved.profile },
    reminders: { ...d.reminders, ...saved.reminders },
    planner: { ...d.planner, ...saved.planner },
    movement: { ...d.movement, ...saved.movement },
    // Merge each shift so older saves gain new fields (wake/bed/enabled) without losing edits.
    shifts: {
      morning: { ...d.shifts.morning, ...saved.shifts?.morning },
      evening: { ...d.shifts.evening, ...saved.shifts?.evening },
      off: { ...d.shifts.off, ...saved.shifts?.off, enabled: true },
    },
    pattern: { ...d.pattern, ...saved.pattern },
    // Before v2 there was only the schedule-based app; v2 makes simple tracking the default.
    mode: (saved.schemaVersion ?? 1) < 2 ? 'track' : saved.mode ?? 'track',
    schemaVersion: SCHEMA_VERSION,
    id: 'settings',
  };
}

function emptyData(): BackupData {
  return Object.fromEntries(COLLECTIONS.map((c) => [c.name, []])) as unknown as BackupData;
}

export interface Store {
  ready: boolean;
  data: BackupData;
  settings: Settings;
  recipes: Recipe[];
  recipeMap: Record<string, Recipe>;
  metaMap: Record<string, RecipeMeta>;
  overrideMap: Record<string, DayOverride>;
  put<C extends CollectionName>(c: C, item: Item<C>): Promise<void>;
  putMany<C extends CollectionName>(c: C, items: Item<C>[]): Promise<void>;
  remove(c: CollectionName, key: string): Promise<void>;
  removeMany(c: CollectionName, keys: string[]): Promise<void>;
  updateSettings(patch: Partial<Settings> | ((s: Settings) => Settings)): Promise<void>;
  /** Merge a change into a day's schedule override (removing it when empty). */
  updateOverride(date: DateKey, patch: Partial<DayOverride>): Promise<void>;
  replaceAll(data: BackupData): Promise<void>;
  exportAll(): Promise<BackupData>;
  resetAll(): Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children, dataStore }: { children: ReactNode; dataStore?: DataStore }) {
  const db = useRef<DataStore>(dataStore ?? new IdbDataStore());
  const [data, setData] = useState<BackupData>(emptyData);
  const [ready, setReady] = useState(false);
  // Latest data for async updaters without stale closures.
  const dataRef = useRef(data);
  dataRef.current = data;

  const load = useCallback(async () => {
    const store = db.current;
    const loaded = await store.exportAll();
    const today = foodDayKey(new Date(), 3);
    if (loaded.settings.length === 0) {
      const s = defaultSettings(today);
      await store.put('settings', s);
      await store.putMany('foods', SEED_FOODS);
      loaded.settings = [s];
      loaded.foods = [...SEED_FOODS];
    } else {
      const migrated = migrateSettings(loaded.settings[0], today);
      if (JSON.stringify(migrated) !== JSON.stringify(loaded.settings[0])) await store.put('settings', migrated);
      loaded.settings = [migrated];
    }
    setData(loaded);
    setReady(true);
  }, []);

  useEffect(() => {
    void load();
    void requestPersistentStorage();
  }, [load]);

  const put = useCallback(async <C extends CollectionName>(c: C, item: Item<C>) => {
    const k = keyOf(c, item);
    setData((prev) => {
      const list = prev[c] as Item<C>[];
      const idx = list.findIndex((x) => keyOf(c, x) === k);
      const next = idx >= 0 ? list.map((x, i) => (i === idx ? item : x)) : [...list, item];
      return { ...prev, [c]: next };
    });
    await db.current.put(c, item);
  }, []);

  const putMany = useCallback(async <C extends CollectionName>(c: C, items: Item<C>[]) => {
    if (!items.length) return;
    const byKey = new Map(items.map((i) => [keyOf(c, i), i]));
    setData((prev) => {
      const list = prev[c] as Item<C>[];
      const kept = list.map((x) => byKey.get(keyOf(c, x)) ?? x);
      const existing = new Set(list.map((x) => keyOf(c, x)));
      const added = items.filter((i) => !existing.has(keyOf(c, i)));
      return { ...prev, [c]: [...kept, ...added] };
    });
    await db.current.putMany(c, items);
  }, []);

  const removeMany = useCallback(async (c: CollectionName, keys: string[]) => {
    if (!keys.length) return;
    const set = new Set(keys);
    setData((prev) => ({ ...prev, [c]: (prev[c] as Item<typeof c>[]).filter((x) => !set.has(keyOf(c, x))) }));
    await db.current.deleteMany(c, keys);
  }, []);

  const remove = useCallback((c: CollectionName, key: string) => removeMany(c, [key]), [removeMany]);

  const updateSettings = useCallback(
    async (patch: Partial<Settings> | ((s: Settings) => Settings)) => {
      const cur = dataRef.current.settings[0];
      const next = typeof patch === 'function' ? patch(cur) : { ...cur, ...patch };
      dataRef.current = { ...dataRef.current, settings: [next] };
      await put('settings', next);
    },
    [put],
  );

  const updateOverride = useCallback(
    async (date: DateKey, patch: Partial<DayOverride>) => {
      const existing = dataRef.current.overrides.find((o) => o.date === date);
      const next = mergeOverride(existing, date, patch);
      if (next) await put('overrides', next);
      else if (existing) await removeMany('overrides', [date]);
    },
    [put, removeMany],
  );

  const replaceAll = useCallback(async (incoming: BackupData) => {
    const today = foodDayKey(new Date(), 3);
    const normalised: BackupData = { ...emptyData(), ...incoming };
    normalised.settings = [migrateSettings(incoming.settings?.[0], today)];
    if (!normalised.foods.length) normalised.foods = [...SEED_FOODS];
    await db.current.replaceAll(normalised);
    setData(normalised);
  }, []);

  const exportAll = useCallback(() => db.current.exportAll(), []);

  const resetAll = useCallback(async () => {
    const today = foodDayKey(new Date(), 3);
    const fresh = { ...emptyData(), settings: [defaultSettings(today)], foods: [...SEED_FOODS] };
    await db.current.replaceAll(fresh);
    setData(fresh);
  }, []);

  const value = useMemo<Store>(() => {
    const recipes = [...RECIPES, ...data.recipes];
    return {
      ready,
      data,
      settings: data.settings[0] ?? defaultSettings(foodDayKey(new Date(), 3)),
      recipes,
      recipeMap: Object.fromEntries(recipes.map((r) => [r.id, r])),
      metaMap: Object.fromEntries(data.recipeMeta.map((m) => [m.recipeId, m])),
      overrideMap: Object.fromEntries(data.overrides.map((o) => [o.date, o])),
      put,
      putMany,
      remove,
      removeMany,
      updateSettings,
      updateOverride,
      replaceAll,
      exportAll,
      resetAll,
    };
  }, [data, ready, put, putMany, remove, removeMany, updateSettings, updateOverride, replaceAll, exportAll, resetAll]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

export function defaultMeta(recipeId: string): RecipeMeta {
  return { recipeId, favorite: false, availableAtWork: false, hidden: false };
}
