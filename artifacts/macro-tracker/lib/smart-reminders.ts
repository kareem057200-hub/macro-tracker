import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { tx, txArray } from '@/lib/i18n';
import { buildSmartReminderPlan, type SmartReminderKind } from '@/lib/smart-reminder-copy';
import {
  ensureLocalReminderPermission,
  LocalReminderError,
  MAX_SCHEDULED_LOCAL_NOTIFICATIONS,
} from '@/lib/local-reminders';

export const SMART_REMINDER_PREFERENCES_KEY = 'macro-smart-reminders-v1';

// Keep the authored Arabic copy in the translation audit as well as the runtime lookup.
export const SMART_REMINDER_COPY_KEYS = txArray([
  'وقت وجبتك', 'إذا حان وقت وجبتك، سجّلها بهدوء عشان تتابع يومك.',
  'تذكير لطيف بالوجبة', 'خذ لحظة لوجبتك وسجّلها متى ما ناسبك.',
  'متابعة يومك', 'وجبتك القادمة فرصة بسيطة لمتابعة هدفك.',
  'كيف يومك؟', 'إذا أكلت، سجّل وجبتك عشان تبقى صورتك اليومية واضحة.',
  'تذكير الوجبات', 'سجّل وجبتك عندما يناسبك، خطوة بخطوة.',
  'خطوة هادئة', 'تسجيل الوجبة يساعدك تراجع يومك بدون ضغط.',
  'وقت الماء', 'إذا احتجت، خذ استراحة قصيرة واشرب ماء حسب حاجتك.',
  'تذكير بالماء', 'تذكير بسيط بالماء؛ اشرب حسب احتياجك.',
  'استراحة قصيرة', 'خذ استراحة واشرب ماء إذا كان هذا مناسبًا لك.',
  'كيف شربك للماء؟', 'يمكنك تسجيل كوب ماء الآن إذا رغبت.',
  'تذكير لطيف', 'الماء متاح متى ما احتجت؛ سجّل الكمية إذا أحببت.',
  'استراحة ماء', 'لحظة بسيطة للماء، حسب حاجتك وجدولك.',
  'هدف البروتين', 'راجع ما تبقى من هدف البروتين واختر ما يناسبك.',
  'متابعة البروتين', 'إذا كان هدفك لم يكتمل، سجّل وجبتك القادمة لمتابعة البروتين.',
  'خطوة نحو هدفك', 'تحقق من هدف البروتين اليوم، بدون ضغط أو استعجال.',
  'تذكير البروتين', 'راجع تسجيلك اليومي؛ قد تكون قريبًا من هدف البروتين.',
  'كيف وصلت لهدفك؟', 'إذا رغبت، راجع البروتين المسجّل لبقية اليوم.',
  'متابعة هادئة', 'هدف البروتين مجرد متابعة؛ سجّل ما تناولته عندما يناسبك.',
]);

export type SmartReminderPreferences = {
  enabled: boolean;
  notificationIds: string[];
  scheduledOnDate: string | null;
  proteinGoalReachedOnSchedule: boolean | null;
  ramadanModeOnSchedule: boolean | null;
  lastMessageIds: Partial<Record<SmartReminderKind, string>>;
};

const DEFAULT_PREFERENCES: SmartReminderPreferences = {
  enabled: false,
  notificationIds: [],
  scheduledOnDate: null,
  proteinGoalReachedOnSchedule: null,
  ramadanModeOnSchedule: null,
  lastMessageIds: {},
};

function isPreferences(value: unknown): value is SmartReminderPreferences {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.enabled === 'boolean'
    && Array.isArray(item.notificationIds)
    && item.notificationIds.every((id) => typeof id === 'string')
    && (typeof item.scheduledOnDate === 'string' || item.scheduledOnDate === null)
    && (typeof item.proteinGoalReachedOnSchedule === 'boolean' || item.proteinGoalReachedOnSchedule === null)
    && (typeof item.ramadanModeOnSchedule === 'boolean' || item.ramadanModeOnSchedule === null || item.ramadanModeOnSchedule === undefined)
    && !!item.lastMessageIds && typeof item.lastMessageIds === 'object' && !Array.isArray(item.lastMessageIds);
}

