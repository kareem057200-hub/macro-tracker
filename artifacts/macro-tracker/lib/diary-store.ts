// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};
// Three-way reconciliation: unchanged stale data never overwrites the server.
// Arrays are records, not sets to union. Absence after observation is a deletion.
export type Snapshot = Record<string, any>;
const collections: Record<string, string> = {
  entries: 'id', customFoods: 'id', weightLogs: 'date', bodyLogs: 'date',
  workoutPlans: 'id', workoutSessions: 'id',
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
// Import is a copy of missing records, never an edit to an account record.
// Existing values (including zero water and default goals) remain authoritative.
export function importGuestDiary(account: Snapshot, guest: Snapshot): Snapshot {
  const next: Snapshot = { ...account };
  for (const [key, field] of Object.entries(collections)) {
    const current = account[key] ?? [];
    const existing = new Set(current.map((item: any) => item[field]));
    const removed = new Set(account._deleted?.[key] ?? []);
    const additions = (guest[key] ?? []).filter((item: any) => {
      const id = item[field];
      if (existing.has(id) || removed.has(id)) return false;
      existing.add(id);
      return true;
    });
    next[key] = [...current, ...additions];
  }
  next.waterLogs = { ...(guest.waterLogs ?? {}), ...(account.waterLogs ?? {}) };
  // Profile, goals and active workout are settings/state, not missing records.
  // Keep them unchanged; users can edit them separately after import.
  return next;
}

function mergeWorkoutFields(base: Snapshot, local: Snapshot, remote: Snapshot, nestedKey: string): Snapshot {
  const next: Snapshot = { ...remote };
  const keys = new Set([...Object.keys(base ?? {}), ...Object.keys(local ?? {}), ...Object.keys(remote ?? {})]);
  for (const key of keys) {
    if (key === nestedKey) continue;
    const before = base?.[key], here = local?.[key], there = remote?.[key];
    next[key] = same(here, before) ? there : same(there, before) ? here : there;
  }
  return next;
}

function mergeWorkoutRecords(
  baseItems: Snapshot[] = [],
  localItems: Snapshot[] = [],
  remoteItems: Snapshot[] = [],
  mergeRecord: (base: Snapshot, local: Snapshot, remote: Snapshot) => Snapshot,
): Snapshot[] {
  const base = new Map(baseItems.map((item) => [item.id, item]));
  const local = new Map(localItems.map((item) => [item.id, item]));
  const remote = new Map(remoteItems.map((item) => [item.id, item]));
  const result: Snapshot[] = [];
  for (const id of new Set([...remote.keys(), ...local.keys(), ...base.keys()])) {
    const before = base.get(id), here = local.get(id), there = remote.get(id);
    if (!before) {
      const value = there ?? here;
      if (value) result.push(value);
      continue;
    }
    // A removed exercise or set must not be restored by an older device.
    if (!here || !there) continue;
    if (same(here, before)) result.push(there);
    else if (same(there, before)) result.push(here);
    else result.push(mergeRecord(before, here, there));
  }
  return result;
}

function mergeWorkoutSet(base: Snapshot, local: Snapshot, remote: Snapshot): Snapshot {
  return mergeWorkoutFields(base, local, remote, '');
}

function mergeWorkoutExercise(base: Snapshot, local: Snapshot, remote: Snapshot): Snapshot {
  const next = mergeWorkoutFields(base, local, remote, 'sets');
  next.sets = mergeWorkoutRecords(base.sets, local.sets, remote.sets, mergeWorkoutSet);
  return next;
}

function mergeWorkout(base: Snapshot, local: Snapshot, remote: Snapshot): Snapshot {
  const next = mergeWorkoutFields(base, local, remote, 'exercises');
  next.exercises = mergeWorkoutRecords(base.exercises, local.exercises, remote.exercises, mergeWorkoutExercise);
  return next;
}

function hasWorkoutRecordConflict(
  base: Snapshot | null | undefined,
  local: Snapshot | null | undefined,
  remote: Snapshot | null | undefined,
): boolean {
  if (same(local, base) || same(remote, base) || same(local, remote)) return false;
  if (!base || !local || !remote || base.id !== local.id || base.id !== remote.id) return true;

  const conflictsOutsideExercises = [...new Set([
    ...Object.keys(base), ...Object.keys(local), ...Object.keys(remote),
  ])].some((key) => {
    if (key === 'exercises') return false;
    const before = base[key];
    const localChanged = !same(local[key], before);
    const remoteChanged = !same(remote[key], before);
    return localChanged && remoteChanged && !same(local[key], remote[key]);
  });
  if (conflictsOutsideExercises) return true;

  return hasKeyedRecordConflict(base.exercises, local.exercises, remote.exercises, hasWorkoutExerciseConflict);
}

function hasWorkoutExerciseConflict(base: Snapshot, local: Snapshot, remote: Snapshot): boolean {
  const conflictsOutsideSets = [...new Set([
    ...Object.keys(base), ...Object.keys(local), ...Object.keys(remote),
  ])].some((key) => {
    if (key === 'sets') return false;
    const before = base[key];
    const localChanged = !same(local[key], before);
    const remoteChanged = !same(remote[key], before);
    return localChanged && remoteChanged && !same(local[key], remote[key]);
  });
  return conflictsOutsideSets || hasKeyedRecordConflict(base.sets, local.sets, remote.sets, hasWorkoutSetConflict);
}

function hasWorkoutSetConflict(base: Snapshot, local: Snapshot, remote: Snapshot): boolean {
  return [...new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])].some((key) => {
    const before = base[key];
    const localChanged = !same(local[key], before);
    const remoteChanged = !same(remote[key], before);
    return localChanged && remoteChanged && !same(local[key], remote[key]);
  });
}

