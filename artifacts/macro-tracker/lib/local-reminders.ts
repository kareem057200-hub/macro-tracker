import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { tx } from '@/lib/i18n';
import {
  intervalReminderTimes,
  localReminderNotificationIds,
  orphanLocalReminderNotificationIds,
} from '@/lib/reminder-schedule';
export { formatLocalReminderTime, parseLocalReminderTime } from '@/lib/reminder-schedule';

export const LOCAL_REMINDERS_KEY = 'macro-local-reminders-v1';
export const LOCAL_REMINDER_CHANNEL = 'personal-reminders';
export const MAX_LOCAL_REMINDERS = 10;
export const MAX_SCHEDULED_LOCAL_NOTIFICATIONS = 60;
export const REMINDER_INTERVAL_HOURS = [1, 2, 3, 4, 6] as const;

export type ReminderFrequency = 'daily' | 'interval';
export type ReminderInterval = typeof REMINDER_INTERVAL_HOURS[number];
export type LocalReminder = {
  id: string;
  title: string;
  body: string;
  frequency: ReminderFrequency;
  hour: number;
  minute: number;
  endHour: number;
  endMinute: number;
  intervalHours: ReminderInterval;
  enabled: boolean;
  notificationId: string | null;
  notificationIds: string[];
  scheduleVersion: 1 | 2;
};

export type ReminderErrorCode = 'unsupported' | 'settings' | 'denied' | 'invalid' | 'storage';
export type LocalReminderDiagnostics = {
  supported: boolean;
  permissionGranted: boolean;
  canAskAgain: boolean;
  scheduledCount: number;
  androidChannelBlocked: boolean;
};

export class LocalReminderError extends Error {
  constructor(readonly code: ReminderErrorCode, message: string) {
    super(message);
    this.name = 'LocalReminderError';
  }
}

function isReminder(value: unknown): value is LocalReminder {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const reminder = value as Record<string, unknown>;
  return typeof reminder.id === 'string'
    && typeof reminder.title === 'string' && reminder.title.length > 0 && reminder.title.length <= 48
    && typeof reminder.body === 'string' && reminder.body.length > 0 && reminder.body.length <= 140
    && (reminder.frequency === 'daily' || reminder.frequency === 'interval')
    && typeof reminder.hour === 'number' && Number.isInteger(reminder.hour) && reminder.hour >= 0 && reminder.hour <= 23
    && typeof reminder.minute === 'number' && Number.isInteger(reminder.minute) && reminder.minute >= 0 && reminder.minute <= 59
    && (reminder.endHour === undefined || (typeof reminder.endHour === 'number' && Number.isInteger(reminder.endHour) && reminder.endHour >= 0 && reminder.endHour <= 23))
    && (reminder.endMinute === undefined || (typeof reminder.endMinute === 'number' && Number.isInteger(reminder.endMinute) && reminder.endMinute >= 0 && reminder.endMinute <= 59))
    && typeof reminder.intervalHours === 'number' && REMINDER_INTERVAL_HOURS.includes(reminder.intervalHours as ReminderInterval)
    && typeof reminder.enabled === 'boolean'
    && (typeof reminder.notificationId === 'string' || reminder.notificationId === null)
    && (reminder.notificationIds === undefined || (Array.isArray(reminder.notificationIds) && reminder.notificationIds.every((id) => typeof id === 'string')))
    && (reminder.scheduleVersion === undefined || reminder.scheduleVersion === 1 || reminder.scheduleVersion === 2);
}

function normalizeReminder(value: Record<string, unknown>): LocalReminder {
  const notificationIds = Array.isArray(value.notificationIds)
    ? value.notificationIds.filter((id): id is string => typeof id === 'string')
    : typeof value.notificationId === 'string' ? [value.notificationId] : [];
  return {
    ...value,
    endHour: typeof value.endHour === 'number' ? value.endHour : 22,
    endMinute: typeof value.endMinute === 'number' ? value.endMinute : 0,
    notificationId: typeof value.notificationId === 'string' ? value.notificationId : null,
    notificationIds,
    scheduleVersion: value.scheduleVersion === 2 ? 2 : 1,
  } as LocalReminder;
}

