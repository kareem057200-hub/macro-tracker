'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { useUnsavedWork } from '@/lib/app-updates';
import { Feather } from '@/components/SafeFeather';
import { useAuth } from '@clerk/expo';
import {
  generateWorkoutPlan,
  useGenerateWorkoutPlan,
  type WorkoutPlannerInput,
  type WorkoutPlannerReply,
} from '@workspace/api-client-react';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccessGate } from '@/components/ExerciseAssistantViews';
import { useMacro } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { EQUIPMENT, getLibraryExercise, type Equipment } from '@/lib/exercise-library';
import { useSubscription } from '@/lib/subscriptions';
import { minutesText, plansFromProposal, weeklyDaysFromMessage } from '@/lib/workout-set-targets';

type Goal = WorkoutPlannerInput['goal'];
type Level = WorkoutPlannerInput['level'];

const GOALS: { id: Goal; label: string }[] = [
  { id: 'muscle', get label() { return tx('بناء عضل'); } }, { id: 'strength', get label() { return tx('قوة'); } },
  { id: 'fitness', get label() { return tx('لياقة عامة'); } }, { id: 'fat_loss', get label() { return tx('نزول دهون'); } },
];
const LEVELS: { id: Level; label: string }[] = [
  { id: 'beginner', get label() { return tx('مبتدئ'); } }, { id: 'intermediate', get label() { return tx('متوسط'); } }, { id: 'advanced', get label() { return tx('متقدم'); } },
];
const MINUTES = [30, 45, 60, 75, 90];
const DEADLINE_MS = 60_000;
const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

function statusOf(e: unknown) {
  if (e && typeof e === 'object' && 'status' in e) {
    const s = (e as { status?: unknown }).status;
    return typeof s === 'number' ? s : undefined;
  }
  return undefined;
}
function describe(e: unknown, timedOut: boolean): { message: string; action?: 'signin' | 'subscribe' } {
  if (timedOut) return { message: tx('تجاوز الطلب 60 ثانية. اختياراتك محفوظة، أعد المحاولة.') };
  switch (statusOf(e)) {
    case 400: return { message: tx('لم يقبل الخادم الطلب. اختصر ملاحظتك أو غيّر الاختيارات.') };
    case 401: return { message: tx('انتهت جلستك. سجّل الدخول مجددًا.'), action: 'signin' };
    case 402: return { message: tx('المخطط الأسبوعي للمشتركين فقط.'), action: 'subscribe' };
    case 429: return { message: tx('هناك طلب ذكاء اصطناعي آخر قيد المعالجة. انتظر قليلًا ثم أعد المحاولة.') };
    case 502: case 503: return { message: tx('المخطط غير متاح مؤقتًا. حاول بعد قليل.') };
    case undefined: return { message: tx('تعذر الاتصال. تحقق من الإنترنت.') };
    default: return { message: tx('خطأ غير متوقع ({0}).', statusOf(e)) };
  }
}

function Chip({ label, on, onPress, disabled, testID }: { label: string; on: boolean; onPress: () => void; disabled?: boolean; testID?: string }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={logicalStyle([s.chip, { backgroundColor: on ? colors.foreground : colors.muted, opacity: disabled ? 0.5 : 1 }])}
    >
      <Text style={logicalStyle([s.chipText, { color: on ? colors.background : colors.mutedForeground }])}>{label}</Text>
    </Pressable>
  );
}

export function WorkoutPlannerEntry({ onPress }: { onPress: () => void }) {
  useUiLanguage();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tx('خطط أسبوعك بالذكاء الاصطناعي')}
      onPress={onPress}
      testID="open-workout-planner"
      style={logicalStyle(({ pressed }) => [s.entry, { backgroundColor: colors.primary, opacity: pressed ? 0.88 : 1 }])}
    >
      <View style={logicalStyle([s.entryIcon, { backgroundColor: colors.primaryForeground }])}>
        <Feather name="calendar" size={19} color={colors.primary} />
      </View>
      <View style={logicalStyle({ flex: 1, alignItems: 'flex-end', gap: 3 })}>
        <Text style={logicalStyle([s.entryTitle, { color: colors.primaryForeground }])}>{tx('كم يوم تقدر تتمرن؟')}</Text>
        <Text style={logicalStyle([s.entrySub, { color: colors.primaryForeground }])}>{tx('اقتراح أسبوعي من المكتبة · تراجعه وتعدّله قبل الحفظ')}</Text>
      </View>
      <Feather name="chevron-left" size={18} color={colors.primaryForeground} />
    </Pressable>
  );
}

