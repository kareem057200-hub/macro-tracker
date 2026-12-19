export type ReminderTime = { hour: number; minute: number };

const VALID_INTERVALS = [1, 2, 3, 4, 6] as const;

export function parseLocalReminderTime(value: string): ReminderTime | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

export function formatLocalReminderTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function intervalReminderTimes(
  start: ReminderTime,
  end: ReminderTime,
  intervalHours: number,
): ReminderTime[] {
  if (!VALID_INTERVALS.includes(intervalHours as (typeof VALID_INTERVALS)[number])) return [];
  const startMinutes = start.hour * 60 + start.minute;
  const endMinutes = end.hour * 60 + end.minute;
  if (startMinutes === endMinutes) return [];
  const endOnTimeline = endMinutes > startMinutes ? endMinutes : endMinutes + 24 * 60;
  const interval = intervalHours * 60;
  const times: ReminderTime[] = [];
  for (let value = startMinutes; value <= endOnTimeline; value += interval) {
    const minutesInDay = value % (24 * 60);
    times.push({ hour: Math.floor(minutesInDay / 60), minute: minutesInDay % 60 });
  }
  return times;
}

export function localReminderNotificationIds(value: {
  notificationId?: unknown;
  notificationIds?: unknown;
}): string[] {
  const ids = Array.isArray(value.notificationIds)
    ? value.notificationIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  if (typeof value.notificationId === 'string' && value.notificationId.length > 0) ids.push(value.notificationId);
  return [...new Set(ids)];
}

export function orphanLocalReminderNotificationIds(
  scheduled: Array<{ identifier: string; content: { data?: Record<string, unknown> | null } }>,
  ownedIds: Iterable<string>,
): string[] {
  const owned = new Set(ownedIds);
  return scheduled
    .filter((request) => request.content.data?.kind === 'personal_reminder'
      && request.content.data?.reminderId !== 'test'
      && !owned.has(request.identifier))
    .map((request) => request.identifier);
}