export async function loadSmartReminderPreferences(storageKey: string): Promise<SmartReminderPreferences> {
  try {
    const stored = await AsyncStorage.getItem(storageKey);
    if (!stored) return { ...DEFAULT_PREFERENCES };
    const parsed: unknown = JSON.parse(stored);
    if (!isPreferences(parsed)) throw new Error('Invalid smart reminder preferences');
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      ramadanModeOnSchedule: parsed.ramadanModeOnSchedule ?? null,
      notificationIds: parsed.notificationIds.slice(0, MAX_SCHEDULED_LOCAL_NOTIFICATIONS),
    };
  } catch {
    throw new LocalReminderError('storage', tx('تعذر قراءة التذكيرات الذكية المحفوظة.'));
  }
}

async function saveSmartReminderPreferences(
  storageKey: string,
  preferences: SmartReminderPreferences,
): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey, JSON.stringify(preferences));
  } catch {
    throw new LocalReminderError('storage', tx('تعذر حفظ إعدادات التذكيرات الذكية.'));
  }
}

async function cancelIds(ids: string[]): Promise<void> {
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}

export async function setSmartRemindersEnabled(
  storageKey: string,
  enabled: boolean,
): Promise<SmartReminderPreferences> {
  const current = await loadSmartReminderPreferences(storageKey);
  if (!enabled) {
    await cancelIds(current.notificationIds);
    const next = { ...DEFAULT_PREFERENCES, enabled: false };
    await saveSmartReminderPreferences(storageKey, next);
    return next;
  }
  if (Platform.OS === 'web') {
    throw new LocalReminderError('unsupported', tx('التذكيرات الذكية تعمل من التطبيق المثبت على الهاتف فقط.'));
  }
  await ensureLocalReminderPermission();
  const next = {
    ...current,
    enabled: true,
    scheduledOnDate: null,
    proteinGoalReachedOnSchedule: null,
    ramadanModeOnSchedule: null,
  };
  await saveSmartReminderPreferences(storageKey, next);
  return next;
}

export async function refreshSmartReminderSchedule(
  storageKey: string,
  {
    today,
    proteinGoalReached,
    ramadanMode,
    now = new Date(),
  }: { today: string; proteinGoalReached: boolean; ramadanMode?: boolean; now?: Date },
): Promise<SmartReminderPreferences> {
  if (Platform.OS === 'web') return loadSmartReminderPreferences(storageKey);
  const current = await loadSmartReminderPreferences(storageKey);
  if (!current.enabled) return current;
  if (
    current.scheduledOnDate === today
    && current.proteinGoalReachedOnSchedule === proteinGoalReached
    && current.ramadanModeOnSchedule === (ramadanMode ?? false)
  ) return current;

  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return current;
  const plan = buildSmartReminderPlan({
    today,
    now,
    proteinGoalReached,
    ramadanMode,
    lastMessageIds: current.lastMessageIds,
  });
  await cancelIds(current.notificationIds);
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  if (scheduled.length + plan.length > MAX_SCHEDULED_LOCAL_NOTIFICATIONS) {
    throw new LocalReminderError('invalid', tx('عدد الإشعارات المجدولة على الجهاز مرتفع. قلّل التذكيرات الأخرى.'));
  }

  const channelId = Platform.OS === 'android' ? 'personal-reminders' : undefined;
  const notificationIds: string[] = [];
  const lastMessageIds = { ...current.lastMessageIds };
  try {
    for (const item of plan) {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: tx(item.message.title),
          body: tx(item.message.body),
          sound: 'default',
          data: { kind: 'smart_reminder', reminderType: item.message.kind },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.date,
          ...(channelId ? { channelId } : {}),
        },
      });
      notificationIds.push(id);
      lastMessageIds[item.message.kind] = item.message.id;
    }
  } catch {
    await cancelIds(notificationIds);
    throw new LocalReminderError('invalid', tx('تعذر جدولة التذكيرات الذكية. تحقق من إذن الإشعارات.'));
  }

  const next: SmartReminderPreferences = {
    ...current,
    notificationIds,
    scheduledOnDate: today,
    proteinGoalReachedOnSchedule: proteinGoalReached,
    ramadanModeOnSchedule: ramadanMode ?? false,
    lastMessageIds,
  };
  await saveSmartReminderPreferences(storageKey, next);
  return next;
}
