import { Feather } from '@/components/SafeFeather';
import { ActionButton, Card, Field, Heading, Page } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import { usePrivateOwner } from '@/hooks/usePrivateOwner';
import { useMacro, todayKey } from '@/context/MacroContext';
import { useRamadanMode } from '@/context/RamadanModeContext';
import { useUiLanguage, tx, logicalStyle } from '@/lib/i18n';
import { openAndroidExactAlarmSettings } from '@/lib/android-notification-settings';
import {
  cancelLocalReminder,
  createLocalReminderId,
  ensureLocalReminderPermission,
  getLocalReminderDiagnostics,
  formatLocalReminderTime,
  loadLocalReminders,
  LocalReminderError,
  LOCAL_REMINDERS_KEY,
  reconcileLocalReminderSchedules,
  MAX_LOCAL_REMINDERS,
  parseLocalReminderTime,
  REMINDER_INTERVAL_HOURS,
  saveLocalReminders,
  scheduleLocalReminder,
  scheduleLocalReminderTest,
  localReminderNotificationIds,
  type LocalReminderDiagnostics,
  type LocalReminder,
  type ReminderInterval,
  type ReminderFrequency,
} from '@/lib/local-reminders';
import { intervalReminderTimes } from '@/lib/reminder-schedule';
import {
  loadSmartReminderPreferences,
  refreshSmartReminderSchedule,
  setSmartRemindersEnabled,
  SMART_REMINDER_PREFERENCES_KEY,
  type SmartReminderPreferences,
} from '@/lib/smart-reminders';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, Switch, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { AppText as Text } from '@/components/AppTypography';

type ReminderTemplateId = 'water' | 'creatine' | 'supplements' | 'custom';

type ReminderTemplate = { id: ReminderTemplateId; label: string; title: string; body: string };

function getReminderTemplates(): ReminderTemplate[] {
  return [
    { id: 'water', label: tx('الماء'), title: tx('تذكير شرب الماء'), body: tx('حان وقت شرب الماء. خذ استراحة واشرب حسب حاجتك.') },
    { id: 'creatine', label: tx('الكرياتين'), title: tx('تذكير الكرياتين'), body: tx('هذا تذكيرك بالكرياتين وفق خطتك المعتادة.') },
    { id: 'supplements', label: tx('المكملات'), title: tx('تذكير المكملات'), body: tx('هذا تذكيرك بمكملك وفق تعليمات العبوة أو المختص.') },
    { id: 'custom', label: tx('رسالة مخصصة'), title: '', body: '' },
  ];
}

function intervalLabel(hours: ReminderInterval): string {
  if (hours === 1) return tx('كل ساعة');
  if (hours === 2) return tx('كل ساعتين');
  if (hours === 3) return tx('كل 3 ساعات');
  if (hours === 4) return tx('كل 4 ساعات');
  return tx('كل 6 ساعات');
}