export default function WorkoutPlannerModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  useUiLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn, userId } = useAuth();
  const { server } = useSubscription();
  const { saveWorkoutPlans } = useMacro();
  const allowed = !!isSignedIn && server.kind === 'ok' && server.status.configured && server.status.active;
  const revoked = !isSignedIn || server.kind === 'signedOut' || (server.kind === 'ok' && (!server.status.active || !server.status.configured));

  const [days, setDays] = useState(3);
  const [minutes, setMinutes] = useState(60);
  const [goal, setGoal] = useState<Goal>('muscle');
  const [level, setLevel] = useState<Level>('beginner');
  const [equipment, setEquipment] = useState<Equipment[]>(['machine', 'dumbbell', 'cable']);
  const [message, setMessage] = useState('');
  const [proposal, setProposal] = useState<WorkoutPlannerReply | null>(null);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<{ message: string; action?: 'signin' | 'subscribe' } | null>(null);
  const [applied, setApplied] = useState<number | null>(null);
  const [confirmApply, setConfirmApply] = useState(false);
  useUnsavedWork('workout-planner', visible && (pending || !!proposal || !!message.trim()));
  const proposalSettingsRef = useRef('');
  const currentSettings = JSON.stringify({ days, minutes, goal, level, equipment });
  const settingsChanged = !!proposal && proposalSettingsRef.current !== currentSettings;
  useEffect(() => { setConfirmApply(false); }, [proposal, currentSettings, message]);

  const genRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const appliedRef = useRef(false);
  const proposalOwnerRef = useRef<string | null | undefined>(null);
  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  const mutation = useGenerateWorkoutPlan({
    mutation: {
      gcTime: 0,
      mutationFn: ({ data }) => {
        const signal = controllerRef.current?.signal;
        return new Promise<WorkoutPlannerReply>((resolve, reject) => {
          if (!signal || signal.aborted) { reject(new Error('aborted')); return; }
          const onAbort = () => reject(new Error('aborted'));
          signal.addEventListener('abort', onAbort, { once: true });
          generateWorkoutPlan(data, { signal }).then(
            (r) => { signal.removeEventListener('abort', onAbort); resolve(r); },
            (e) => { signal.removeEventListener('abort', onAbort); reject(e); },
          );
        });
      },
    },
  });
  const mutateRef = useRef(mutation.mutateAsync);
  mutateRef.current = mutation.mutateAsync;
  const resetMutationRef = useRef(mutation.reset);
  resetMutationRef.current = mutation.reset;

  const resetAll = useCallback(() => {
    genRef.current += 1;
    controllerRef.current?.abort();
    controllerRef.current = null;
    inFlightRef.current = false;
    appliedRef.current = false;
    proposalOwnerRef.current = null;
    resetMutationRef.current();
    setProposal(null);
    setMessage('');
    setPending(false);
    setProblem(null);
    setApplied(null);
    setConfirmApply(false);
    proposalSettingsRef.current = '';
  }, []);

  const close = useCallback(() => { resetAll(); onClose(); }, [resetAll, onClose]);

  const ownerRef = useRef(userId);
  useEffect(() => {
    if (ownerRef.current !== userId) { ownerRef.current = userId; resetAll(); }
  }, [userId, resetAll]);
  useEffect(() => { if (revoked) resetAll(); }, [revoked, resetAll]);
  useEffect(() => { if (!visible) resetAll(); }, [visible, resetAll]);
  useEffect(() => () => { genRef.current += 1; controllerRef.current?.abort(); }, []);

  const toggleEquipment = (id: Equipment) => {
    setEquipment((cur) => cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };

  const canSend = allowed && !pending && equipment.length > 0 && applied === null;

  const send = async () => {
    if (!canSend || inFlightRef.current) return;
    const text = message.trim().slice(0, 1500) || (proposal ? tx('عدّل الاقتراح حسب الاختيارات الجديدة.') : tx('أبغى جدول أسبوعي {0} أيام.', days));
    const inferredDays = weeklyDaysFromMessage(text);
    if (inferredDays === 7) { setProblem({ message: tx('المخطط يدعم حتى 6 أيام تدريب أسبوعيًا مع يوم راحة. اختر من يوم إلى 6 أيام.') }); return; }
    const requestedDays = inferredDays ?? days;
    if (inferredDays) setDays(inferredDays);
    inFlightRef.current = true;
    const gen = genRef.current;
    const owner = userIdRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, DEADLINE_MS);
    const data: WorkoutPlannerInput = {
      message: text, daysPerWeek: requestedDays, minutesPerSession: minutes, goal, level, equipment,
      ...(proposal ? { previousPlan: proposal } : {}),
    };
    setPending(true);
    setProblem(null);
    try {
      const reply = await mutateRef.current({ data });
      if (gen !== genRef.current || controllerRef.current !== controller || owner !== userIdRef.current) return;
      proposalOwnerRef.current = owner;
      proposalSettingsRef.current = JSON.stringify({ days: requestedDays, minutes, goal, level, equipment });
      setProposal(reply);
      setMessage('');
    } catch (e) {
      if (gen !== genRef.current || controllerRef.current !== controller) return;
      if (controller.signal.aborted && !timedOut) return;
      setProblem(describe(e, timedOut));
    } finally {
      clearTimeout(timer);
      resetMutationRef.current();
      if (gen === genRef.current && controllerRef.current === controller) {
        controllerRef.current = null;
        inFlightRef.current = false;
        setPending(false);
      }
    }
  };

  const cancel = () => {
    genRef.current += 1;
    controllerRef.current?.abort();
    controllerRef.current = null;
    inFlightRef.current = false;
    setPending(false);
    resetMutationRef.current();
    setProblem({ message: tx('أُلغي الطلب. اختياراتك ما زالت هنا.') });
  };

  const plans = proposal ? plansFromProposal(proposal, (id) => getLibraryExercise(id), makeId, new Date().toISOString()) : [];

  const apply = () => {
    if (!proposal || appliedRef.current || pending || !allowed) return;
    if (settingsChanged) { setProblem({ message: tx('تغيّرت اختياراتك. اضغط «عدّل الاقتراح» قبل الاعتماد.') }); return; }
    if (proposalOwnerRef.current !== userIdRef.current) {
      setProblem({ message: tx('تغيّر الحساب. اطلب اقتراحًا جديدًا.') });
      setProposal(null);
      return;
    }
    if (plans.length === 0) { setProblem({ message: tx('لا يحتوي الاقتراح على تمارين صالحة من المكتبة. اطلب تعديلًا.') }); return; }
    if (proposal.days.some(day => day.exercises.some(ex => !getLibraryExercise(ex.libraryId)))) {
      setProblem({ message: tx('بعض تمارين الاقتراح غير متاحة في نسختك. حدّث التطبيق أو اطلب اقتراحًا جديدًا؛ لم يُحفظ جدول جزئي.') });
      return;
    }
    if (!confirmApply) { setConfirmApply(true); return; }
    const fresh = plansFromProposal(proposal, (id) => getLibraryExercise(id), makeId, new Date().toISOString());
    if (fresh.length !== proposal.days.length) return;
    appliedRef.current = true;
    saveWorkoutPlans(fresh);
    setConfirmApply(false);
    setApplied(fresh.length);
  };

  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  const locked = pending || applied !== null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={close}>
      <View style={logicalStyle([s.modal, { backgroundColor: colors.background, paddingTop: topPad }])}>
        <View style={logicalStyle([s.header, { borderBottomColor: colors.border }])}>
          <Pressable accessibilityRole="button" accessibilityLabel={tx('إغلاق المخطط')} onPress={close} hitSlop={8} testID="planner-close"
            style={logicalStyle([s.closeBtn, { backgroundColor: colors.muted }])}>
            <Feather name="x" size={19} color={colors.foreground} />
          </Pressable>
          <View style={logicalStyle({ flex: 1, alignItems: 'flex-end' })}>
            <Text style={logicalStyle([s.headerTitle, { color: colors.foreground }])}>{tx('مخطط الأسبوع')}</Text>
            <Text style={logicalStyle([s.small, { color: colors.mutedForeground }])}>{tx('لا شيء يُحفظ قبل موافقتك')}</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={[s.scroll, { paddingBottom: bottomPad + 24 }]} keyboardShouldPersistTaps="handled">
          {!allowed ? <AccessGate onClose={close} /> : (
            <>
              <View style={logicalStyle([s.panel, { backgroundColor: colors.card, borderColor: colors.border }])}>
                <Text style={logicalStyle([s.label, { color: colors.foreground }])}>{tx('أيام التمرين في الأسبوع')}</Text>
                <View style={logicalStyle(s.dayRow)} accessibilityRole="radiogroup">
                  {[1, 2, 3, 4, 5, 6].map((d) => {
                    const on = d === days;
                    return (
                      <Pressable key={d} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: locked }}
                        accessibilityLabel={tx('{0} أيام', d)} disabled={locked} onPress={() => setDays(d)} testID={`planner-days-${d}`}
                        style={logicalStyle([s.dayBtn, { backgroundColor: on ? colors.primary : colors.muted }])}>
                        <Text style={logicalStyle([s.dayNum, { color: on ? colors.primaryForeground : colors.foreground }])}>{d}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={logicalStyle([s.label, { color: colors.foreground }])}>{tx('مدة الجلسة')}</Text>
                <View style={logicalStyle(s.wrap)}>{MINUTES.map((m) => <Chip key={m} label={tx('{0} د', m)} on={m === minutes} disabled={locked} onPress={() => setMinutes(m)} />)}</View>
                <Text style={logicalStyle([s.label, { color: colors.foreground }])}>{tx('هدفك')}</Text>
                <View style={logicalStyle(s.wrap)}>{GOALS.map((g) => <Chip key={g.id} label={g.label} on={g.id === goal} disabled={locked} onPress={() => setGoal(g.id)} />)}</View>
                <Text style={logicalStyle([s.label, { color: colors.foreground }])}>{tx('مستواك')}</Text>
                <View style={logicalStyle(s.wrap)}>{LEVELS.map((l) => <Chip key={l.id} label={l.label} on={l.id === level} disabled={locked} onPress={() => setLevel(l.id)} />)}</View>
                <Text style={logicalStyle([s.label, { color: colors.foreground }])}>{tx('المتوفر في ناديك')}</Text>
                <View style={logicalStyle(s.wrap)}>{EQUIPMENT.map((e) => <Chip key={e.id} label={e.label} on={equipment.includes(e.id)} disabled={locked} onPress={() => toggleEquipment(e.id)} testID={`planner-eq-${e.id}`} />)}</View>
                {equipment.length === 0 ? <Text style={logicalStyle([s.small, { color: colors.destructive }])}>{tx('اختر نوع معدات واحدًا على الأقل.')}</Text> : null}
              </View>

              {proposal ? (
                <View style={logicalStyle({ gap: 12 })}>
                  <View style={logicalStyle([s.panel, { backgroundColor: colors.accent, borderColor: colors.accent }])}>
                    <Text style={logicalStyle([s.proposalTitle, { color: colors.accentForeground }])}>{proposal.title}</Text>
                    <Text style={logicalStyle([s.body, { color: colors.accentForeground }])}>{proposal.summary}</Text>
                  </View>
                  {proposal.days.map((day) => (
                    <View key={`${day.dayNumber}-${day.title}`} style={logicalStyle([s.panel, { backgroundColor: colors.card, borderColor: colors.border }])}>
                      <View style={logicalStyle(s.dayHead)}>
                        <View style={logicalStyle([s.badge, { backgroundColor: colors.primary }])}>
                          <Text style={logicalStyle([s.badgeText, { color: colors.primaryForeground }])}>{day.dayNumber}</Text>
                        </View>
                        <View style={logicalStyle({ flex: 1, alignItems: 'flex-end' })}>
                          <Text style={logicalStyle([s.dayTitle, { color: colors.foreground }])}>{day.title}</Text>
                          <Text style={logicalStyle([s.small, { color: colors.mutedForeground }])}>{day.focus}</Text>
                        </View>
                      </View>
                      {day.exercises.map((ex, i) => {
                        const lib = getLibraryExercise(ex.libraryId);
                        return (
                          <View key={`${ex.libraryId}-${i}`} style={logicalStyle([s.exRow, { borderTopColor: colors.border }])}>
                            <Text style={logicalStyle([s.exName, { color: lib ? colors.foreground : colors.mutedForeground }])}>
                              {lib ? lib.name : tx('تمرين غير موجود في المكتبة · لن يُضاف')}
                            </Text>
                            <Text style={logicalStyle([s.small, { color: colors.mutedForeground }])}>
                              {ex.sets} × {ex.reps} {tx(' · راحة ')}{minutesText(ex.restSeconds)} {tx(' د')}{lib ? ` · ${lib.target}` : ''}
                            </Text>
                            {ex.note ? <Text style={logicalStyle([s.small, { color: colors.mutedForeground }])}>{ex.note}</Text> : null}
                          </View>
                        );
                      })}
                    </View>
                  ))}
                  <View style={logicalStyle([s.note, { backgroundColor: colors.muted }])}>
                    <Feather name="shield" size={14} color={colors.foreground} />
                    <Text style={logicalStyle([s.small, { color: colors.foreground, flex: 1 }])}>{proposal.safetyNote}</Text>
                  </View>
                </View>
              ) : !pending ? (
                <Text style={logicalStyle([s.body, { color: colors.mutedForeground, textAlign: 'center' }])}>
                  {tx('اختر أيامك ثم اطلب الاقتراح. تقدر تعدّله بالكلام بعدها: «خفّف الأرجل»، «بدون بار»…')}</Text>
              ) : null}

              {pending ? (
                <View style={logicalStyle([s.pending, { backgroundColor: colors.card, borderColor: colors.border }])} accessibilityLiveRegion="polite">
                  <ActivityIndicator color={colors.primary} />
                  <Text style={logicalStyle([s.small, { color: colors.mutedForeground, flex: 1 }])}>{proposal ? tx('نعدّل الاقتراح…') : tx('نبني أسبوعك من المكتبة…')}</Text>
                  <Pressable accessibilityRole="button" onPress={cancel} testID="planner-cancel" style={logicalStyle({ padding: 8 })}>
                    <Text style={logicalStyle({ color: colors.destructive, fontWeight: '800', fontSize: 13 })}>{tx('إلغاء')}</Text>
                  </Pressable>
                </View>
              ) : null}

              {problem ? (
                <View style={logicalStyle([s.problem, { borderColor: colors.destructive, backgroundColor: colors.card }])} accessibilityLiveRegion="assertive">
                  <Feather name="alert-circle" size={16} color={colors.destructive} />
                  <Text style={logicalStyle([s.body, { color: colors.foreground, flex: 1 }])}>{problem.message}</Text>
                  {problem.action ? (
                    <Pressable accessibilityRole="button" onPress={() => { close(); router.push(problem.action === 'signin' ? '/sign-in' : '/subscription'); }}
                      style={logicalStyle([s.smallBtn, { backgroundColor: colors.secondary }])}>
                      <Text style={logicalStyle([s.smallBtnText, { color: colors.secondaryForeground }])}>{problem.action === 'signin' ? tx('تسجيل الدخول') : tx('الاشتراك')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              {applied !== null ? (
                <View style={logicalStyle([s.panel, { backgroundColor: colors.accent, borderColor: colors.accent, alignItems: 'center' }])} accessibilityLiveRegion="polite">
                  <Feather name="check-circle" size={22} color={colors.accentForeground} />
                  <Text style={logicalStyle([s.proposalTitle, { color: colors.accentForeground, textAlign: 'center' }])}>{tx('أُضيفت ')}{applied} {tx(' جداول')}</Text>
                  <Text style={logicalStyle([s.small, { color: colors.accentForeground, textAlign: 'center' }])}>{tx('عدّل وزن كل مجموعة من زر التعديل في كل جدول.')}</Text>
                  <Pressable accessibilityRole="button" onPress={close} testID="planner-done" style={logicalStyle([s.smallBtn, { backgroundColor: colors.primary }])}>
                    <Text style={logicalStyle([s.smallBtnText, { color: colors.primaryForeground }])}>{tx('تم')}</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={logicalStyle({ gap: 10 })}>
                  {proposal ? (
                    <TextInput
                      value={message}
                      onChangeText={setMessage}
                      editable={!pending}
                      maxLength={1500}
                      multiline
                      placeholder={tx('اطلب تعديلًا: مثلًا «أبغى يوم أرجل واحد بس» (اختياري)')}
                      placeholderTextColor={colors.mutedForeground}
                      accessibilityLabel={tx('طلب تعديل على الاقتراح')}
                      testID="planner-revise-input"
                      style={logicalStyle([s.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }])}
                    />
                  ) : (
                    <TextInput
                      value={message}
                      onChangeText={setMessage}
                      editable={!pending}
                      maxLength={1500}
                      multiline
                      placeholder={tx('ملاحظات (اختياري): إصابة بالكتف، أفضّل الأجهزة…')}
                      placeholderTextColor={colors.mutedForeground}
                      accessibilityLabel={tx('ملاحظات للمخطط')}
                      testID="planner-message"
                      style={logicalStyle([s.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }])}
                    />
                  )}
                  <Pressable accessibilityRole="button" accessibilityState={{ disabled: !canSend }} disabled={!canSend}
                    onPress={() => { void send(); }} testID="planner-generate"
                    style={logicalStyle([s.bigBtn, { backgroundColor: proposal ? colors.secondary : colors.primary, opacity: canSend ? 1 : 0.5 }])}>
                    <Feather name={proposal ? 'refresh-cw' : 'zap'} size={17} color={proposal ? colors.secondaryForeground : colors.primaryForeground} />
                    <Text style={logicalStyle([s.bigBtnText, { color: proposal ? colors.secondaryForeground : colors.primaryForeground }])}>
                      {proposal ? tx('عدّل الاقتراح') : tx('اقترح أسبوعي')}
                    </Text>
                  </Pressable>
                  {proposal ? (
                    <>
                    {confirmApply ? (
                      <View style={logicalStyle({ gap: 8 })}>
                        <Text style={logicalStyle([s.small, { color: colors.foreground, textAlign: 'right' }])}>
                          {tx('ستُضاف ')}{plans.length} {tx(' جداول جديدة. لن يُحذف أو يُعدّل أي جدول أو سجل موجود. الأوزان تبدأ صفرًا لتعدّلها لكل مجموعة.')}</Text>
                        <Pressable accessibilityRole="button" onPress={() => setConfirmApply(false)} testID="planner-cancel-apply">
                          <Text style={logicalStyle([s.small, { color: colors.primary, textAlign: 'right' }])}>{tx('إلغاء الإضافة')}</Text>
                        </Pressable>
                      </View>
                    ) : null}
                    <Pressable accessibilityRole="button" accessibilityState={{ disabled: pending }} disabled={pending}
                      onPress={apply} testID="planner-apply"
                      style={logicalStyle([s.bigBtn, { backgroundColor: colors.primary, opacity: pending ? 0.5 : 1 }])}>
                      <Feather name="check" size={17} color={colors.primaryForeground} />
                      <Text style={logicalStyle([s.bigBtnText, { color: colors.primaryForeground }])}>{confirmApply ? tx('تأكيد إضافة') : tx('اعتمد وأضف')} {plans.length} {tx(' جداول')}</Text>
                    </Pressable>
                    </>
                  ) : null}
                </View>
              )}
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  entry: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, minHeight: 68 },
  entryIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  entryTitle: { fontSize: 16, fontWeight: '800', textAlign: 'right' },
  entrySub: { fontSize: 12, textAlign: 'right', writingDirection: 'rtl', opacity: 0.9 },
  modal: { flex: 1 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1 },
  closeBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', textAlign: 'right' },
  scroll: { padding: 18, gap: 16 },
  panel: { borderWidth: 1, borderRadius: 20, padding: 14, gap: 10 },
  label: { fontSize: 13, fontWeight: '800', textAlign: 'right', marginTop: 4 },
  dayRow: { flexDirection: 'row-reverse', gap: 8 },
  dayBtn: { flex: 1, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: 18, fontWeight: '800' },
  wrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 19, justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '700' },
  proposalTitle: { fontSize: 17, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  body: { fontSize: 14, lineHeight: 22, textAlign: 'right', writingDirection: 'rtl' },
  small: { fontSize: 12, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  dayHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  badge: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 15, fontWeight: '800' },
  dayTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  exRow: { borderTopWidth: 1, paddingTop: 8, gap: 2, alignItems: 'flex-end' },
  exName: { fontSize: 14, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  note: { flexDirection: 'row-reverse', gap: 8, padding: 12, borderRadius: 14, alignItems: 'flex-start' },
  pending: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, padding: 12 },
  problem: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 16, padding: 12, flexWrap: 'wrap' },
  smallBtn: { paddingHorizontal: 14, minHeight: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  smallBtnText: { fontSize: 13, fontWeight: '800' },
  input: { minHeight: 64, borderWidth: 1, borderRadius: 16, padding: 12, fontSize: 14, textAlign: 'right', writingDirection: 'rtl', textAlignVertical: 'top' },
  bigBtn: { minHeight: 52, borderRadius: 16, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  bigBtnText: { fontSize: 15, fontWeight: '800' },
});
