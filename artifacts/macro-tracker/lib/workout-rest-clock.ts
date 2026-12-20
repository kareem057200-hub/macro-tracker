export const MAX_REST_CLOCK_MS = 30 * 60 * 1000;

export type RestClockStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export function workoutRestClockKey(workoutId: string): string {
  return `macro-tracker:workout-rest-clock:${encodeURIComponent(workoutId)}`;
}

export function workoutRestClockDetailsKey(workoutId: string): string {
  return `${workoutRestClockKey(workoutId)}:details`;
}

export type RestClockDetails = {
  startedAt: number;
  exerciseName?: string;
  nextSetNumber?: number;
};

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
  details?: RestClockDetails,
): Promise<void> {
  if (!Number.isSafeInteger(endsAt) || endsAt <= now || endsAt - now > MAX_REST_CLOCK_MS + 5000) {
    await clearRestClock(storage, workoutId);
    return;
  }
  await storage.setItem(workoutRestClockKey(workoutId), String(endsAt));
  const detailsKey = workoutRestClockDetailsKey(workoutId);
  if (
    details
    && Number.isSafeInteger(details.startedAt)
    && details.startedAt <= endsAt
    && endsAt - details.startedAt <= MAX_REST_CLOCK_MS + 5000
  ) {
    await storage.setItem(detailsKey, JSON.stringify({
      startedAt: details.startedAt,
      ...(typeof details.exerciseName === 'string' ? { exerciseName: details.exerciseName.slice(0, 100) } : {}),
      ...(Number.isInteger(details.nextSetNumber) && details.nextSetNumber! >= 1 && details.nextSetNumber! <= 100
        ? { nextSetNumber: details.nextSetNumber }
        : {}),
    }));
  } else {
    await storage.removeItem(detailsKey);
  }
}

export async function loadRestClock(
  storage: RestClockStorage,
  workoutId: string,
  now = Date.now(),
): Promise<number | null> {
  const key = workoutRestClockKey(workoutId);
  const raw = await storage.getItem(key);
  const endsAt = parseRestClockEnd(raw, now);
  if (raw !== null && endsAt === null) {
    await storage.removeItem(key);
    await storage.removeItem(workoutRestClockDetailsKey(workoutId));
  }
  return endsAt;
}

export async function loadRestClockDetails(
  storage: RestClockStorage,
  workoutId: string,
  endsAt: number,
): Promise<RestClockDetails | null> {
  const key = workoutRestClockDetailsKey(workoutId);
  const raw = await storage.getItem(key);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<RestClockDetails>;
    if (
      !Number.isSafeInteger(value.startedAt)
      || value.startedAt! > endsAt
      || endsAt - value.startedAt! > MAX_REST_CLOCK_MS + 5000
      || (value.exerciseName !== undefined && (typeof value.exerciseName !== 'string' || value.exerciseName.length > 100))
      || (value.nextSetNumber !== undefined && (!Number.isInteger(value.nextSetNumber) || value.nextSetNumber < 1 || value.nextSetNumber > 100))
    ) {
      await storage.removeItem(key);
      return null;
    }
    return value as RestClockDetails;
  } catch {
    await storage.removeItem(key);
    return null;
  }
}

export async function clearRestClock(storage: RestClockStorage, workoutId: string): Promise<void> {
  await storage.removeItem(workoutRestClockKey(workoutId));
  await storage.removeItem(workoutRestClockDetailsKey(workoutId));
}