export default function RemindersScreen() {
  const colors = useColors();
  const owner = usePrivateOwner();
  const storageKey = owner.key(LOCAL_REMINDERS_KEY);
  const smartReminderStorageKey = owner.key(SMART_REMINDER_PREFERENCES_KEY);
  const { entries, goals } = useMacro();
  const { enabled: ramadanMode } = useRamadanMode();
  const today = todayKey();
  const currentProtein = entries
    .filter((entry) => entry.date === today)
    .reduce((total, entry) => total + entry.protein, 0);
  const proteinGoalReached = goals.protein > 0 && currentProtein >= goals.protein;
  const language = useUiLanguage();
  const isArabic = language === 'ar';
  const textDirection = isArabic
    ? { textAlign: 'right' as const, writingDirection: 'rtl' as const }
    : { textAlign: 'left' as const, writingDirection: 'ltr' as const };
  const rowDirection = isArabic ? 'row-reverse' as const : 'row' as const;
  const templates = getReminderTemplates();

  const [reminderState, setReminderState] = useState<{ storageKey: string; reminders: LocalReminder[] }>({
    storageKey,
    reminders: [],
  });
  const reminders = reminderState.storageKey === storageKey ? reminderState.reminders : [];
  const setReminders = useCallback((next: LocalReminder[] | ((current: LocalReminder[]) => LocalReminder[])) => {
    setReminderState((current) => ({
      storageKey,
      reminders: typeof next === 'function'
        ? next(current.storageKey === storageKey ? current.reminders : [])
        : next,
    }));
  }, [storageKey]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyReminderId, setBusyReminderId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [notificationStatus, setNotificationStatus] = useState<LocalReminderDiagnostics | null>(null);
  const [smartReminderState, setSmartReminderState] = useState<{
    storageKey: string;
    preferences: SmartReminderPreferences;
  }>({ storageKey: smartReminderStorageKey, preferences: { enabled: false, notificationIds: [], scheduledOnDate: null, proteinGoalReachedOnSchedule: null, ramadanModeOnSchedule: null, lastMessageIds: {} } });
  const smartRemindersEnabled = smartReminderState.storageKey === smartReminderStorageKey
    && smartReminderState.preferences.enabled;
  const [testPending, setTestPending] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [frequency, setFrequency] = useState<ReminderFrequency>('daily');
  const [intervalHours, setIntervalHours] = useState<ReminderInterval>(1);
  const [time, setTime] = useState('09:00');
  const [endTime, setEndTime] = useState('22:00');

  const refreshReminders = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    if (showLoading) setFormError('');
    try {
      const stored = await loadLocalReminders(storageKey);
      const reconciled = await reconcileLocalReminderSchedules(stored, storageKey);
      setReminders(reconciled.reminders);
      setNotificationStatus(await getLocalReminderDiagnostics());
      if (reconciled.restored > 0) {
        setNotice(tx('أعدنا جدولة {0} من التذكيرات التي لم تكن نشطة.', reconciled.restored));
      }
    } catch (error) {
      if (showLoading) setFormError(error instanceof Error ? error.message : tx('تعذر تحميل التذكيرات المحفوظة.'));
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [storageKey]);

  useEffect(() => {
    void refreshReminders(true);
  }, [refreshReminders]);

  useEffect(() => {
    let active = true;
    void loadSmartReminderPreferences(smartReminderStorageKey)
      .then((preferences) => {
        if (active) setSmartReminderState({ storageKey: smartReminderStorageKey, preferences });
      })
      .catch((error) => {
        if (active) handleError(error);
      });
    return () => { active = false; };
  }, [smartReminderStorageKey]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshReminders(false);
    });
    return () => subscription.remove();
  }, [refreshReminders]);

  const handleError = (error: unknown) => {
    const message = error instanceof Error ? error.message : tx('تعذر تنفيذ العملية. حاول مجددًا.');
    setFormError(message);
    if (error instanceof LocalReminderError && error.code === 'settings' && Platform.OS !== 'web') {
      Alert.alert(tx('إذن الإشعارات مطلوب'), message, [
        { text: tx('ليس الآن'), style: 'cancel' },
        {
          text: tx('فتح الإعدادات'),
          onPress: () => {
            void Linking.openSettings().catch(() => setFormError(tx('تعذر فتح إعدادات الهاتف. افتحها يدويًا وفعّل الإشعارات.')));
          },
        },
      ]);
    }
  };

  const openPreciseAlarmSettings = async () => {
    setFormError('');
    try {
      await openAndroidExactAlarmSettings();
      setNotice(tx('ارجع إلى التطبيق بعد السماح بالتنبيهات الدقيقة؛ قد يحد توفير الطاقة من وصولها في الوقت المحدد.'));
    } catch {
      setFormError(tx('تعذر فتح إعدادات التنبيه الدقيق. افتح إعدادات التطبيق يدويًا.'));
    }
  };

  const toggleSmartReminders = async (enabled: boolean) => {
    setBusy(true);
    setFormError('');
    setNotice('');
    try {
      const preferences = await setSmartRemindersEnabled(smartReminderStorageKey, enabled);
      const updated = enabled
        ? await refreshSmartReminderSchedule(smartReminderStorageKey, { today, proteinGoalReached, ramadanMode })
        : preferences;
      setSmartReminderState({ storageKey: smartReminderStorageKey, preferences: updated });
      setNotice(tx(enabled
        ? 'فُعّلت التذكيرات الذكية؛ نرسل حتى تذكيرين يوميًا بين 7 صباحًا و10 مساءً.'
        : 'أوقفت التذكيرات الذكية.'));
      void refreshReminders(false);
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  };

  const applyTemplate = (template: ReminderTemplate) => {
    setEditingId(null);
    setTitle(template.title);
    setBody(template.body);
    setFormError('');
    setNotice('');
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setBody('');
    setFrequency('daily');
    setIntervalHours(1);
    setTime('09:00');
    setEndTime('22:00');
  };

  const submitReminder = async () => {
    setFormError('');
    setNotice('');
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    const parsedTime = parseLocalReminderTime(time);
    const parsedEndTime = frequency === 'interval' ? parseLocalReminderTime(endTime) : null;
    const previous = reminders.find((item) => item.id === editingId);

    if (!cleanTitle || !cleanBody) {
      setFormError(tx('اكتب عنوان التذكير ونص الرسالة.'));
      return;
    }
    if (!parsedTime) {
      setFormError(tx('أدخل الوقت بصيغة 24 ساعة مثل 08:30.'));
      return;
    }
    if (frequency === 'interval' && !parsedEndTime) {
      setFormError(tx('أدخل وقت نهاية صالحًا بصيغة 24 ساعة مثل 22:00.'));
      return;
    }
    if (frequency === 'interval' && parsedEndTime &&
        !intervalReminderTimes(parsedTime, parsedEndTime, intervalHours).length) {
      setFormError(tx('حدد وقت بداية ونهاية مختلفين لنافذة التذكير.'));
      return;
    }
    if (!previous && reminders.length >= MAX_LOCAL_REMINDERS) {
      setFormError(tx('وصلت إلى الحد الأقصى، وهو {0} تذكيرات.', MAX_LOCAL_REMINDERS));
      return;
    }

    setBusy(true);
    try {
      const draft: LocalReminder = {
        id: previous?.id ?? createLocalReminderId(),
        title: cleanTitle,
        body: cleanBody,
        frequency,
        hour: parsedTime.hour,
        minute: parsedTime.minute,
        endHour: parsedEndTime?.hour ?? previous?.endHour ?? 22,
        endMinute: parsedEndTime?.minute ?? previous?.endMinute ?? 0,
        intervalHours,
        enabled: previous ? previous.enabled : true,
        notificationId: null,
        notificationIds: [],
        scheduleVersion: 2,
      };

      const previousIds = previous ? localReminderNotificationIds(previous) : [];
      if (previous?.enabled) await cancelLocalReminder(previousIds);
      let notificationIds: string[] = [];
      let previousRestored = false;
      const restorePrevious = async () => {
        if (!previous?.enabled || previousRestored) return;
        const restoredIds = await scheduleLocalReminder({
          ...previous,
          notificationId: null,
          notificationIds: [],
          scheduleVersion: 2,
        }).catch(() => []);
        const restored = {
          ...previous,
          notificationId: restoredIds[0] ?? null,
          notificationIds: restoredIds,
          scheduleVersion: 2 as const,
        };
        await saveLocalReminders(reminders.map((item) => item.id === previous.id ? restored : item), storageKey).catch(() => {});
        setReminders(reminders.map((item) => item.id === previous.id ? restored : item));
        previousRestored = true;
      };
      try {
        notificationIds = draft.enabled ? await scheduleLocalReminder(draft) : [];
        const savedReminder = {
          ...draft,
          notificationId: notificationIds[0] ?? null,
          notificationIds,
        };
        const next = previous
          ? reminders.map((item) => item.id === previous.id ? savedReminder : item)
          : [...reminders, savedReminder];
        try {
          await saveLocalReminders(next, storageKey);
        } catch (error) {
          await cancelLocalReminder(notificationIds).catch(() => {});
          await restorePrevious();
          throw error;
        }
        setReminders(next);
        resetForm();
        setNotice(tx(previous ? 'تم تحديث التذكير.' : 'تم حفظ التذكير على هذا الجهاز.'));
        void refreshReminders(false);
      } catch (error) {
        await cancelLocalReminder(notificationIds).catch(() => {});
        await restorePrevious();
        throw error;
      }
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  };

  const beginEdit = (item: LocalReminder) => {
    setEditingId(item.id);
    setTitle(item.title);
    setBody(item.body);
    setFrequency(item.frequency);
    setIntervalHours(item.intervalHours);
    setTime(formatLocalReminderTime(item.hour, item.minute));
    setEndTime(formatLocalReminderTime(item.endHour, item.endMinute));
    setFormError('');
    setNotice('');
  };

  const toggleReminder = async (item: LocalReminder, enabled: boolean) => {
    setFormError('');
    setNotice('');
    setBusyReminderId(item.id);
    try {
      if (enabled) {
        const notificationIds = await scheduleLocalReminder({
          ...item, enabled: true, notificationId: null, notificationIds: [], scheduleVersion: 2,
        });
        const next: LocalReminder[] = reminders.map((reminder) => reminder.id === item.id
          ? { ...reminder, enabled: true, notificationId: notificationIds[0] ?? null, notificationIds, scheduleVersion: 2 as const }
          : reminder);
        try {
          await saveLocalReminders(next, storageKey);
        } catch (error) {
          await cancelLocalReminder(notificationIds).catch(() => {});
          throw error;
        }
        setReminders(next);
        void refreshReminders(false);
        return;
      }

      await cancelLocalReminder(localReminderNotificationIds(item));
      const next = reminders.map((reminder) => reminder.id === item.id
        ? { ...reminder, enabled: false, notificationId: null, notificationIds: [] }
        : reminder);
      try {
        await saveLocalReminders(next, storageKey);
      } catch (error) {
        let restored = { ...item };
        if (item.enabled) {
          const restoredIds = await scheduleLocalReminder({
            ...item, enabled: true, notificationId: null, notificationIds: [], scheduleVersion: 2,
          }).catch(() => []);
          if (restoredIds.length) restored = {
            ...item, notificationId: restoredIds[0], notificationIds: restoredIds, scheduleVersion: 2,
          };
        }
        setReminders(reminders.map((reminder) => reminder.id === item.id ? restored : reminder));
        throw error;
      }
      setReminders(next);
      void refreshReminders(false);
    } catch (error) {
      handleError(error);
    } finally {
      setBusyReminderId(null);
    }
  };

  const deleteReminder = async (item: LocalReminder) => {
    setFormError('');
    setNotice('');
    setBusyReminderId(item.id);
    try {
      await cancelLocalReminder(localReminderNotificationIds(item));
      const next = reminders.filter((reminder) => reminder.id !== item.id);
      try {
        await saveLocalReminders(next, storageKey);
      } catch (error) {
        if (item.enabled) {
          const restoredIds = await scheduleLocalReminder({
            ...item, enabled: true, notificationId: null, notificationIds: [], scheduleVersion: 2,
          }).catch(() => []);
          if (restoredIds.length) {
            const restored = {
              ...item, notificationId: restoredIds[0], notificationIds: restoredIds, scheduleVersion: 2 as const,
            };
            await saveLocalReminders([...next, restored], storageKey).catch(() => {});
            setReminders([...next, restored]);
          }
        }
        throw error;
      }
      setReminders(next);
      if (editingId === item.id) resetForm();
      setNotice(tx('تم حذف التذكير.'));
      void refreshReminders(false);
    } catch (error) {
      handleError(error);
    } finally {
      setBusyReminderId(null);
    }
  };

  const confirmDelete = (item: LocalReminder) => {
    const remove = () => { void deleteReminder(item); };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(tx('هل تريد حذف هذا التذكير؟'))) remove();
      return;
    }
    Alert.alert(tx('حذف التذكير'), tx('هل تريد حذف هذا التذكير؟'), [
      { text: tx('إلغاء'), style: 'cancel' },
      { text: tx('حذف'), style: 'destructive', onPress: remove },
    ]);
  };

  const testNotification = async () => {
    setFormError('');
    setNotice('');
    setTestPending(true);
    let scheduled = false;
    try {
      await scheduleLocalReminderTest();
      scheduled = true;
      setNotice(tx('جدولنا إشعارًا تجريبيًا ليظهر بعد 10 ثوانٍ.'));
      setTimeout(() => {
        setTestPending(false);
        void refreshReminders(false);
      }, 11000);
    } catch (error) {
      handleError(error);
    } finally {
      if (!scheduled) setTestPending(false);
    }
  };

  const frequencyLabel = (item: LocalReminder) => item.frequency === 'daily'
    ? tx('كل يوم، الساعة {0}', formatLocalReminderTime(item.hour, item.minute))
    : tx(
      '{0}، من {1} إلى {2}',
      intervalLabel(item.intervalHours),
      formatLocalReminderTime(item.hour, item.minute),
      formatLocalReminderTime(item.endHour, item.endMinute),
    );

  return (
    <Page keyboardAware>
      <View style={[styles.topBar, { flexDirection: rowDirection }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع')}
          testID="reminders-back"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Feather name={isArabic ? 'arrow-right' : 'arrow-left'} size={20} color={colors.foreground} />
        </Pressable>
        <View style={[styles.topIcon, { backgroundColor: colors.primary + '22' }]}>
          <Feather name="bell" size={18} color={colors.primary} />
        </View>
      </View>

      <Heading
        title={tx('التذكيرات')}
        subtitle={tx('أنشئ تنبيهات للماء أو المكملات، وحدد وقتها بنفسك.')}
      />

      <Card style={styles.infoCard}>
        <View style={[styles.infoRow, { flexDirection: rowDirection }]}>
          <Feather name="smartphone" size={17} color={colors.primary} />
          <Text style={[styles.infoTitle, textDirection, { color: colors.foreground }]}>
            {tx('تذكيرات محلية على هذا الجهاز')}
          </Text>
        </View>
        <Text style={[styles.infoText, textDirection, { color: colors.mutedForeground }]}>
          {tx('تُحفظ التذكيرات على هاتفك ولا تُرسل إلى الخادم. الإشعارات تحتاج إذن الهاتف، وقد يؤخر النظام بعضها عند تفعيل توفير الطاقة.')}
        </Text>
        <Text style={[styles.disclaimer, textDirection, { color: colors.mutedForeground }]}>
          {tx('هذه رسائل تذكير تختارها بنفسك، وليست نصيحة طبية أو توصية بجرعة.')}
        </Text>
      </Card>

      <Card style={styles.smartCard}>
        <View style={[styles.infoRow, { flexDirection: rowDirection }]}>
          <Feather name="zap" size={17} color={colors.primary} />
          <Text style={[styles.infoTitle, textDirection, { color: colors.foreground, flex: 1 }]}>
            {tx('تذكيرات ذكية متنوعة')}
          </Text>
          <Switch
            value={smartRemindersEnabled}
            onValueChange={(enabled) => { void toggleSmartReminders(enabled); }}
            disabled={busy || Platform.OS === 'web'}
            accessibilityLabel={tx('تفعيل التذكيرات الذكية')}
            testID="smart-reminders-toggle"
          />
        </View>
        <Text style={[styles.infoText, textDirection, { color: colors.mutedForeground }]}>
          {tx('رسائل متغيرة للوجبات والماء والبروتين، بحد أقصى تذكيرين يوميًا. لا نرسل تذكير البروتين بعد اكتمال هدفك، ولا نرسل إشعارات بين 10 مساءً و7 صباحًا.')}
        </Text>
      </Card>

      <Card style={styles.infoCard}>
        <View style={[styles.infoRow, { flexDirection: rowDirection }]}>
          <Feather name="bell" size={17} color={colors.primary} />
          <Text style={[styles.infoTitle, textDirection, { color: colors.foreground }]}>
            {tx('فحص وصول الإشعارات')}</Text>
        </View>
        <Text style={[styles.infoText, textDirection, { color: notificationStatus?.androidChannelBlocked || !notificationStatus?.permissionGranted ? colors.destructive : colors.mutedForeground }]}>
          {loading && !notificationStatus
            ? tx('جارٍ فحص الإشعارات...')
            : !notificationStatus?.supported
            ? tx('افتح التطبيق المثبت على الهاتف لفحص الإشعارات.')
            : notificationStatus.androidChannelBlocked
              ? tx('قناة التذكيرات مكتومة من إعدادات الهاتف. افتح الإعدادات وفعّل صوت وظهور الإشعارات.')
              : !notificationStatus.permissionGranted
                ? tx('إذن الإشعارات غير مفعّل. اضغط اختبار الإشعار واسمح به.')
                : tx('الإذن مفعّل · {0} تذكيرات مجدولة من {1}', notificationStatus.scheduledCount, reminders.filter((item) => item.enabled).length)}
        </Text>
        <ActionButton
          title={testPending ? tx('جارٍ جدولة الاختبار') : tx('اختبر إشعارًا بعد 10 ثوانٍ')}
          onPress={() => { void testNotification(); }}
          loading={testPending}
          disabled={Platform.OS === 'web' || loading || busy || testPending}
          secondary
          icon={<Feather name="bell" size={16} color={colors.secondaryForeground} />}
          testID="test-local-reminder-notification"
        />
        <ActionButton
          title={tx('أعد فحص جدول التذكيرات')}
          onPress={() => { void refreshReminders(false); }}
          secondary
          disabled={loading || testPending || busyReminderId !== null}
          icon={<Feather name="refresh-cw" size={16} color={colors.secondaryForeground} />}
          testID="refresh-local-reminder-status"
        />
        {Platform.OS === 'android' ? (
          <>
            <Text style={[styles.infoText, textDirection, { color: colors.mutedForeground }]}>
              {tx('قد يؤخر Android التذكيرات عند إغلاق الشاشة. السماح بالتنبيه الدقيق يحسن التوقيت، لكن إعدادات البطارية قد تظل مؤثرة.')}
            </Text>
            <ActionButton
              title={tx('ضبط التنبيه الدقيق')}
              onPress={() => { void openPreciseAlarmSettings(); }}
              secondary
              icon={<Feather name="clock" size={16} color={colors.secondaryForeground} />}
              testID="open-exact-alarm-settings"
            />
          </>
        ) : null}
        {notificationStatus && ((!notificationStatus.canAskAgain && !notificationStatus.permissionGranted) || notificationStatus.androidChannelBlocked) ? (
          <ActionButton
            title={tx('افتح إعدادات الإشعارات')}
            onPress={() => {
              void Linking.openSettings().catch(() => setFormError(tx('تعذر فتح إعدادات الهاتف. افتحها يدويًا وفعّل الإشعارات.')));
            }}
            secondary
            icon={<Feather name="settings" size={16} color={colors.secondaryForeground} />}
            testID="open-notification-settings"
          />
        ) : null}
      </Card>

      <Card style={styles.formCard}>
        <Text style={[styles.sectionHeading, textDirection, { color: colors.foreground }]}>
          {tx(editingId ? 'تعديل التذكير' : 'تذكير جديد')}
        </Text>
        <Text style={[styles.helper, textDirection, { color: colors.mutedForeground }]}>
          {tx('اختر قالبًا لتعبئة الرسالة، أو اكتب تذكيرك الخاص.')}
        </Text>

        <View style={[styles.templateRow, { flexDirection: rowDirection }]}>
          {templates.map((template) => {
            const selected = template.id === 'custom'
              ? editingId === null && title.length === 0 && body.length === 0
              : title === template.title;
            return (
              <Pressable
                key={template.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                testID={`reminder-template-${template.id}`}
                onPress={() => applyTemplate(template)}
                style={[
                  styles.templateButton,
                  {
                    backgroundColor: selected ? colors.primary + '24' : colors.secondary,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.templateText, textDirection, { color: selected ? colors.primary : colors.foreground }]}>
                  {tx(template.label)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Field
          label={tx('عنوان التذكير')}
          value={title}
          onChangeText={setTitle}
          placeholder={tx('مثال: تذكير شرب الماء')}
          maxLength={48}
          returnKeyType="next"
          testID="reminder-title"
        />
        <Field
          label={tx('نص الرسالة')}
          value={body}
          onChangeText={setBody}
          placeholder={tx('اكتب الرسالة التي ستظهر في الإشعار')}
          multiline
          maxLength={140}
          style={styles.messageInput}
          testID="reminder-message"
        />

        <Text style={[styles.fieldLabel, textDirection, { color: colors.foreground }]}>
          {tx('تكرار التذكير')}
        </Text>
        <View style={[styles.frequencyRow, { flexDirection: rowDirection }]}>
          {([
            { value: 'daily' as const, label: tx('كل يوم') },
            { value: 'interval' as const, label: tx('بفاصل ساعات') },
          ]).map((option) => {
            const selected = frequency === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                testID={`reminder-frequency-${option.value}`}
                onPress={() => setFrequency(option.value)}
                style={[
                  styles.frequencyButton,
                  {
                    backgroundColor: selected ? colors.primary : colors.secondary,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.frequencyText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {frequency === 'daily' ? (
          <Field
            label={tx('وقت الإشعار')}
            value={time}
            onChangeText={setTime}
            placeholder="09:00"
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            hint={tx('استخدم صيغة 24 ساعة، مثل 08:30.')}
            testID="reminder-time"
          />
        ) : (
          <>
            <Field
              label={tx('بداية نافذة التذكير')}
              value={time}
              onChangeText={setTime}
              placeholder="09:00"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              hint={tx('صيغة 24 ساعة، مثل 08:30.')}
              testID="reminder-window-start"
            />
            <Field
              label={tx('نهاية نافذة التذكير')}
              value={endTime}
              onChangeText={setEndTime}
              placeholder="22:00"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              hint={tx('يمكن أن تنتهي النافذة بعد منتصف الليل.')}
              testID="reminder-window-end"
            />
          <View style={styles.intervalWrap}>
            <View style={[styles.intervalOptions, { flexDirection: rowDirection }]}>
              {REMINDER_INTERVAL_HOURS.map((hours) => {
                const selected = intervalHours === hours;
                return (
                  <Pressable
                    key={hours}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    testID={`reminder-interval-${hours}`}
                    onPress={() => setIntervalHours(hours)}
                    style={[
                      styles.intervalChip,
                      {
                        backgroundColor: selected ? colors.primary : colors.secondary,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.intervalText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                      {intervalLabel(hours as ReminderInterval)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[styles.helper, textDirection, { color: colors.mutedForeground }]}>
              {tx('تتكرر الإشعارات يوميًا داخل هذه النافذة فقط.')}
            </Text>
          </View>
          </>
        )}

        {formError ? (
          <Text accessibilityRole="alert" style={[styles.errorText, textDirection, { color: colors.destructive }]}>
            {formError}
          </Text>
        ) : null}
        {notice ? (
          <Text accessibilityLiveRegion="polite" style={[styles.noticeText, textDirection, { color: colors.primary }]}>
            {notice}
          </Text>
        ) : null}

        <ActionButton
          title={tx(editingId ? 'حفظ التعديلات' : 'حفظ التذكير')}
          onPress={() => { void submitReminder(); }}
          icon={<Feather name="bell" size={16} color={colors.primaryForeground} />}
          loading={busy}
          disabled={loading || busyReminderId !== null || (!editingId && reminders.length >= MAX_LOCAL_REMINDERS)}
          testID="save-reminder"
        />
        {editingId ? (
          <ActionButton
            title={tx('إلغاء التعديل')}
            onPress={() => { resetForm(); setFormError(''); setNotice(''); }}
            secondary
            disabled={busy}
            testID="cancel-reminder-edit"
          />
        ) : null}
        {reminders.length >= MAX_LOCAL_REMINDERS && !editingId ? (
          <Text style={[styles.helper, textDirection, { color: colors.mutedForeground }]}>
            {tx('لضمان عمل التذكيرات على iPhone، الحد الأقصى هو {0} تذكيرات.', MAX_LOCAL_REMINDERS)}
          </Text>
        ) : null}
      </Card>

      <View style={styles.listSection}>
        <Text style={[styles.sectionHeading, textDirection, { color: colors.foreground }]}>
          {tx('تذكيراتك')}
        </Text>
        {loading ? (
          <Text style={[styles.helper, textDirection, { color: colors.mutedForeground }]}>{tx('جارٍ تحميل التذكيرات...')}</Text>
        ) : reminders.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Feather name="bell-off" size={24} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, textDirection, { color: colors.mutedForeground }]}>
              {tx('لا توجد تذكيرات محفوظة. أضف تذكيرك الأول من الأعلى.')}
            </Text>
          </Card>
        ) : reminders.map((item) => (
          <Card key={item.id} style={styles.reminderCard}>
            <View style={[styles.reminderTop, { flexDirection: rowDirection }]}>
              <View style={styles.reminderCopy}>
                <Text style={[styles.reminderTitle, textDirection, { color: colors.foreground }]}>{item.title}</Text>
                <Text style={[styles.reminderBody, textDirection, { color: colors.mutedForeground }]}>{item.body}</Text>
                <Text style={[styles.reminderSchedule, textDirection, { color: colors.primary }]}>
                  {frequencyLabel(item)}
                </Text>
              </View>
              <Switch
                value={item.enabled}
                disabled={busy || busyReminderId !== null}
                onValueChange={(value) => { void toggleReminder(item, value); }}
                trackColor={{ false: colors.border, true: colors.primary + '88' }}
                thumbColor={item.enabled ? colors.primary : colors.mutedForeground}
                accessibilityLabel={tx('تفعيل التذكير: {0}', item.title)}
                testID={`reminder-toggle-${item.id}`}
              />
            </View>
            <View style={[styles.reminderActions, { flexDirection: rowDirection, borderTopColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('تعديل {0}', item.title)}
                onPress={() => beginEdit(item)}
                disabled={busy || busyReminderId !== null}
                style={styles.iconAction}
                testID={`edit-reminder-${item.id}`}
              >
                <Feather name="edit-2" size={16} color={colors.primary} />
                <Text style={[styles.actionLabel, { color: colors.primary }]}>{tx('تعديل')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('حذف {0}', item.title)}
                onPress={() => confirmDelete(item)}
                disabled={busy || busyReminderId !== null}
                style={styles.iconAction}
                testID={`delete-reminder-${item.id}`}
              >
                <Feather name="trash-2" size={16} color={colors.destructive} />
                <Text style={[styles.actionLabel, { color: colors.destructive }]}>{tx('حذف')}</Text>
              </Pressable>
            </View>
          </Card>
        ))}
      </View>
    </Page>
  );
}

const styles = {
  topBar: { minHeight: 40, alignItems: 'center' as const, justifyContent: 'space-between' as const, marginBottom: 10 },
  backButton: { width: 42, height: 42, alignItems: 'center' as const, justifyContent: 'center' as const },
  topIcon: { width: 42, height: 42, borderRadius: 15, alignItems: 'center' as const, justifyContent: 'center' as const },
  infoCard: { gap: 9, marginTop: 8 },
  smartCard: { gap: 10, marginTop: 8 },
  infoRow: { alignItems: 'center' as const, gap: 8 },
  infoTitle: { fontSize: 14, fontWeight: '800' as const },
  infoText: { fontSize: 12, lineHeight: 20 },
  disclaimer: { fontSize: 10, lineHeight: 16 },
  formCard: { gap: 13 },
  sectionHeading: { fontSize: 16, fontWeight: '800' as const },
  helper: { fontSize: 11, lineHeight: 18 },
  templateRow: { flexWrap: 'wrap' as const, gap: 7 },
  templateButton: { borderWidth: 1, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 11, minHeight: 36, justifyContent: 'center' as const },
  templateText: { fontSize: 11, fontWeight: '700' as const },
  messageInput: { minHeight: 88, textAlignVertical: 'top' as const },
  fieldLabel: { fontSize: 12, fontWeight: '700' as const },
  frequencyRow: { gap: 8 },
  frequencyButton: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 14, alignItems: 'center' as const, justifyContent: 'center' as const, paddingHorizontal: 8 },
  frequencyText: { fontSize: 12, fontWeight: '800' as const },
  intervalWrap: { gap: 8 },
  intervalOptions: { flexWrap: 'wrap' as const, gap: 7 },
  intervalChip: { minHeight: 37, borderRadius: 20, borderWidth: 1, paddingHorizontal: 11, alignItems: 'center' as const, justifyContent: 'center' as const },
  intervalText: { fontSize: 11, fontWeight: '700' as const },
  errorText: { fontSize: 12, fontWeight: '700' as const, lineHeight: 18 },
  noticeText: { fontSize: 12, fontWeight: '700' as const },
  listSection: { gap: 11, marginTop: 20 },
  emptyCard: { minHeight: 130, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 12 },
  emptyText: { fontSize: 12, lineHeight: 19, textAlign: 'center' as const },
  reminderCard: { gap: 12 },
  reminderTop: { alignItems: 'flex-start' as const, gap: 8 },
  reminderCopy: { flex: 1, gap: 5 },
  reminderTitle: { fontSize: 14, fontWeight: '800' as const },
  reminderBody: { fontSize: 11, lineHeight: 17 },
  reminderSchedule: { fontSize: 11, fontWeight: '700' as const },
  reminderActions: { borderTopWidth: 1, paddingTop: 9, gap: 18 },
  iconAction: { minHeight: 32, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  actionLabel: { fontSize: 11, fontWeight: '700' as const },
};
