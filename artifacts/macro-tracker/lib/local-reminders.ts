import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { tx } from '@/lib/i18n';

export const LOCAL_REMINDERS_KEY = 'macro-local-reminders-v1';
export const LOCAL_REMINDER_CHANNEL = 'personal-reminders';
export const MAX_LOCAL_REMINDERS = 10;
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
  intervalHours: ReminderInterval;
  enabled: boolean;
  notificationId: string | null;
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
    && typeof reminder.intervalHours === 'number' && REMINDER_INTERVAL_HOURS.includes(reminder.intervalHours as ReminderInterval)
    && typeof reminder.enabled === 'boolean'
    && (typeof reminder.notificationId === 'string' || reminder.notificationId === null);
}

function isStoredReminder(value: unknown): value is LocalReminder {
  return isReminder(value) && (!value.enabled || typeof value.notificationId === 'string');
}

export async function loadLocalReminders(): Promise<LocalReminder[]> {
  try {
    const stored = await AsyncStorage.getItem(LOCAL_REMINDERS_KEY);
    if (stored === null) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed) || parsed.length > MAX_LOCAL_REMINDERS || !parsed.every(isStoredReminder)) {
      throw new Error('Invalid local reminder data');
    }
    return parsed;
  } catch {
    throw new LocalReminderError('storage', tx('تعذر قراءة التذكيرات المحفوظة. أعد فتح الصفحة وحاول مجددًا.'));
  }
}

export async function saveLocalReminders(reminders: LocalReminder[]): Promise<void> {
  try {
    await AsyncStorage.setItem(LOCAL_REMINDERS_KEY, JSON.stringify(reminders));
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

export async function scheduleLocalReminder(reminder: LocalReminder): Promise<string> {
  if (!isReminder(reminder) || !reminder.enabled) {
    throw new LocalReminderError('invalid', tx('بيانات التذكير غير صالحة.'));
  }

  await ensureLocalReminderPermission();
  const channelId = Platform.OS === 'android' ? LOCAL_REMINDER_CHANNEL : undefined;
  const trigger: Notifications.SchedulableNotificationTriggerInput = reminder.frequency === 'daily'
    ? {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: reminder.hour,
        minute: reminder.minute,
        ...(channelId ? { channelId } : {}),
      }
    : {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: reminder.intervalHours * 60 * 60,
        repeats: true,
        ...(channelId ? { channelId } : {}),
      };

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: reminder.title,
        body: reminder.body,
        sound: 'default',
        data: { kind: 'personal_reminder', reminderId: reminder.id },
      },
      trigger,
    });
  } catch {
    throw new LocalReminderError('invalid', tx('تعذر جدولة التذكير. تحقق من إذن الإشعارات وحاول مجددًا.'));
  }
}

export async function reconcileLocalReminderSchedules(reminders: LocalReminder[]) {
  if (Platform.OS === 'web') return { reminders, restored: 0 };
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return { reminders, restored: 0 };

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const scheduledIds = new Set(scheduled.map((request) => request.identifier));
  let restored = 0;
  const next = await Promise.all(reminders.map(async (reminder) => {
    if (!reminder.enabled || (reminder.notificationId && scheduledIds.has(reminder.notificationId))) return reminder;
    try {
      const notificationId = await scheduleLocalReminder({ ...reminder, notificationId: null });
      restored += 1;
      return { ...reminder, notificationId };
    } catch {
      return reminder;
    }
  }));
  if (restored > 0) await saveLocalReminders(next);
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
    scheduledCount: scheduled.filter((request) =>
      request.content.data?.kind === 'personal_reminder' && request.content.data?.reminderId !== 'test',
    ).length,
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

export async function cancelLocalReminder(notificationId: string | null): Promise<void> {
  if (!notificationId || Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(notificationId);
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
