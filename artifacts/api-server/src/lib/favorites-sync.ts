import type { FavoriteEntry } from "@workspace/api-zod";

/**
 * Revision 0 means a new item/local migration. Tombstones never expire:
 * an old device's migration/add cannot resurrect a removed item.
 * Concurrent deletion wins over additions. Re-adding requires observing
 * the tombstone's revision first. No client clock is trusted.
 */
export function reconcileFavorites(current: FavoriteEntry[], incoming: FavoriteEntry[]): FavoriteEntry[] {
  const result = new Map(current.map((entry) => [entry.key, entry]));
  for (const entry of incoming) {
    const previous = result.get(entry.key);
    if (entry.food !== null && entry.revision !== (previous?.revision ?? 0)) continue;
    if (entry.food === null && previous?.food === null) continue;
    // The client caps new local additions at 300. Preserve the union when
    // independently populated devices migrate; never silently drop favorites.
    result.set(entry.key, { ...entry, revision: (previous?.revision ?? 0) + 1 });
  }
  return [...result.values()];
}
