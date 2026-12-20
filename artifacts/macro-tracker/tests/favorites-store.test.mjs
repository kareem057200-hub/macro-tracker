import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canSyncFavorites, FavoritesStore } from '../lib/favorites-store.ts';

class MemoryStorage {
  values = new Map();
  async getItem(key) { return this.values.get(key) ?? null; }
  async setItem(key, value) { this.values.set(key, value); }
}

function food(index) {
  return {
    id: `food-${index}`, name: `Food ${index}`, brand: '', calories: 100,
    protein: 5, carbs: 10, fat: 3, source: 'manual',
  };
}

function savedDocument(count, badIndex = -1) {
  const pending = Array.from({ length: count }, (_, index) => ({
    key: `food-${index}`, revision: 0, food: food(index), operation: index + 1,
  }));
  if (badIndex >= 0) pending[badIndex].food = { ...pending[badIndex].food, name: '' };
  return { version: 2, entries: [], pending, sequence: count };
}

test('syncs every pending favorite in batches of 300', async () => {
  const storage = new MemoryStorage();
  const remote = new Map();
  const store = new FavoritesStore('user-1', storage, async (entries) => ({
    entries: [...remote.values()],
  }), () => {});
  await storage.setItem(store.key, JSON.stringify(savedDocument(301)));
  await store.load();
  const batchSizes = [];
  store['send'] = async (entries) => {
    batchSizes.push(entries.length);
    entries.forEach((entry) => remote.set(entry.key, { ...entry, revision: entry.revision + 1 }));
    return { entries: [...remote.values()] };
  };

  await store.sync();

  assert.deepEqual(batchSizes, [300, 1]);
  assert.equal(store.status, 'synced');
  assert.equal(store.favorites.length, 301);
  assert.equal(JSON.parse(storage.values.get(store.key)).pending.length, 0);
});

test('isolates a rejected favorite without blocking valid favorites', async () => {
  const storage = new MemoryStorage();
  const remote = new Map();
  const store = new FavoritesStore('user-1', storage, async (entries) => {
    if (entries.some((entry) => entry.key === 'food-1')) {
      const error = new Error('invalid entry');
      error.status = 400;
      throw error;
    }
    entries.forEach((entry) => remote.set(entry.key, { ...entry, revision: entry.revision + 1 }));
    return { entries: [...remote.values()] };
  }, () => {});
  await storage.setItem(store.key, JSON.stringify(savedDocument(3, 1)));
  await store.load();

  await store.sync();

  const saved = JSON.parse(storage.values.get(store.key));
  assert.equal(saved.pending.length, 1);
  assert.equal(saved.pending[0].key, 'food-1');
  assert.equal(store.favorites.length, 3);
  assert.equal(store.status, 'error');
});

test('offline owner store loads local favorites without sending a request', async () => {
  const storage = new MemoryStorage();
  let calls = 0;
  const store = new FavoritesStore('user-1', storage, async () => {
    calls += 1;
    return { entries: [] };
  }, () => {}, false);
  await storage.setItem(store.key, JSON.stringify(savedDocument(1)));
  await store.load();
  await store.sync();
  assert.equal(calls, 0);
  assert.equal(store.favorites.length, 1);
  assert.equal(store.status, 'local');
});

test('favorites array keeps its reference across status-only renders', async () => {
  const storage = new MemoryStorage();
  const store = new FavoritesStore('user-1', storage, async () => ({ entries: [] }), () => {});
  await storage.setItem(store.key, JSON.stringify(savedDocument(1)));
  await store.load();
  const first = store.favorites;
  assert.strictEqual(store.favorites, first);
  await store.sync();
  const synced = store.favorites;
  await store.sync();
  assert.strictEqual(store.favorites, synced);
});

test('backup favorites add only missing items instead of toggling existing favorites off', async () => {
  const storage = new MemoryStorage();
  const store = new FavoritesStore(null, storage, async () => ({ entries: [] }), () => {});
  await store.load();
  await store.toggle(food(1));
  const added = await store.addFromBackup([food(1), food(2), food(2)]);
  assert.equal(added, 1);
  assert.deepEqual(store.favorites.map((value) => value.id).sort(), ['food-1', 'food-2']);
});

test('only signed-in online owners need a periodic favorites sync', () => {
  assert.equal(canSyncFavorites(null, false), false);
  assert.equal(canSyncFavorites('user-1', true), false);
  assert.equal(canSyncFavorites('user-1', false), true);
});
