'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { useAuth } from '@clerk/expo';
import type { ExerciseAssistantReply } from '@workspace/api-client-react';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { useSubscription } from '@/lib/subscriptions';

/* ---------- Entry tile for /workouts ---------- */

export function ExerciseAssistantEntry({ onPress }: { onPress: () => void }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tx('افتح مساعد التمارين بالذكاء الاصطناعي')}
      accessibilityHint={tx('اسأل عن جهاز أو طريقة أداء بالصورة أو بالكتابة')}
      onPress={onPress}
      testID="open-exercise-assistant"
      style={logicalStyle(({ pressed }) => [
        styles.entry,
        { backgroundColor: colors.foreground, opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] },
      ])}
    >
      <View style={logicalStyle([styles.entryIcon, { backgroundColor: colors.primary }])}>
        <Feather name="camera" size={20} color={colors.primaryForeground} />
      </View>
      <View style={logicalStyle(styles.entryText)}>
        <Text style={logicalStyle([styles.entryTitle, { color: colors.background }])}>{tx('محتار في جهاز؟ اسأل المساعد')}</Text>
        <Text style={logicalStyle([styles.entrySub, { color: colors.background, opacity: 0.72 }])}>
          {tx('صوّر الجهاز أو اكتب اسم التمرين · ضبط وخطوات وأخطاء شائعة')}</Text>
      </View>
      <Feather name="chevron-left" size={18} color={colors.background} />
    </Pressable>
  );
}

/* ---------- Reply rendering ---------- */

