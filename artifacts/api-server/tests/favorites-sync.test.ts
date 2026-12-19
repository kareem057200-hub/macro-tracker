import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reconcileFavorites } from '../src/lib/favorites-sync';
import { FavoritesStore } from '../../macro-tracker/lib/favorites-store';
import type { FavoriteEntry } from '@workspace/api-zod';

const food = { id: 'test-food', name: 'Test', brand: '', source: 'manual' as const,
  calories: 100, protein: 5, carbs: 10, fat: 2 };
function storage() {
  const data = new Map<string, string>();
  return { data, getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => { data.set(key, value); } };
}
function cloud() {
  const accounts = new Map<string, FavoriteEntry[]>();
  return {
    accounts,
    send: (owner: string) => async (entries: FavoriteEntry[]) => {
      const next = reconcileFavorites(accounts.get(owner) ?? [], entries);
      accounts.set(owner, next);
      return JSON.parse(JSON.stringify({ entries: next }));
    },
  };
}

test('same account restores on isolated device; other accounts and guest remain isolated', async () => {
  const server = cloud();
  const disk1 = storage();
  disk1.data.set('macro-tracker-favorites-v1:guest', JSON.stringify([{ ...food, id: 'guest-only' }]));
  disk1.data.set('macro-tracker-favorites-v1:user:A', JSON.stringify([food]));
  const a1 = new FavoritesStore('A', disk1, server.send('A'), () => {});
  await a1.load(); await a1.sync();
  const a2 = new FavoritesStore('A', storage(), server.send('A'), () => {});
  await a2.load(); await a2.sync();
  assert.deepEqual(a2.favorites, [food]);
  const b = new FavoritesStore('B', disk1, server.send('B'), () => {});
  await b.load(); await b.sync();
  assert.deepEqual(b.favorites, []);
  const guest = new FavoritesStore(null, disk1, async () => { throw new Error('Guest must never sync'); }, () => {});
  await guest.load(); await guest.sync();
  assert.equal(guest.favorites[0].id, 'guest-only');
  assert.ok(disk1.data.has('macro-tracker-favorites-v1:user:A'), 'Migration preserves recovery copy');
});

test('empty first sync downloads favorites on a clean device and throttles empty pulls', async () => {
  const server = cloud();
  server.accounts.set('A', [{ key: food.id, revision: 1, food }]);
  const disk = storage();
  let emptyPulls = 0;
  const store = new FavoritesStore('A', disk, async (entries) => {
    if (entries.length === 0) emptyPulls += 1;
    return server.send('A')(entries);
  }, () => {});

  await store.load();
  await store.sync();
  await store.sync();

  assert.deepEqual(store.favorites, [food]);
  assert.equal(emptyPulls, 1);
  assert.equal(store.status, 'synced');
});

test('offline removal survives restart, reconnect, stale migration and stale device add', async () => {
  const server = cloud();
  const disk = storage();
  let online = true;
  const send = async (entries: FavoriteEntry[]) => {
    if (!online) throw new Error('Offline');
    return server.send('A')(entries);
  };
  const first = new FavoritesStore('A', disk, send, () => {});
  await first.load(); await first.toggle(food); await first.sync();
  online = false;
  await first.toggle(food); await first.sync();
  assert.equal(first.status, 'error');
  first.stop();
  const restarted = new FavoritesStore('A', disk, send, () => {});
  await restarted.load();
  assert.deepEqual(restarted.favorites, []);
  online = true;
  await restarted.sync();
  const staleDisk = storage();
  staleDisk.data.set('macro-tracker-favorites-v1:user:A', JSON.stringify([food]));
  const stale = new FavoritesStore('A', staleDisk, send, () => {});
  await stale.load(); await stale.sync();
  assert.deepEqual(stale.favorites, []);
  await stale.toggle(food); await stale.sync();
  assert.deepEqual(stale.favorites, [food], 'Intentional re-add after observing deletion is allowed');
});