function hasKeyedRecordConflict(
  baseItems: Snapshot[] = [],
  localItems: Snapshot[] = [],
  remoteItems: Snapshot[] = [],
  hasRecordConflict: (base: Snapshot, local: Snapshot, remote: Snapshot) => boolean,
): boolean {
  const base = new Map(baseItems.map((item) => [item.id, item]));
  const local = new Map(localItems.map((item) => [item.id, item]));
  const remote = new Map(remoteItems.map((item) => [item.id, item]));
  for (const id of new Set([...base.keys(), ...local.keys(), ...remote.keys()])) {
    const before = base.get(id), here = local.get(id), there = remote.get(id);
    if (!before) {
      if (here && there && !same(here, there)) return true;
      continue;
    }
    const localChanged = !same(here, before);
    const remoteChanged = !same(there, before);
    if (localChanged && remoteChanged && !same(here, there)) {
      if (!here || !there || hasRecordConflict(before, here, there)) return true;
    }
  }
  return false;
}

/** True only when both devices changed the same value in different ways. */
export function hasConcurrentDiaryConflict(base: Snapshot, local: Snapshot, remote: Snapshot): boolean {
  for (const key of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
    if (key === 'waterLogs') continue; // Independent water additions are combined.
    if (collections[key]) {
      if (key === 'workoutSessions') {
        if (hasKeyedRecordConflict(base[key], local[key], remote[key], hasWorkoutRecordConflict)) return true;
      } else {
        const before = new Map((base[key] ?? []).map((item: any) => [item.id ?? item.date, item]));
        const here = new Map((local[key] ?? []).map((item: any) => [item.id ?? item.date, item]));
        const there = new Map((remote[key] ?? []).map((item: any) => [item.id ?? item.date, item]));
        for (const id of new Set([...before.keys(), ...here.keys(), ...there.keys()])) {
          const prior = before.get(id), localValue = here.get(id), remoteValue = there.get(id);
          if (!prior) {
            if (localValue && remoteValue && !same(localValue, remoteValue)) return true;
          } else if (!same(localValue, prior) && !same(remoteValue, prior) && !same(localValue, remoteValue)) {
            return true;
          }
        }
      }
      continue;
    }
    if (key === 'activeWorkout') {
      if (hasWorkoutRecordConflict(base[key], local[key], remote[key])) return true;
      continue;
    }
    const before = base[key];
    if (!same(local[key], before) && !same(remote[key], before) && !same(local[key], remote[key])) return true;
  }
  return false;
}