export async function loadLocalReminders(storageKey = LOCAL_REMINDERS_KEY): Promise<LocalReminder[]> {
  try {
    const stored = await AsyncStorage.getItem(storageKey);
    if (stored === null) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed) || parsed.length > MAX_LOCAL_REMINDERS || !parsed.every(isReminder)) {
      throw new Error('Invalid local reminder data');
    }
    return parsed.map((reminder) => normalizeReminder(reminder as Record<string, unknown>));
  } catch {
    throw new LocalReminderError('storage', tx('تعذر قراءة التذكيرات المحفوظة. أعد فتح الصفحة وحاول مجددًا.'));
  }
}

export async function saveLocalReminders(reminders: LocalReminder[], storageKey = LOCAL_REMINDERS_KEY): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey, JSON.stringify(reminders));
  } catch {
    throw new LocalReminderError('storage', tx('تعذر حفظ التذكيرات على هذا الجهاز. تحقق من مساحة التخزين وحاول مجددًا.'));
  }
}

export async function ensureLocalReminderPermission(): Promise<void> {
  if (Platform.OS === 'web') {
    throw new LocalReminderError('unsupported', tx('التذكيرات تعمل من التطبيق المثبت على الهاتف، وليس من معاينة الويب.'));
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(LOCAL_REMINDER_CHANNEL, {
      name: tx('تذكيرات شخصية'),
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 100, 200],
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return;
  if (!current.canAskAgain) {
    throw new LocalReminderError('settings', tx('إذن الإشعارات مرفوض. افتح إعدادات الهاتف وفعّله للتذكيرات.'));
  }

  const requested = await Notifications.requestPermissionsAsync();
  if (!requested.granted) {
    throw new LocalReminderError('denied', tx('لم يتم منح إذن الإشعارات؛ لم يُحفظ التذكير.'));
  }
}

export async function scheduleLocalReminder(reminder: LocalReminder): Promise<string[]> {
  if (!isReminder(reminder) || !reminder.enabled) {
    throw new LocalReminderError('invalid', tx('بيانات التذكير غير صالحة.'));
  }

  await ensureLocalReminderPermission();
  const times = reminder.frequency === 'daily'
    ? [{ hour: reminder.hour, minute: reminder.minute }]
    : intervalReminderTimes(
      { hour: reminder.hour, minute: reminder.minute },
      { hour: reminder.endHour, minute: reminder.endMinute },
      reminder.intervalHours,
    );
  if (!times.length) {
    throw new LocalReminderError('invalid', tx('حدد وقت بداية ونهاية مختلفين لنافذة التذكير.'));
  }
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  if (scheduled.length + times.length > MAX_SCHEDULED_LOCAL_NOTIFICATIONS) {
    throw new LocalReminderError('settings', tx('عدد الإشعارات المجدولة على الجهاز مرتفع. قلّل تكرار التنبيهات أو احذف تذكيرًا.'));
  }
  const channelId = Platform.OS === 'android' ? LOCAL_REMINDER_CHANNEL : undefined;
  const notificationIds: string[] = [];
  try {
    for (const time of times) {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: reminder.title,
          body: reminder.body,
          sound: 'default',
          data: { kind: 'personal_reminder', reminderId: reminder.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: time.hour,
          minute: time.minute,
          ...(channelId ? { channelId } : {}),
        },
      });
      notificationIds.push(notificationId);
    }
    return notificationIds;
  } catch {
    await Promise.all(notificationIds.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
    throw new LocalReminderError('invalid', tx('تعذر جدولة التذكير. تحقق من إذن الإشعارات وحاول مجددًا.'));
  }
}

export async function reconcileLocalReminderSchedules(reminders: LocalReminder[], storageKey = LOCAL_REMINDERS_KEY) {
  if (Platform.OS === 'web') return { reminders, restored: 0 };
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return { reminders, restored: 0 };

  let scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const ownedIds = new Set(reminders.flatMap((reminder) => localReminderNotificationIds(reminder)));
  const orphanedIds = orphanLocalReminderNotificationIds(scheduled, ownedIds);
  if (orphanedIds.length) {
    await cancelLocalReminder(orphanedIds);
    scheduled = await Notifications.getAllScheduledNotificationsAsync();
  }
  let scheduledIds = new Set(scheduled.map((request) => request.identifier));
  let restored = 0;
  let changed = orphanedIds.length > 0;
  const next: LocalReminder[] = [];
  for (const reminder of reminders) {
    if (!reminder.enabled) {
      next.push(reminder);
      continue;
    }
    const ids = localReminderNotificationIds(reminder);
    const allSchedulesExist = ids.length > 0 && ids.every((id) => scheduledIds.has(id));
    const scheduleIsCurrent = reminder.scheduleVersion === 2 || reminder.frequency === 'daily';
    if (allSchedulesExist && scheduleIsCurrent) {
      next.push(reminder);
      continue;
    }
    if (ids.length) await cancelLocalReminder(ids);
    try {
      const notificationIds = await scheduleLocalReminder({
        ...reminder,
        notificationId: null,
        notificationIds: [],
        scheduleVersion: 2,
      });
      restored += 1;
      changed = true;
      next.push({ ...reminder, notificationId: notificationIds[0] ?? null, notificationIds, scheduleVersion: 2 });
    } catch {
      changed = true;
      next.push({ ...reminder, notificationId: null, notificationIds: [], scheduleVersion: 2 });
    }
    scheduledIds = new Set((await Notifications.getAllScheduledNotificationsAsync()).map((request) => request.identifier));
  }
  if (changed) await saveLocalReminders(next, storageKey);
  return { reminders: next, restored };
}

export async function getLocalReminderDiagnostics(): Promise<LocalReminderDiagnostics> {
  if (Platform.OS === 'web') {
    return { supported: false, permissionGranted: false, canAskAgain: false, scheduledCount: 0, androidChannelBlocked: false };
  }
  const permission = await Notifications.getPermissionsAsync();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const channel = Platform.OS === 'android'
    ? await Notifications.getNotificationChannelAsync(LOCAL_REMINDER_CHANNEL)
    : null;
  return {
    supported: true,
    permissionGranted: permission.granted,
    canAskAgain: permission.canAskAgain,
    scheduledCount: new Set(scheduled
      .filter((request) => request.content.data?.kind === 'personal_reminder' && request.content.data?.reminderId !== 'test')
      .map((request) => request.content.data?.reminderId)
      .filter((id): id is string => typeof id === 'string')).size,
    androidChannelBlocked: channel?.importance === Notifications.AndroidImportance.NONE,
  };
}

export async function scheduleLocalReminderTest(): Promise<string> {
  await ensureLocalReminderPermission();
  const channelId = Platform.OS === 'android' ? LOCAL_REMINDER_CHANNEL : undefined;
  return Notifications.scheduleNotificationAsync({
    content: {
      title: tx('اختبار إشعارات التذكير'),
      body: tx('إذا ظهر هذا الإشعار، فإشعارات التطبيق تعمل على هذا الجهاز.'),
      sound: 'default',
      data: { kind: 'personal_reminder', reminderId: 'test' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 10,
      repeats: false,
      ...(channelId ? { channelId } : {}),
    },
  });
}

export async function cancelLocalReminder(notificationId: string | string[] | null): Promise<void> {
  if (!notificationId || Platform.OS === 'web') return;
  const ids = Array.isArray(notificationId) ? notificationId : [notificationId];
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
}

export async function cancelAllPersonalReminderNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const ids = scheduled
    .filter((request) => request.content.data?.kind === 'personal_reminder')
    .map((request) => request.identifier);
  await cancelLocalReminder(ids);
}

export function createLocalReminderId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function parseLocalReminderTime(value: string): { hour: number; minute: number } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

export function formatLocalReminderTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