test('offline addition survives restart; failed storage does not alter the visible list', async () => {
  const server = cloud();
  const disk = storage();
  const first = new FavoritesStore('A', disk, async () => { throw new Error('Offline'); }, () => {});
  await first.load(); await first.toggle(food); await first.sync();
  first.stop();
  const restarted = new FavoritesStore('A', disk, server.send('A'), () => {});
  await restarted.load(); await restarted.sync();
  assert.deepEqual(restarted.favorites, [food]);
  disk.setItem = async () => { throw new Error('Disk full'); };
  await assert.rejects(restarted.toggle(food));
  assert.deepEqual(restarted.favorites, [food]);
});

test('remove wins concurrent add, retries are idempotent, and snapshots are not involved', () => {
  const added = reconcileFavorites([], [{ key: food.id, revision: 0, food }]);
  const deleted = reconcileFavorites(added, [{ key: food.id, revision: 0, food: null }]);
  assert.equal(deleted[0].food, null);
  assert.deepEqual(reconcileFavorites(deleted, [{ key: food.id, revision: 0, food }]), deleted);
  assert.deepEqual(reconcileFavorites(deleted, [{ key: food.id, revision: 0, food: null }]), deleted);
  assert.equal(reconcileFavorites(deleted, [{ key: food.id, revision: deleted[0].revision, food }])[0].food, food);
});

test('edit made during request is retained and rebased, not overwritten by response', async () => {
  const server = cloud();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const store = new FavoritesStore('A', storage(), async (entries) => {
    await gate;
    return server.send('A')(entries);
  }, () => {});
  await store.load(); await store.toggle(food);
  const request = store.sync();
  // Let sync capture the sent pending operations.
  await new Promise((resolve) => setTimeout(resolve, 0));
  await store.toggle(food);
  release(); await request;
  assert.deepEqual(store.favorites, []);
  await store.sync();
  assert.equal(server.accounts.get('A')?.[0].food, null);
});

test('unmounted owner ignores response; local image paths are not sent', async () => {
  let release!: () => void;
  let sent: FavoriteEntry[] = [];
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const disk = storage();
  const store = new FavoritesStore('A', disk, async (entries) => {
    sent = entries;
    await gate;
    return { entries: reconcileFavorites([], entries) };
  }, () => {});
  await store.load(); await store.toggle({ ...food, image: 'file:///private/photo.jpg' });
  const request = store.sync();
  await new Promise((resolve) => setTimeout(resolve, 0));
  const before = disk.data.get(store.key);
  store.stop(); release(); await request;
  assert.equal(sent[0].food?.image, undefined);
  assert.equal(disk.data.get(store.key), before);
});

test('a realistic 300-product legacy collection migrates and restores without loss', async () => {
  const server = cloud();
  const disk = storage();
  const foods = Array.from({ length: 300 }, (_, i) => ({
    ...food, id: `off-${i}`, barcode: `629000000${String(i).padStart(4, '0')}`,
    name: `منتج غذائي لاختبار استرجاع المفضلة ${i}`, brand: 'علامة تجارية تجريبية',
    source: 'Open Food Facts' as const, serving: '100 g', catalog: 'saudi' as const,
    image: `https://images.openfoodfacts.org/images/products/629/000/000/${i}/front_ar.4.400.jpg`,
    marketCountries: ['Saudi Arabia', 'United Arab Emirates'],
    originCountries: ['Saudi Arabia'], nutritionComplete: true as const,
    nutritionConfidence: 'high' as const, nutritionBasis: '100g' as const,
    nutritionConfidenceReason: 'القيم الغذائية مدونة على عبوة المنتج ومكتملة لكل 100 غرام.',
  }));
  assert.ok(Buffer.byteLength(JSON.stringify({ entries: foods })) > 100 * 1024);
  disk.data.set('macro-tracker-favorites-v1:user:large', JSON.stringify(foods));
  const first = new FavoritesStore('large', disk, server.send('large'), () => {});
  await first.load(); await first.sync();
  const restored = new FavoritesStore('large', storage(), server.send('large'), () => {});
  await restored.load(); await restored.sync();
  assert.deepEqual(restored.favorites, foods);
});