export function mergeDiary(base: Snapshot, local: Snapshot, remote: Snapshot): Snapshot {
  const next: Snapshot = { ...remote };
  for (const key of Object.keys(local)) {
    if (key.startsWith('_')) continue;
    if (collections[key]) {
      const id = collections[key];
      const index = (items: any[]) => new Map((items ?? []).map((item) => [item[id], item]));
      const b = index(base[key]), l = index(local[key]), r = index(remote[key]);
      const deleted = new Set<string>(remote._deleted?.[key] ?? []);
      const result: any[] = [];
      for (const recordId of new Set([...r.keys(), ...l.keys(), ...b.keys()])) {
        if (deleted.has(recordId)) continue;
        // Delete wins over edits; callers create a new id for an explicit re-add.
        if (b.has(recordId) && (!l.has(recordId) || !r.has(recordId))) continue;
        const value = same(l.get(recordId), b.get(recordId))
          ? r.get(recordId)
          : same(r.get(recordId), b.get(recordId)) ? l.get(recordId)
            : key === 'workoutSessions' && b.has(recordId) && l.has(recordId) && r.has(recordId)
              ? mergeWorkout(b.get(recordId), l.get(recordId), r.get(recordId))
              : r.get(recordId) ?? l.get(recordId);
        if (value !== undefined) result.push(value);
      }
      next[key] = result;
    } else if (key === 'activeWorkout' && base[key] && local[key] && remote[key] &&
      base[key].id === local[key].id && base[key].id === remote[key].id) {
      next[key] = mergeWorkout(base[key], local[key], remote[key]);
    } else if (key === 'waterLogs') {
      const dates = new Set([...Object.keys(local[key] ?? {}), ...Object.keys(remote[key] ?? {})]);
      next[key] = Object.fromEntries([...dates].map((date) => [
        date, Math.max(0, (remote[key]?.[date] ?? 0) + (local[key]?.[date] ?? 0) - (base[key]?.[date] ?? 0)),
      ]));
    } else {
      next[key] = same(local[key], base[key]) ? remote[key]
        : same(remote[key], base[key]) ? local[key] : remote[key];
    }
  }
  return next;
}

type Storage = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
type Remote = { snapshot: Snapshot | null; updatedAt: string | null };
type Transport = { get(): Promise<Remote>; put(snapshot: Snapshot, version: string | null): Promise<Remote> };
export type SaveStatus = 'loading' | 'saving' | 'saved' | 'error';
export type SyncFailureStage =
  | 'local-save'
  | 'account-read'
  | 'account-data'
  | 'local-backup'
  | 'account-write'
  | 'account-response'
  | 'account-conflict';

