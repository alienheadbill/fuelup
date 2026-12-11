import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { BackupData } from '../types';

/**
 * Persistence layer. Every collection is a simple keyed object store. The rest of the app
 * talks to the `DataStore` interface only, so a future sync adapter (e.g. a cloud backend)
 * can wrap or replace the IndexedDB implementation without touching UI code.
 */
export type CollectionName = keyof BackupData;

export const COLLECTIONS: { name: CollectionName; keyPath: string }[] = [
  { name: 'settings', keyPath: 'id' },
  { name: 'foods', keyPath: 'id' },
  { name: 'recipes', keyPath: 'id' },
  { name: 'recipeMeta', keyPath: 'recipeId' },
  { name: 'plan', keyPath: 'id' },
  { name: 'logs', keyPath: 'id' },
  { name: 'leftovers', keyPath: 'id' },
  { name: 'weights', keyPath: 'id' },
  { name: 'journal', keyPath: 'date' },
  { name: 'pantry', keyPath: 'id' },
  { name: 'grocery', keyPath: 'id' },
  { name: 'overrides', keyPath: 'date' },
  { name: 'movement', keyPath: 'id' },
];

type Item<C extends CollectionName> = BackupData[C][number];

interface FuelUpDB extends DBSchema {
  settings: { key: string; value: Item<'settings'> };
  foods: { key: string; value: Item<'foods'> };
  recipes: { key: string; value: Item<'recipes'> };
  recipeMeta: { key: string; value: Item<'recipeMeta'> };
  plan: { key: string; value: Item<'plan'> };
  logs: { key: string; value: Item<'logs'> };
  leftovers: { key: string; value: Item<'leftovers'> };
  weights: { key: string; value: Item<'weights'> };
  journal: { key: string; value: Item<'journal'> };
  pantry: { key: string; value: Item<'pantry'> };
  grocery: { key: string; value: Item<'grocery'> };
  overrides: { key: string; value: Item<'overrides'> };
  movement: { key: string; value: Item<'movement'> };
}

export interface DataStore {
  getAll<C extends CollectionName>(c: C): Promise<Item<C>[]>;
  put<C extends CollectionName>(c: C, value: Item<C>): Promise<void>;
  putMany<C extends CollectionName>(c: C, values: Item<C>[]): Promise<void>;
  delete(c: CollectionName, key: string): Promise<void>;
  deleteMany(c: CollectionName, keys: string[]): Promise<void>;
  clear(c: CollectionName): Promise<void>;
  /** Replace every collection atomically (used by backup import). */
  replaceAll(data: BackupData): Promise<void>;
  exportAll(): Promise<BackupData>;
}

export const DB_NAME = 'fuelup';
// v2: added the `movement` store. The upgrade creates any missing stores, so v1 data is kept.
export const DB_VERSION = 2;

export class IdbDataStore implements DataStore {
  private dbPromise: Promise<IDBPDatabase<FuelUpDB>>;

  constructor(name = DB_NAME) {
    this.dbPromise = openDB<FuelUpDB>(name, DB_VERSION, {
      upgrade(db) {
        for (const { name: store, keyPath } of COLLECTIONS) {
          if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath });
        }
      },
    });
  }

  async getAll<C extends CollectionName>(c: C): Promise<Item<C>[]> {
    const db = await this.dbPromise;
    return (await db.getAll(c)) as Item<C>[];
  }

  async put<C extends CollectionName>(c: C, value: Item<C>): Promise<void> {
    const db = await this.dbPromise;
    await db.put(c, value as never);
  }

  async putMany<C extends CollectionName>(c: C, values: Item<C>[]): Promise<void> {
    const db = await this.dbPromise;
    const tx = db.transaction(c, 'readwrite');
    await Promise.all([...values.map((v) => tx.store.put(v as never)), tx.done]);
  }

  async delete(c: CollectionName, key: string): Promise<void> {
    const db = await this.dbPromise;
    await db.delete(c, key);
  }

  async deleteMany(c: CollectionName, keys: string[]): Promise<void> {
    const db = await this.dbPromise;
    const tx = db.transaction(c, 'readwrite');
    await Promise.all([...keys.map((k) => tx.store.delete(k)), tx.done]);
  }

  async clear(c: CollectionName): Promise<void> {
    const db = await this.dbPromise;
    await db.clear(c);
  }

  async replaceAll(data: BackupData): Promise<void> {
    const db = await this.dbPromise;
    const names = COLLECTIONS.map((c) => c.name);
    const tx = db.transaction(names, 'readwrite');
    const ops: Promise<unknown>[] = [];
    for (const name of names) {
      const store = tx.objectStore(name);
      ops.push(
        store.clear().then(() => Promise.all((data[name] ?? []).map((v) => store.put(v as never)))),
      );
    }
    await Promise.all([...ops, tx.done]);
  }

  async exportAll(): Promise<BackupData> {
    const out = {} as Record<CollectionName, unknown[]>;
    for (const { name } of COLLECTIONS) out[name] = await this.getAll(name);
    return out as BackupData;
  }

  async close(): Promise<void> {
    (await this.dbPromise).close();
  }
}

/** Ask the browser not to evict our data under storage pressure (best effort). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* unsupported */
  }
  return false;
}
