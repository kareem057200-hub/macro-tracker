export const MAX_REST_CLOCK_MS = 30 * 60 * 1000;

export type RestClockStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export function workoutRestClockKey(workoutId: string): string {
  return `macro-tracker:workout-rest-clock:${encodeURIComponent(workoutId)}`;
}

export function parseRestClockEnd(raw: string | null, now = Date.now()): number | null {
  if (!raw || !/^\d{10,16}$/.test(raw)) return null;
  const endsAt = Number(raw);
  if (!Number.isSafeInteger(endsAt) || endsAt <= now || endsAt - now > MAX_REST_CLOCK_MS + 5000) return null;
  return endsAt;
}

export async function saveRestClock(
  storage: RestClockStorage,
  workoutId: string,
  endsAt: number,
  now = Date.now(),
): Promise<void> {
  if (!Number.isSafeInteger(endsAt) || endsAt <= now || endsAt - now > MAX_REST_CLOCK_MS + 5000) {
    await clearRestClock(storage, workoutId);
    return;
  }
  await storage.setItem(workoutRestClockKey(workoutId), String(endsAt));
}

export async function loadRestClock(
  storage: RestClockStorage,
  workoutId: string,
  now = Date.now(),
): Promise<number | null> {
  const key = workoutRestClockKey(workoutId);
  const raw = await storage.getItem(key);
  const endsAt = parseRestClockEnd(raw, now);
  if (raw !== null && endsAt === null) await storage.removeItem(key);
  return endsAt;
}

export async function clearRestClock(storage: RestClockStorage, workoutId: string): Promise<void> {
  await storage.removeItem(workoutRestClockKey(workoutId));
}
