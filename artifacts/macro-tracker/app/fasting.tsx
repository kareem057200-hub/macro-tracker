'use no memo';
import React, { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { AppText as Text } from '@/components/AppTypography';
import { ActionButton, Card, Field, Heading, Page } from '@/components/MacroUI';
import { Feather } from '@/components/SafeFeather';
import { useColors } from '@/hooks/useColors';
import { logicalStyle, tx, useUiLanguage } from '@/lib/i18n';
import { FASTING_CLOCK_KEY, fastingProgress, formatClockDuration, parseFastingClock, type FastingClock } from '@/lib/fasting-clock';
import { cancelFastingReminder, scheduleFastingReminder } from '@/lib/fasting-notifications';
import { parseDecimalInput } from '@/lib/number-input';

const FASTING_PLANS = [
  { fastingHours: 16, eatingHours: 8, label: '16/8' },
  { fastingHours: 14, eatingHours: 10, label: '14/10' },
  { fastingHours: 12, eatingHours: 12, label: '12/12' },
] as const;

export default function FastingScreen() {
  useUiLanguage();
  const colors = useColors();
  const [clock, setClock] = useState<FastingClock | null>(null);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [manualHours, setManualHours] = useState('16');
  const [notice, setNotice] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    void AsyncStorage.getItem(FASTING_CLOCK_KEY).then((saved) => {
      if (!active) return;
      const parsed = parseFastingClock(saved);
      setClock(parsed);
      setReady(true);
      if (saved && !parsed) void AsyncStorage.removeItem(FASTING_CLOCK_KEY);
    }).catch(() => {
      if (active) {
        setNotice(tx('تعذر تحميل المؤقت المحفوظ على هذا الجهاز.'));
        setReady(true);
      }
    });
    return () => { active = false; };
  }, []));

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const start = async (fastingHours: number, eatingHours: number) => {
    if (busy || clock) return;
    if (!Number.isInteger(fastingHours) || fastingHours < 1 || fastingHours > 23) {
      setNotice(tx('اختر مدة صيام بين ساعة و23 ساعة.'));
      return;
    }
    setBusy(true);
    setNotice('');
    const startedAt = Date.now();
    const endsAt = startedAt + fastingHours * 60 * 60 * 1000;
    let notificationId: string | undefined;
    try {
      if (reminderEnabled && Platform.OS !== 'web') {
        notificationId = (await scheduleFastingReminder(endsAt)) ?? undefined;
        if (!notificationId) setNotice(tx('بدأ المؤقت، لكن لم يتوفر إذن تذكير نهاية الصيام.'));
      }
      const next: FastingClock = { startedAt, endsAt, fastingHours, eatingHours, ...(notificationId ? { notificationId } : {}) };
      await AsyncStorage.setItem(FASTING_CLOCK_KEY, JSON.stringify(next));
      setClock(next);
    } catch {
      await cancelFastingReminder(notificationId).catch(() => {});
      setNotice(tx('تعذر حفظ المؤقت. لم يبدأ العدّ.'));
    } finally {
      setBusy(false);
    }
  };

  const stop = async (finish: boolean) => {
    if (!clock || busy) return;
    setBusy(true);
    setNotice('');
    try {
      await cancelFastingReminder(clock.notificationId).catch(() => {});
      if (finish) {
        const finished = { ...clock, finishedAt: Date.now() };
        await AsyncStorage.setItem(FASTING_CLOCK_KEY, JSON.stringify(finished));
        setClock(finished);
      } else {
        await AsyncStorage.removeItem(FASTING_CLOCK_KEY);
        setClock(null);
      }
    } catch {
      setNotice(tx('تعذر حفظ التغيير. بقيت حالة المؤقت كما هي.'));
    } finally {
      setBusy(false);
    }
  };

  const active = !!clock && !clock.finishedAt && now < clock.endsAt;
  const finished = !!clock && (!!clock.finishedAt || now >= clock.endsAt);
  const progress = clock ? fastingProgress(clock, now) : 0;
  const remaining = clock ? Math.max(0, clock.endsAt - now) : 0;

  return (
    <Page>
      <View style={logicalStyle(styles.topLine)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع')}
          onPress={() => router.back()}
          style={logicalStyle([styles.backButton, { backgroundColor: colors.secondary }])}
        >
          <Feather name="arrow-right" size={18} color={colors.secondaryForeground} />
        </Pressable>
        <View style={logicalStyle({ flex: 1 })}>
          <Heading title={tx('مؤقّت الصيام')} subtitle={tx('مؤقّت اختياري على جهازك، وليس نصيحة صحية.')} />
        </View>
      </View>

      <Card style={logicalStyle([styles.noteCard, { backgroundColor: colors.accent }])}>
        <Feather name="info" size={18} color={colors.accentForeground} />
        <Text style={logicalStyle([styles.note, { color: colors.foreground }])}>
          {tx('أنت تختار المدة وتستطيع إنهاء المؤقت في أي وقت. لا يغيّر المؤقت أهدافك الغذائية أو سجل الوجبات.')}
        </Text>
      </Card>

      {!ready ? (
        <Card style={logicalStyle(styles.centerCard)}><ActivityIndicator color={colors.primary} /></Card>
      ) : clock ? (
        <Card style={logicalStyle(styles.timerCard)}>
          <Text style={logicalStyle([styles.status, { color: active ? colors.primary : colors.secondaryForeground }])}>
            {active ? tx('الصيام بدأ') : finished ? tx('انتهى المؤقت') : tx('مؤقّت الصيام')}
          </Text>
          <Text style={logicalStyle([styles.clock, { color: colors.foreground }])}>
            {active ? formatClockDuration(remaining) : tx('{0} ساعة', clock.fastingHours)}
          </Text>
          <Text style={logicalStyle([styles.subtle, { color: colors.mutedForeground }])}>
            {tx('{0} ساعات صيام · {1} ساعات نافذة أكل', clock.fastingHours, clock.eatingHours)}
          </Text>
          <View style={logicalStyle([styles.progressTrack, { backgroundColor: colors.muted }])}>
            <View style={logicalStyle([styles.progressFill, { width: `${progress * 100}%`, backgroundColor: colors.primary }])} />
          </View>
          <Text style={logicalStyle([styles.subtle, { color: colors.mutedForeground }])}>
            {active
              ? tx('وقت الانتهاء المتوقع: {0}', new Date(clock.endsAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }))
              : tx('بدأ في {0}', new Date(clock.startedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }))}
          </Text>
          {active ? (
            <ActionButton title={tx('فطرت الآن · إنهاء المؤقت')} onPress={() => void stop(true)} disabled={busy} secondary testID="fasting-finish" />
          ) : (
            <ActionButton title={tx('إغلاق المؤقت')} onPress={() => void stop(false)} disabled={busy} secondary testID="fasting-clear" />
          )}
        </Card>
      ) : (
        <>
          <Card style={logicalStyle(styles.planCard)}>
            <Text style={logicalStyle([styles.sectionTitle, { color: colors.foreground }])}>{tx('اختر نظامًا جاهزًا')}</Text>
            {FASTING_PLANS.map((plan) => (
              <Pressable
                key={plan.label}
                accessibilityRole="button"
                disabled={busy}
                onPress={() => void start(plan.fastingHours, plan.eatingHours)}
                style={logicalStyle([styles.planButton, { borderColor: colors.border, backgroundColor: colors.card, opacity: busy ? 0.5 : 1 }])}
                testID={`fasting-plan-${plan.label.replace('/', '-')}`}
              >
                <Text style={logicalStyle([styles.planTitle, { color: colors.foreground }])}>{plan.label}</Text>
                <Text style={logicalStyle([styles.planSubtitle, { color: colors.mutedForeground }])}>
                  {tx('{0} ساعة صيام و{1} ساعات نافذة أكل', plan.fastingHours, plan.eatingHours)}
                </Text>
              </Pressable>
            ))}
          </Card>

          <Card style={logicalStyle(styles.planCard)}>
            <Text style={logicalStyle([styles.sectionTitle, { color: colors.foreground }])}>{tx('تخصيص مدة الصيام')}</Text>
            <Field
              label={tx('ساعات الصيام')}
              value={manualHours}
              onChangeText={setManualHours}
              keyboardType="number-pad"
              testID="fasting-custom-hours"
            />
            <ActionButton
              title={tx('ابدأ المؤقت المخصص')}
              onPress={() => {
                const hours = parseDecimalInput(manualHours);
                if (hours === null || !Number.isInteger(hours)) {
                  setNotice(tx('أدخل عدد ساعات صحيحًا.'));
                  return;
                }
                void start(hours, 24 - hours);
              }}
              disabled={busy || !!clock}
              testID="fasting-start-custom"
            />
          </Card>
        </>
      )}

      {!clock ? (
        <Card style={logicalStyle(styles.reminderCard)}>
          <View style={logicalStyle({ flex: 1, gap: 3 })}>
            <Text style={logicalStyle([styles.sectionTitle, { color: colors.foreground }])}>{tx('تذكير عند نهاية المؤقت')}</Text>
            <Text style={logicalStyle([styles.subtle, { color: colors.mutedForeground }])}>
              {Platform.OS === 'web'
                ? tx('التذكيرات المحلية متاحة في تطبيق الهاتف فقط.')
                : tx('اختياري؛ يستخدم إشعارًا محليًا واحدًا، ويمكنك إيقافه من إعدادات الهاتف.')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={tx('تذكير عند نهاية المؤقت')}
            value={reminderEnabled}
            onValueChange={setReminderEnabled}
            disabled={Platform.OS === 'web'}
            trackColor={{ false: colors.muted, true: colors.primary }}
            thumbColor={colors.card}
            testID="fasting-reminder-toggle"
          />
        </Card>
      ) : null}
      {notice ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.notice, { color: colors.mutedForeground }])}>{notice}</Text> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  topLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  backButton: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  noteCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  note: { flex: 1, fontSize: 13, lineHeight: 20, textAlign: 'right' },
  centerCard: { alignItems: 'center', justifyContent: 'center', minHeight: 100 },
  timerCard: { alignItems: 'center', gap: 11, paddingVertical: 20 },
  status: { fontSize: 15, fontWeight: '800' },
  clock: { fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'] },
  subtle: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
  progressTrack: { width: '100%', height: 9, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: 9, borderRadius: 5 },
  planCard: { gap: 11 },
  sectionTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  planButton: { minHeight: 60, borderWidth: 1, borderRadius: 15, paddingHorizontal: 13, paddingVertical: 10, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  planTitle: { fontSize: 17, fontWeight: '900' },
  planSubtitle: { flex: 1, fontSize: 12, textAlign: 'right' },
  reminderCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  notice: { fontSize: 12, lineHeight: 19, textAlign: 'right' },
});