export class DiaryStore {
  current: Snapshot;
  base: Snapshot | null = null;
  version: string | null = null;
  ready = false;
  status: SaveStatus = 'loading';
  syncStatus: 'local' | 'syncing' | 'synced' | 'error' = 'local';
  syncFailureStage: SyncFailureStage | null = null;
  notice = '';
  private stopped = false;
  private loadGeneration = 0;
  private loadedSnapshot: Snapshot | null = null;
  private queue: Promise<void> = Promise.resolve();
  private syncing = false;
  private syncAgainRequested = false;
  private changed = 0;
  constructor(
    readonly key: string,
    private storage: Storage,
    initial: Snapshot,
    private validate: (raw: unknown) => Snapshot,
    private transport: Transport | null,
    private notify: () => void,
  ) { this.current = initial; }
  start() { this.stopped = false; }
  stop() { this.stopped = true; this.loadGeneration++; }
  async load() {
    const generation = ++this.loadGeneration;
    this.status = 'loading'; this.notify();
    try {
      const raw = await this.storage.getItem(this.key);
      if (this.stopped || generation !== this.loadGeneration) return;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.format === 2) {
          this.current = this.validate(parsed.current);
          this.base = parsed.base ? this.validate(parsed.base) : null;
          this.version = parsed.version ?? null;
        } else this.current = this.validate(parsed);
      }
      this.loadedSnapshot = JSON.parse(JSON.stringify(this.current));
      this.ready = true; this.status = 'saved'; this.notify();
    } catch {
      if (this.stopped || generation !== this.loadGeneration) return;
      this.status = 'error'; this.ready = false; this.notify();
    }
  }
  update(next: Snapshot) {
    if (this.stopped || !this.ready || same(next, this.current)) return;
    this.current = next; this.changed++;
    if (this.transport) this.syncStatus = 'syncing';
    void this.persist();
  }
  async persist(): Promise<boolean> {
    if (this.stopped || !this.ready) return false;
    const serial = this.changed;
    const raw = JSON.stringify({ format: 2, current: this.current, base: this.base, version: this.version });
    this.status = 'saving'; this.notify();
    let success = false;
    this.queue = this.queue.catch(() => {}).then(async () => {
      try {
        await this.storage.setItem(this.key, raw);
        success = true;
        if (!this.stopped && serial === this.changed) this.status = 'saved';
      } catch {
        if (!this.stopped) this.status = 'error';
      }
      if (!this.stopped) this.notify();
    });
    await this.queue;
    return success;
  }
  async sync() {
    if (!this.transport || this.stopped || !this.ready) return;
    if (this.syncing) {
      this.syncAgainRequested = true;
      return;
    }
    this.syncing = true;
    try {
      // Coalesce concurrent automatic/manual sync triggers into one follow-up
      // pass. A tap during an in-flight request must not be silently discarded.
      for (let cycle = 0; cycle < 2; cycle++) {
        this.syncAgainRequested = false;
        this.syncFailureStage = null;
        this.syncStatus = 'syncing'; this.notify();
        await this.syncOnce();
        if (!this.syncAgainRequested || this.stopped) break;
      }
    } finally {
      this.syncing = false;
      if (!this.stopped) this.notify();
    }
  }
  private async syncOnce() {
    const transport = this.transport;
    if (!transport) return;
    let stage: SyncFailureStage = 'local-save';
    try {
      if (!await this.persist()) throw new Error('Local save failed');
      for (let attempt = 0; attempt < 4; attempt++) {
        stage = 'account-read';
        const remote = await transport.get();
        if (this.stopped) return;
        stage = 'account-response';
        if (!remote || typeof remote !== 'object' || Array.isArray(remote) ||
            !('snapshot' in remote) || !('updatedAt' in remote) ||
            (remote.snapshot !== null && (typeof remote.snapshot !== 'object' || Array.isArray(remote.snapshot))) ||
            (remote.updatedAt !== null && typeof remote.updatedAt !== 'string')) {
          throw new Error('Invalid account response envelope');
        }
        stage = 'account-data';
        const server = remote.snapshot ? this.validate(remote.snapshot) : null;
        if (server && !this.base) {
          // Pre-protocol clients cannot distinguish an offline addition from a
          // remotely deleted record. Preserve the old file, never auto-union it.
          stage = 'local-backup';
          await this.storage.setItem(`${this.key}:before-versioned-sync`, JSON.stringify(this.current));
          if (this.stopped) return;
          this.notice = tx('تم تحميل نسخة الحساب الأحدث. احتُفظ بنسخة الجهاز السابقة منفصلة لحماية المحذوفات؛ لم تُدمج تلقائيًا.');
          // Do not resurrect old offline records. Preserve only fresh edits made
          // after this mount's local load, including while the first GET waited.
          this.current = this.loadedSnapshot
            ? mergeDiary(this.loadedSnapshot, this.current, server)
            : server;
        } else if (server && this.base) {
          if (hasConcurrentDiaryConflict(this.base, this.current, server)) {
            this.notice = tx('دُمجت تغييرات الأجهزة. عند تعديل السجل نفسه في جهازين تُعتمد نسخة الحساب، والحذف له الأولوية.');
          }
          this.current = mergeDiary(this.base, this.current, server);
        }
        this.base = server;
        this.version = remote.updatedAt;
        this.changed++; this.notify();
        stage = 'local-save';
        if (!await this.persist()) throw new Error('Local save failed');
        const sent = this.current;
        if (server && same(sent, server)) {
          this.syncStatus = 'synced';
          this.syncFailureStage = null;
          return;
        }
        try {
          stage = 'account-write';
          const result = await transport.put(sent, this.version);
          if (this.stopped) return;
          stage = 'account-response';
          const accepted = this.validate(result.snapshot);
          this.current = mergeDiary(sent, this.current, accepted);
          this.base = accepted; this.version = result.updatedAt;
          this.changed++; this.notify();
          stage = 'local-save';
          if (!await this.persist()) throw new Error('Local save failed');
          this.syncStatus = same(this.current, accepted) ? 'synced' : 'syncing';
          this.syncFailureStage = null;
          return;
        } catch (error) {
          if ((error as { status?: number }).status !== 409) throw error;
          stage = 'account-conflict';
        }
      }
      stage = 'account-conflict';
      throw new Error('Concurrent changes; retry later');
    } catch {
      if (!this.stopped) {
        this.syncStatus = 'error';
        this.syncFailureStage = stage;
      }
    }
  }
}
