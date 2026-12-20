export const FASTING_CLOCK_KEY = 'macro-fasting-clock-v1';

export type FastingClock = {
  startedAt: number;
  endsAt: number;
  fastingHours: number;
  eatingHours: number;
  notificationId?: string;
  finishedAt?: number;
};

export function parseFastingClock(value: string | null): FastingClock | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<FastingClock>;
    if (
      !Number.isFinite(parsed.startedAt) ||
      !Number.isFinite(parsed.endsAt) ||
      !Number.isInteger(parsed.fastingHours) ||
      !Number.isInteger(parsed.eatingHours) ||
      (parsed.fastingHours ?? 0) < 1 ||
      (parsed.fastingHours ?? 0) > 23 ||
      (parsed.eatingHours ?? 0) < 1 ||
      (parsed.eatingHours ?? 0) > 23 ||
      parsed.endsAt! <= parsed.startedAt!
    ) return null;
    return {
      startedAt: parsed.startedAt!,
      endsAt: parsed.endsAt!,
      fastingHours: parsed.fastingHours!,
      eatingHours: parsed.eatingHours!,
      ...(typeof parsed.notificationId === 'string' ? { notificationId: parsed.notificationId } : {}),
      ...(Number.isFinite(parsed.finishedAt) ? { finishedAt: parsed.finishedAt } : {}),
    };
  } catch {
    return null;
  }
}

export function formatClockDuration(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export function fastingProgress(clock: FastingClock, now: number) {
  const duration = clock.endsAt - clock.startedAt;
  return duration > 0 ? Math.max(0, Math.min(1, (now - clock.startedAt) / duration)) : 0;
}
