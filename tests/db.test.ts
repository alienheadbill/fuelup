import { describe, expect, it } from 'vitest';
import { IdbDataStore } from '../src/lib/db';
import { defaultSettings } from '../src/data/defaults';

describe('IdbDataStore', () => {
  it('round-trips records and replaces all collections atomically', async () => {
    const store = new IdbDataStore('test-' + Math.random());
    const settings = defaultSettings('2026-12-11');
    expect(settings.profile.startWeightLb).toBeNull(); // no personal details built in
    await store.put('settings', { ...settings, profile: { ...settings.profile, startWeightLb: 100 } });
    await store.putMany('weights', [
      { id: 'w1', date: '2026-12-01', weightLb: 105, note: '' },
      { id: 'w2', date: '2026-12-08', weightLb: 105.6, note: '' },
    ]);
    expect((await store.getAll('weights')).length).toBe(2);
    await store.delete('weights', 'w1');
    expect((await store.getAll('weights')).map((w) => w.id)).toEqual(['w2']);

    const dump = await store.exportAll();
    expect(dump.settings[0].profile.startWeightLb).toBe(100);

    await store.replaceAll({ ...dump, weights: [{ id: 'w9', date: '2026-12-09', weightLb: 106, note: 'x' }], logs: [] });
    expect((await store.getAll('weights')).map((w) => w.id)).toEqual(['w9']);
    expect((await store.getAll('settings')).length).toBe(1);
    await store.close();
  });

  it('upgrades a v1 database without losing data and adds the movement store', async () => {
    const { openDB } = await import('idb');
    const name = 'upgrade-' + Math.random();
    const v1 = await openDB(name, 1, {
      upgrade(db) {
        for (const s of ['settings', 'foods', 'recipes', 'plan', 'logs', 'leftovers', 'weights', 'pantry', 'grocery']) db.createObjectStore(s, { keyPath: 'id' });
        db.createObjectStore('recipeMeta', { keyPath: 'recipeId' });
        db.createObjectStore('journal', { keyPath: 'date' });
        db.createObjectStore('overrides', { keyPath: 'date' });
      },
    });
    await v1.put('weights', { id: 'old', date: '2026-11-01', weightLb: 104, note: '' });
    v1.close();
    const store = new IdbDataStore(name);
    expect((await store.getAll('weights'))[0].weightLb).toBe(104);
    expect(await store.getAll('movement')).toEqual([]);
    await store.put('movement', { id: 'm1', date: '2026-12-11', routineId: 'wake-unstiffen', slot: 'wake', completedAt: '', stepsDone: 11, stepsTotal: 11 });
    expect((await store.getAll('movement')).length).toBe(1);
    await store.close();
  });
});
