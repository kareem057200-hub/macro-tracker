import type { FavoriteEntry, FavoritesSyncResponse } from '@workspace/api-client-react';
import type { FoodSearchProduct } from './foods';
// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};

export const favoriteKey = (food: { id: string; barcode?: string }) => food.barcode || food.id;
export function canSyncFavorites(userId: string | null, offlineMode: boolean): boolean {
  return Boolean(userId) && !offlineMode;
}
type Pending = FavoriteEntry & { operation: number };
type Document = { version: 2; entries: FavoriteEntry[]; pending: Pending[]; sequence: number };
type Storage = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
export type FavoritesStatus = 'local' | 'syncing' | 'synced' | 'error';

/** One instance per account mount; all disk writes are serialized. */
export class FavoritesStore {
  private document: Document = { version: 2, entries: [], pending: [], sequence: 0 };
  private favoritesCache: FoodSearchProduct[] = [];
  private favoritesSignature = '[]';
  private writes: Promise<unknown> = Promise.resolve();
  private syncing = false;
  private lastEmptyPullAt = 0;
  private readonly emptyPullIntervalMs = 60_000;
  private blockedOperations = new Set<number>();
  private userId: string | null;
  private storage: Storage;
  private send: (entries: FavoriteEntry[]) => Promise<FavoritesSyncResponse>;
  private changed: () => void;
  private syncEnabled: boolean;
  ready = false;
  status: FavoritesStatus = 'local';
  private stopped = false;
  readonly key: string;
  constructor(
    userId: string | null,
    storage: Storage,
    send: (entries: FavoriteEntry[]) => Promise<FavoritesSyncResponse>,
    changed: () => void,
    syncEnabled = true,
  ) {
    this.userId = userId;
    this.storage = storage;
    this.send = send;
    this.changed = changed;
    this.syncEnabled = syncEnabled;
    this.key = `macro-tracker-favorites-v2:${userId ? `user:${userId}` : 'guest'}`;
  }
  stop() { this.stopped = true; }
  start() { this.stopped = false; }
  get favorites(): FoodSearchProduct[] {
    return this.favoritesCache;
  }
  private refreshFavorites() {
    const entries = new Map(this.document.entries.map((entry) => [entry.key, entry.food]));
    for (const entry of this.document.pending) entries.set(entry.key, entry.food);
    const favorites = [...entries.values()].filter((food) => food !== null) as FoodSearchProduct[];
    const signature = JSON.stringify(favorites);
    if (signature !== this.favoritesSignature) {
      this.favoritesCache = favorites;
      this.favoritesSignature = signature;
    }
  }
  private enqueue(action: () => Promise<void>): Promise<void> {
    const next = this.writes.catch(() => {}).then(action);
    this.writes = next;
    return next;
  }
  private async persist(next: Document) {
    await this.storage.setItem(this.key, JSON.stringify(next));
    this.document = next;
    this.refreshFavorites();
    if (!this.stopped) this.changed();
  }
  async load() {
    await this.enqueue(async () => {
      const saved = await this.storage.getItem(this.key);
      if (saved) {
        const parsed = JSON.parse(saved) as Document;
        if (parsed.version !== 2 || !Array.isArray(parsed.entries) || !Array.isArray(parsed.pending) ||
            !Number.isSafeInteger(parsed.sequence) ||
            [...parsed.entries, ...parsed.pending].some((entry) =>
              typeof entry.key !== 'string' || !Number.isSafeInteger(entry.revision) ||
              entry.revision < 0 || (entry.food !== null && typeof entry.food?.id !== 'string'))) {
          throw new Error('Invalid saved favorites');
        }
        this.document = parsed;
        this.refreshFavorites();
      } else {
        // Explicit, one-time migration from ONLY the same owner's v1 key.
        // Keep v1 untouched as a recovery copy; existence of v2 is the marker.
        const legacy = await this.storage.getItem(this.key.replace('-v2:', '-v1:'));
        const foods: FoodSearchProduct[] = legacy ? JSON.parse(legacy) : [];
        if (!Array.isArray(foods) || foods.some((food) => typeof food?.id !== 'string')) {
          throw new Error('Invalid legacy favorites');
        }
        const entries = [...new Map(foods.map((food) => [favoriteKey(food), {
          key: favoriteKey(food), revision: 0, food,
        }])).values()];
        await this.persist({ version: 2, entries: this.userId ? [] : entries,
          pending: this.userId ? entries.map((entry, i) => ({ ...entry, operation: i + 1 })) : [],
          sequence: entries.length });
      }
      this.ready = true;
      this.changed();
    });
  }
  async toggle(food: FoodSearchProduct) {
    await this.enqueue(async () => {
      if (!this.ready || this.stopped) return;
      const key = favoriteKey(food);
      const exists = this.favorites.some((value) => favoriteKey(value) === key);
      if (!exists && this.favorites.length >= 300) throw new Error(tx('المفضلة ممتلئة. احذف منتجًا قبل إضافة منتج جديد.'));
      const entry: FavoriteEntry = {
        key, revision: this.document.entries.find((value) => value.key === key)?.revision ?? 0,
        food: exists ? null : food,
      };
      const sequence = this.document.sequence + 1;
      await this.persist(this.userId ? {
        ...this.document, sequence,
        pending: [...this.document.pending.filter((value) => value.key !== key), { ...entry, operation: sequence }],
      } : { ...this.document, sequence,
        entries: [...this.document.entries.filter((value) => value.key !== key), entry] });
    });
  }
  async addFromBackup(foods: FoodSearchProduct[]) {
    if (!this.ready || this.stopped) throw new Error('Favorites are not ready.');
    let added = 0;
    const unique = [...new Map(foods.map((food) => [favoriteKey(food), food])).values()];
    for (const food of unique) {
      if (this.favorites.some((value) => favoriteKey(value) === favoriteKey(food))) continue;
      if (this.favorites.length >= 300) break;
      await this.toggle(food);
      added += 1;
    }
    return added;
  }
  private statusCode(error: unknown): number | null {
    if (!error || typeof error !== 'object') return null;
    const value = error as { status?: unknown; statusCode?: unknown; response?: { status?: unknown } };
    const status = [value.status, value.statusCode, value.response?.status]
      .find((item) => typeof item === 'number' && Number.isInteger(item));
    return typeof status === 'number' ? status : null;
  }
  private async sendBatch(entries: Pending[]): Promise<{ entries: FavoritesSyncResponse['entries'] | null; accepted: number[]; rejected: number[] }> {
    const upload = entries.map(({ operation: _, ...entry }) => ({
      ...entry, food: entry.food ? {
        ...entry.food, image: entry.food.image?.startsWith('https://') ? entry.food.image : undefined,
      } : null,
    }));
    try {
      const response = await this.send(upload);
      return { entries: response.entries, accepted: entries.map((entry) => entry.operation), rejected: [] };
    } catch (error) {
      if (this.statusCode(error) !== 400) throw error;
      if (entries.length === 1) {
        return { entries: null, accepted: [], rejected: [entries[0].operation] };
      }
      const midpoint = Math.ceil(entries.length / 2);
      const left = await this.sendBatch(entries.slice(0, midpoint));
      const right = await this.sendBatch(entries.slice(midpoint));
      return {
        entries: right.entries ?? left.entries,
        accepted: [...left.accepted, ...right.accepted],
        rejected: [...left.rejected, ...right.rejected],
      };
    }
  }
  private async applyResponse(sent: Pending[], response: FavoritesSyncResponse['entries']) {
    await this.enqueue(async () => {
      const acknowledged = new Set(sent.map((entry) => entry.operation));
      const revisions = new Map(response.map((entry) => [entry.key, entry.revision]));
      const sentKeys = new Set(sent.map((entry) => entry.key));
      const pending = this.document.pending.filter((entry) => !acknowledged.has(entry.operation))
        .map((entry) => sentKeys.has(entry.key) ? {
          ...entry, revision: revisions.get(entry.key) ?? entry.revision,
        } : entry);
      await this.persist({ ...this.document, entries: response, pending });
    });
  }
  async sync(retryBlocked = false) {
    if (!this.syncEnabled || !this.userId || !this.ready || this.syncing || this.stopped) return;
    if (retryBlocked) this.blockedOperations.clear();
    this.syncing = true;
    this.status = 'syncing';
    this.changed();
    try {
      await this.writes;
      let pending = this.document.pending.filter((entry) => !this.blockedOperations.has(entry.operation));
      let appliedServerSnapshot = false;
      for (let offset = 0; offset < pending.length; offset += 300) {
        if (this.stopped) return;
        const batch = pending.slice(offset, offset + 300);
        const result = await this.sendBatch(batch);
        if (this.stopped) return;
        for (const operation of result.rejected) this.blockedOperations.add(operation);
        if (result.entries) {
          await this.applyResponse(
            batch.filter((entry) => result.accepted.includes(entry.operation)),
            result.entries,
          );
          appliedServerSnapshot = true;
        }
      }
      if (!appliedServerSnapshot && Date.now() - this.lastEmptyPullAt >= this.emptyPullIntervalMs) {
        this.lastEmptyPullAt = Date.now();
        const response = await this.send([]);
        if (this.stopped) return;
        await this.applyResponse([], response.entries);
      }
      pending = this.document.pending;
      this.status = pending.some((entry) => this.blockedOperations.has(entry.operation))
        ? 'error'
        : pending.length ? 'syncing' : 'synced';
    } catch {
      if (!this.stopped) this.status = 'error';
    } finally {
      this.syncing = false;
      if (!this.stopped) this.changed();
    }
  }
}