function ReplyList({ title, icon, items, tone }: { title: string; icon: React.ComponentProps<typeof Feather>['name']; items: string[]; tone?: 'numbered' | 'warn' }) {
  useUiLanguage();
  const colors = useColors();
  if (!items.length) return null;
  return (
    <View style={logicalStyle([styles.replySection, { borderTopColor: colors.border }])}>
      <View style={logicalStyle(styles.replyHead)}>
        <Feather name={icon} size={14} color={tone === 'warn' ? colors.destructive : colors.primary} />
        <Text style={logicalStyle([styles.replyHeadText, { color: colors.foreground }])}>{title}</Text>
      </View>
      {items.map((item, i) => (
        <View key={`${i}-${item.slice(0, 12)}`} style={logicalStyle(styles.replyRow)}>
          {tone === 'numbered' ? (
            <View style={logicalStyle([styles.stepNum, { backgroundColor: colors.secondary }])}>
              <Text style={logicalStyle([styles.stepNumText, { color: colors.secondaryForeground }])}>{i + 1}</Text>
            </View>
          ) : (
            <View style={logicalStyle([styles.dot, { backgroundColor: tone === 'warn' ? colors.destructive : colors.mutedForeground }])} />
          )}
          <Text style={logicalStyle([styles.body, { color: colors.foreground, flex: 1 }])}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

export function ReplyCard({ reply }: { reply: ExerciseAssistantReply }) {
  useUiLanguage();
  const colors = useColors();
  const stop = reply.status === 'stop';
  const confLabel = reply.confidence === 'medium' ? tx('ثقة متوسطة') : tx('ثقة منخفضة');
  return (
    <View
      style={logicalStyle([styles.reply, { backgroundColor: colors.card, borderColor: stop ? colors.destructive : colors.border }])}
      accessibilityLabel={tx('رد المساعد، {0}', confLabel)}
    >
      <View style={logicalStyle(styles.replyMeta)}>
        <View style={logicalStyle([styles.badge, { backgroundColor: reply.confidence === 'medium' ? colors.accent : colors.muted }])}>
          <Feather name="bar-chart-2" size={12} color={reply.confidence === 'medium' ? colors.accentForeground : colors.mutedForeground} />
          <Text style={logicalStyle([styles.badgeText, { color: reply.confidence === 'medium' ? colors.accentForeground : colors.mutedForeground }])}>{confLabel}</Text>
        </View>
        <View style={logicalStyle([styles.badge, { backgroundColor: colors.muted }])}>
          <Feather name={reply.source === 'image' ? 'image' : 'type'} size={12} color={colors.mutedForeground} />
          <Text style={logicalStyle([styles.badgeText, { color: colors.mutedForeground }])}>{reply.source === 'image' ? tx('من صورة ثابتة') : tx('من الوصف')}</Text>
        </View>
        {stop ? (
          <View style={logicalStyle([styles.badge, { backgroundColor: colors.destructive }])}>
            <Text style={logicalStyle([styles.badgeText, { color: colors.destructiveForeground }])}>{tx('توقّف')}</Text>
          </View>
        ) : null}
      </View>
      {reply.exerciseName ? <Text style={logicalStyle([styles.replyTitle, { color: colors.foreground }])}>{reply.exerciseName}</Text> : null}
      <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>{reply.answer}</Text>

      {reply.clarificationQuestion ? (
        <View style={logicalStyle([styles.clarify, { backgroundColor: colors.carbs + '22', borderColor: colors.carbs }])}>
          <Feather name="help-circle" size={16} color={colors.carbs} />
          <View style={logicalStyle({ flex: 1, gap: 2 })}>
            <Text style={logicalStyle([styles.clarifyLabel, { color: colors.foreground }])}>
              {reply.status === 'needs_details' ? tx('أحتاج تفصيلًا قبل أن أكمل') : tx('سؤال للتوضيح')}
            </Text>
            <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>{reply.clarificationQuestion}</Text>
          </View>
        </View>
      ) : null}

      <ReplyList title={tx('العضلات المستهدفة')} icon="crosshair" items={reply.targetMuscles} />
      <ReplyList title={tx('التجهيز')} icon="tool" items={reply.setup} />
      {reply.seatGuidance ? (
        <View style={logicalStyle([styles.replySection, { borderTopColor: colors.border }])}>
          <View style={logicalStyle(styles.replyHead)}>
            <Feather name="sliders" size={14} color={colors.primary} />
            <Text style={logicalStyle([styles.replyHeadText, { color: colors.foreground }])}>{tx('ضبط المقعد والمحاذاة')}</Text>
          </View>
          <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>{reply.seatGuidance}</Text>
          <Text style={logicalStyle([styles.small, { color: colors.mutedForeground }])}>{tx('أرقام المقاعد تختلف بين الأجهزة؛ اضبط على جسمك لا على رقم ثابت.')}</Text>
        </View>
      ) : null}
      <ReplyList title={tx('خطوات الأداء')} icon="list" items={reply.steps} tone="numbered" />
      <ReplyList title={tx('ملاحظات من الصورة')} icon="eye" items={reply.observations} />
      <ReplyList title={tx('أخطاء شائعة')} icon="alert-triangle" items={reply.mistakes} tone="warn" />
      {reply.source === 'image' ? (
        <Text style={logicalStyle([styles.small, { color: colors.mutedForeground }])}>
          {tx('هذه قراءة لصورة ثابتة واحدة، لا تقييم لحركة كاملة.')}</Text>
      ) : null}
      <View style={logicalStyle([styles.safety, { borderColor: stop ? colors.destructive : colors.carbs }])}>
        <Feather name="shield" size={14} color={stop ? colors.destructive : colors.carbs} />
        <Text style={logicalStyle([styles.small, { color: colors.foreground, flex: 1 }])}>{reply.safetyNote}</Text>
      </View>
    </View>
  );
}

/* ---------- Access gate ---------- */

export function AccessGate({ onClose }: { onClose: () => void }) {
  useUiLanguage();
  const colors = useColors();
  const { isSignedIn } = useAuth();
  const { server, refreshServerStatus } = useSubscription();
  let icon: React.ComponentProps<typeof Feather>['name'] = 'lock';
  let title = '';
  let body = '';
  let action: { label: string; onPress: () => void; testID: string } | null = null;
  const loading = server.kind === 'loading' || server.kind === 'idle';

  if (!isSignedIn) {
    title = tx('جرّب التطبيق مجانًا');
    body = tx('المساعد يحتاج حسابًا. أنشئ حسابًا مجانيًا للمزامنة واستخدام ميزات الذكاء الاصطناعي.');
    action = { label: tx('إنشاء حساب مجاني'), testID: 'assistant-signup', onPress: () => { onClose(); router.push('/sign-up'); } };
  } else if (server.kind === 'signedOut') {
    title = tx('انتهت جلستك');
    body = tx('سجّل الدخول مجددًا ثم افتح المساعد.');
    action = { label: tx('تسجيل الدخول'), testID: 'assistant-signin', onPress: () => { onClose(); router.push('/sign-in'); } };
  } else if (loading) {
    icon = 'loader';
    title = tx('نتحقق من اشتراكك');
    body = tx('لحظات ويصبح المساعد جاهزًا إن كان اشتراكك فعّالًا.');
  } else if (server.kind === 'ok' && server.status.configured && !server.status.active) {
    title = tx('ميزة للمشتركين');
    body = tx('اشتراكك غير فعّال حاليًا. فعّل الاشتراك لتسأل عن الأجهزة وطريقة الأداء بالصورة والكتابة.');
    action = { label: tx('عرض الاشتراك'), testID: 'assistant-subscribe', onPress: () => { onClose(); router.push('/subscription'); } };
  } else {
    icon = 'wifi-off';
    title = server.kind === 'ok' ? tx('الاشتراكات غير مهيأة') : server.kind === 'offline' ? tx('لا يوجد اتصال') : tx('تعذّر التحقق من الاشتراك');
    body = server.kind === 'error' ? server.message : tx('لا يمكن استخدام المساعد قبل أن يؤكد الخادم اشتراكك.');
    action = { label: tx('إعادة التحقق'), testID: 'assistant-refresh-access', onPress: () => { void refreshServerStatus(); } };
  }

  return (
    <View style={logicalStyle([styles.gate, { backgroundColor: colors.card, borderColor: colors.border }])} accessibilityLiveRegion="polite">
      <View style={logicalStyle([styles.gateIcon, { backgroundColor: colors.secondary }])}>
        {loading && isSignedIn ? <ActivityIndicator color={colors.primary} /> : <Feather name={icon} size={22} color={colors.secondaryForeground} />}
      </View>
      <Text style={logicalStyle([styles.gateTitle, { color: colors.foreground }])}>{title}</Text>
      <Text style={logicalStyle([styles.gateBody, { color: colors.mutedForeground }])}>{body}</Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          testID={action.testID}
          style={logicalStyle(({ pressed }) => [styles.primaryBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }])}
        >
          <Text style={logicalStyle([styles.primaryBtnText, { color: colors.primaryForeground }])}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  entry: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, minHeight: 72 },
  entryIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  entryText: { flex: 1, alignItems: 'flex-end', gap: 3 },
  entryTitle: { fontSize: 16, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  entrySub: { fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  modal: { flex: 1 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  closeBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800', textAlign: 'right' },
  headerSub: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  scroll: { padding: 16, gap: 14 },
  intro: { gap: 8, paddingVertical: 12, alignItems: 'flex-end' },
  introTitle: { fontSize: 26, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  introBody: { fontSize: 14, lineHeight: 23, textAlign: 'right', writingDirection: 'rtl' },
  userBubble: { alignSelf: 'flex-end', maxWidth: '88%', padding: 12, borderRadius: 18, borderTopRightRadius: 6, gap: 4 },
  userMeta: { fontSize: 11, fontWeight: '700', textAlign: 'right', opacity: 0.8 },
  reply: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 10 },
  replyMeta: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  badge: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '800' },
  replyTitle: { fontSize: 19, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  replySection: { borderTopWidth: 1, paddingTop: 10, gap: 7 },
  replyHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  replyHeadText: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  replyRow: { flexDirection: 'row-reverse', gap: 9, alignItems: 'flex-start' },
  stepNum: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { fontSize: 11, fontWeight: '800' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  body: { fontSize: 14, lineHeight: 23, textAlign: 'right', writingDirection: 'rtl' },
  small: { fontSize: 12, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  clarify: { flexDirection: 'row-reverse', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1.5 },
  clarifyLabel: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  safety: { flexDirection: 'row-reverse', gap: 8, padding: 11, borderRadius: 14, borderWidth: 1 },
  gate: { alignItems: 'center', gap: 10, padding: 22, borderRadius: 22, borderWidth: 1, marginTop: 12 },
  gateIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  gateTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  gateBody: { fontSize: 13, lineHeight: 21, textAlign: 'center', writingDirection: 'rtl' },
  primaryBtn: { minHeight: 48, borderRadius: 14, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  primaryBtnText: { fontSize: 15, fontWeight: '800' },
  pending: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, borderWidth: 1 },
  textBtn: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' },
  problem: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10 },
  problemRow: { flexDirection: 'row-reverse', gap: 8, alignItems: 'flex-start' },
  problemActions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  smallBtn: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 12 },
  smallBtnText: { fontSize: 13, fontWeight: '800' },
  composer: { borderTopWidth: 1, paddingHorizontal: 12, paddingTop: 10, gap: 8 },
  intents: { flexDirection: 'row-reverse', gap: 6 },
  intent: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 36, borderRadius: 12, paddingHorizontal: 6 },
  intentText: { fontSize: 12, fontWeight: '800', flexShrink: 1 },
  photoBox: { flexDirection: 'row-reverse', gap: 10, borderWidth: 1, borderRadius: 14, padding: 8 },
  photo: { width: 76, height: 96, borderRadius: 10 },
  consentRow: { flexDirection: 'row-reverse', gap: 8, alignItems: 'flex-start' },
  check: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  consentText: { flex: 1, fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  removeRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, minHeight: 32 },
  note: { flexDirection: 'row-reverse', gap: 8, padding: 10, borderRadius: 12, alignItems: 'flex-start' },
  inputRow: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 8 },
  mediaCol: { gap: 6 },
  mediaBtn: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 94, maxHeight: 140, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingTop: 10, fontSize: 15, textAlign: 'right', writingDirection: 'rtl', textAlignVertical: 'top' },
  sendBtn: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  hintLine: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
});
