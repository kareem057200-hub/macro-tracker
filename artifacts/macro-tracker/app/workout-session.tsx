'use no memo';
import { tx, useUiLanguage, uiLocale , logicalStyle} from '@/lib/i18n';
import { useUnsavedWork } from '@/lib/app-updates';
import { Feather } from '@/components/SafeFeather';
import { router, useNavigation } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { ActionButton, Card, Field, Heading, Page, SmallTag, VirtualizedPage } from '@/components/MacroUI';
import WorkoutLiveCoach from '@/components/WorkoutLiveCoach';
import { useMacro, type WorkoutSessionExercise, type WorkoutSet, type WorkoutSetUpdate } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import ExerciseGuideModal, { isHoldExercise } from '@/components/ExerciseGuide';
import { getLibraryExercise } from '@/lib/exercise-library';
import { useWorkoutConfirmation } from '@/components/WorkoutConfirmation';
import { MAX_SETS, validateSessionField } from '@/lib/workout-set-targets';
import { findRecentExercisePerformances } from '@/lib/workout-comparison';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { cancelWorkoutRestAlert, findScheduledWorkoutRestAlert, scheduleWorkoutRestAlert } from '@/lib/workout-rest-alerts';
import {
  clearRestClock,
  loadRestClock,
  loadRestClockDetails,
  saveRestClock,
  type RestClockDetails,
} from '@/lib/workout-rest-clock';
import { openAndroidExactAlarmSettings } from '@/lib/android-notification-settings';

type SetField = 'reps' | 'weightKg' | 'restMinutes';
type CompletedWorkoutSummary = { planName: string; completedSets: number; totalSets: number; exerciseCount: number };
type WorkoutRestActivityContent = {
  title: string;
  exerciseName: string;
  nextSetLabel: string;
  startedAt: number;
  endsAt: number;
};

function WorkoutCoachFallback() {
  const colors = useColors();
  return (
    <Card style={logicalStyle({ gap: 8 })}>
      <Text style={logicalStyle({ color: colors.foreground, fontWeight: '800', textAlign: 'right' })}>
        {tx('تعذر تشغيل مدرب الكاميرا')}
      </Text>
      <Text style={logicalStyle({ color: colors.mutedForeground, lineHeight: 20, textAlign: 'right' })}>
        {tx('جلسة التمرين محفوظة. يمكنك متابعة تسجيل الأوزان والعدات بدون المدرب المباشر.')}
      </Text>
    </Card>
  );
}

function WorkoutSessionFallback() {
  const colors = useColors();
  return (
    <Page>
      <Card style={logicalStyle({ gap: 14, alignItems: 'center' })}>
        <Text style={logicalStyle({ color: colors.foreground, fontSize: 18, fontWeight: '800', textAlign: 'center' })}>
          {tx('تعذر عرض جلسة التمرين')}
        </Text>
        <Text style={logicalStyle({ color: colors.mutedForeground, lineHeight: 21, textAlign: 'center' })}>
          {tx('تقدمك محفوظ تلقائيًا. ارجع إلى تماريني ثم افتح الجلسة من جديد.')}
        </Text>
        <ActionButton title={tx('العودة إلى تماريني')} onPress={() => router.replace('/workouts')} />
      </Card>
    </Page>
  );
}

function completionEncouragement(completedSets: number) {
  switch (completedSets % 5) {
    case 0: return tx('أحسنت! التزامك اليوم يصنع فرقًا أكبر من أي يوم مثالي ✨');
    case 1: return tx('أنجزت ما وعدت به نفسك. خذ وقتك للتعافي وارجع أقوى.');
    case 2: return tx('كل جلسة مكتملة خطوة واضحة نحو هدفك. عمل رائع 🌟');
    case 3: return tx('قوتك تظهر في الاستمرار، وليس في يوم واحد فقط 💪');
    default: return tx('تمرينك اكتمل. احتفل بتقدمك واستعد للجلسة القادمة.');
  }
}

function clockLabel(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainder = (seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function numericText(set: WorkoutSet, field: SetField) {
  if (field === 'restMinutes') {
    const minutes = set.restSeconds / 60;
    return Number.isInteger(minutes) ? String(minutes) : minutes.toFixed(1);
  }
  return String(set[field]);
}

function formatSetPerformance(set: Pick<WorkoutSet, 'weightKg' | 'reps'>, holdExercise: boolean) {
  const weight = set.weightKg > 0
    ? tx('{0} كغ', set.weightKg.toLocaleString(uiLocale()))
    : tx('وزن الجسم');
  const countLabel = holdExercise ? tx('ثواني') : tx('تكرار');
  return `${weight} × ${set.reps.toLocaleString(uiLocale())} ${countLabel}`;
}

function formatDifference(current: number, previous: number, unit: string) {
  const difference = Math.round((current - previous) * 10) / 10;
  if (difference === 0) return tx('ثابت');
  const sign = difference > 0 ? '+' : '−';
  return `${sign}${Math.abs(difference).toLocaleString(uiLocale())} ${tx(unit)}`;
}

export default function WorkoutSessionScreen() {
  return (
    <ErrorBoundary
      FallbackComponent={WorkoutSessionFallback}
      onError={(error) => console.error('Workout session screen error:', error.name)}
    >
      <WorkoutSessionContent />
    </ErrorBoundary>
  );
}

function WorkoutSessionContent() {
  useUiLanguage();
  const colors = useColors();
  const navigation = useNavigation();
  const {
    ready,
    activeWorkout,
    updateWorkoutSet,
    addWorkoutSet,
    removeWorkoutSet,
    finishWorkout,
    discardWorkout,
    workoutSessions,
  } = useMacro();
  const { confirm, dialog: confirmationDialog } = useWorkoutConfirmation(activeWorkout?.id ?? 'none');
  const confirmRef = useRef(confirm);
  const activeWorkoutIdRef = useRef<string | null>(activeWorkout?.id ?? null);
  const restClockWorkoutIdRef = useRef<string | null>(null);
  const restClockWriteQueueRef = useRef<Promise<void>>(Promise.resolve());
  const restClockRestoreGenerationRef = useRef(0);
  activeWorkoutIdRef.current = activeWorkout?.id ?? null;
  const allowRouteRemovalRef = useRef(false);
  confirmRef.current = confirm;
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const restHapticEndRef = useRef<number | null>(null);
  const restEndRef = useRef<number | null>(null);
  const restNotificationIdRef = useRef<string | null>(null);
  const restNotificationGenerationRef = useRef(0);
  const restPermissionNoticeShownRef = useRef(false);
  const restPresentationRef = useRef<WorkoutRestActivityContent | null>(null);
  const [inputDrafts, setInputDrafts] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [guide, setGuide] = useState<{ id: string; seatNote?: string } | null>(null);
  const [completionSummary, setCompletionSummary] = useState<CompletedWorkoutSummary | null>(null);
  useUnsavedWork('workout-session', !!activeWorkout);

  const enqueueRestClockWrite = useCallback((operation: () => Promise<void>) => {
    restClockWriteQueueRef.current = restClockWriteQueueRef.current
      .catch(() => {})
      .then(operation);
  }, []);

  const clearStoredRestClock = useCallback(() => {
    const workoutId = restClockWorkoutIdRef.current ?? activeWorkoutIdRef.current;
    restClockWorkoutIdRef.current = null;
    if (workoutId) enqueueRestClockWrite(() => clearRestClock(AsyncStorage, workoutId));
  }, [enqueueRestClockWrite]);

  const clearRestLockScreen = useCallback(() => {
    restPresentationRef.current = null;
    if (Platform.OS === 'ios') {
      void import('@/lib/widgets/ios-widgets')
        .then(({ endWorkoutRestLiveActivities }) => endWorkoutRestLiveActivities())
        .catch(() => {});
    }
  }, []);

  const showRestLockScreen = useCallback((
    endsAt: number,
    details: RestClockDetails,
  ) => {
    const exerciseName = details.exerciseName?.trim() || tx('راحة بين مجموعات التمرين');
    const content: WorkoutRestActivityContent = {
      title: tx('وقت الراحة'),
      exerciseName,
      nextSetLabel: details.nextSetNumber
        ? tx('المجموعة التالية: {0}', details.nextSetNumber.toLocaleString(uiLocale()))
        : tx('تابع راحتك قبل المجموعة التالية'),
      startedAt: details.startedAt,
      endsAt,
    };
    restPresentationRef.current = content;
    if (Platform.OS === 'ios') {
      void import('@/lib/widgets/ios-widgets')
        .then(({ showWorkoutRestLiveActivity }) => showWorkoutRestLiveActivity(content))
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!activeWorkout) return undefined;
    return navigation.addListener('beforeRemove', (event) => {
      if (allowRouteRemovalRef.current) {
        allowRouteRemovalRef.current = false;
        return;
      }
      event.preventDefault();
      confirmRef.current({
        title: tx('مغادرة جلسة التدريب؟'),
        message: tx('سيُحفظ تقدمك تلقائيًا، ويمكنك العودة وإكمال التمرين من صفحة تماريني.'),
        label: tx('مغادرة مع حفظ التقدم'),
        onConfirm: () => {
          allowRouteRemovalRef.current = true;
          navigation.dispatch(event.data.action);
          setTimeout(() => { allowRouteRemovalRef.current = false; }, 0);
        },
      });
    });
  }, [activeWorkout, navigation]);

  useEffect(() => {
    if (restEndsAt === null) return undefined;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= restEndsAt) {
        if (restHapticEndRef.current !== restEndsAt) {
          restHapticEndRef.current = restEndsAt;
          if (Platform.OS !== 'web') {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
        }
        restEndRef.current = null;
        clearStoredRestClock();
        clearRestLockScreen();
        const notificationId = restNotificationIdRef.current;
        restNotificationIdRef.current = null;
        restNotificationGenerationRef.current += 1;
        if (notificationId) void cancelWorkoutRestAlert(notificationId).catch(() => {});
        setRestEndsAt(null);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [restEndsAt, clearStoredRestClock, clearRestLockScreen]);

  const cancelRestNotification = useCallback(() => {
    restNotificationGenerationRef.current += 1;
    const notificationId = restNotificationIdRef.current;
    restNotificationIdRef.current = null;
    return notificationId ? cancelWorkoutRestAlert(notificationId).catch(() => {}) : Promise.resolve();
  }, []);

  const scheduleRestNotification = useCallback((endsAt: number) => {
    const cancellation = cancelRestNotification();
    const generation = restNotificationGenerationRef.current;
    void cancellation.then(() => {
      if (generation !== restNotificationGenerationRef.current || restEndRef.current !== endsAt) return null;
      return scheduleWorkoutRestAlert(endsAt, activeWorkoutIdRef.current ?? undefined);
    }).then((result) => {
      if (!result || generation !== restNotificationGenerationRef.current || restEndRef.current !== endsAt) {
        if (result?.kind === 'scheduled') void cancelWorkoutRestAlert(result.notificationId).catch(() => {});
        return;
      }
      if (result.kind === 'unsupported') return;
      if (result.kind === 'permission-denied') {
        if (!restPermissionNoticeShownRef.current) {
          restPermissionNoticeShownRef.current = true;
          Alert.alert(
            tx('إشعارات الراحة غير مفعلة'),
            tx('المؤقت سيعمل، لكن يلزم السماح بالإشعارات ليصلك تنبيه عند انتهاء الراحة خارج التطبيق.'),
            [
              { text: tx('إغلاق'), style: 'cancel' },
              ...(!result.canAskAgain
                ? [{ text: tx('افتح إعدادات الإشعارات'), onPress: () => { void Linking.openSettings().catch(() => {}); } }]
                : []),
              ...(Platform.OS === 'android'
                ? [{ text: tx('ضبط التنبيه الدقيق'), onPress: () => { void openAndroidExactAlarmSettings().catch(() => {}); } }]
                : []),
            ],
          );
        }
        return;
      }
      restNotificationIdRef.current = result.notificationId;
    }).catch(() => {
      if (generation !== restNotificationGenerationRef.current || restEndRef.current !== endsAt) return;
      if (!restPermissionNoticeShownRef.current) {
        restPermissionNoticeShownRef.current = true;
        Alert.alert(
          tx('تعذر جدولة تنبيه الراحة'),
          tx('تحقق من إذن الإشعارات وإعدادات الهاتف. سيبقى مؤقت الراحة ظاهرًا داخل التطبيق.'),
        );
      }
    });
  }, [cancelRestNotification]);

  useEffect(() => {
    if (!ready || !activeWorkout) return undefined;
    const workoutId = activeWorkout.id;
    const generation = ++restClockRestoreGenerationRef.current;
    let cancelled = false;
    void (async () => {
      const endsAt = await loadRestClock(AsyncStorage, workoutId);
      if (cancelled || generation !== restClockRestoreGenerationRef.current) return;
      if (endsAt === null) {
        clearRestLockScreen();
        const staleNotificationId = await findScheduledWorkoutRestAlert(workoutId).catch(() => null);
        if (!cancelled && staleNotificationId) {
          await cancelWorkoutRestAlert(staleNotificationId).catch(() => {});
        }
        return;
      }
      const details = await loadRestClockDetails(AsyncStorage, workoutId, endsAt).catch(() => null);
      if (cancelled || generation !== restClockRestoreGenerationRef.current) return;
      restClockWorkoutIdRef.current = workoutId;
      restEndRef.current = endsAt;
      setNow(Date.now());
      setRestEndsAt(endsAt);
      showRestLockScreen(endsAt, details ?? {
        startedAt: Date.now(),
        exerciseName: tx('راحة بين مجموعات التمرين'),
      });
      const notificationId = await findScheduledWorkoutRestAlert(workoutId).catch(() => null);
      if (cancelled || generation !== restClockRestoreGenerationRef.current) return;
      if (notificationId) {
        restNotificationIdRef.current = notificationId;
      } else {
        scheduleRestNotification(endsAt);
      }
    })().catch(() => {});
    return () => {
      cancelled = true;
      if (restClockRestoreGenerationRef.current === generation) restClockRestoreGenerationRef.current += 1;
    };
  }, [ready, activeWorkout?.id, scheduleRestNotification, showRestLockScreen, clearRestLockScreen]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      const endsAt = restEndRef.current;
      if (state === 'active' && endsAt !== null && endsAt > Date.now()) {
        // Recreate the alarm after returning from Android settings or another app.
        scheduleRestNotification(endsAt);
      }
    });
    return () => subscription.remove();
  }, [scheduleRestNotification]);

  const stopRestTimer = () => {
    restClockRestoreGenerationRef.current += 1;
    restEndRef.current = null;
    clearStoredRestClock();
    clearRestLockScreen();
    cancelRestNotification();
    setRestEndsAt(null);
    setNow(Date.now());
  };

  const startRestTimer = (seconds: number, exerciseName?: string, nextSetNumber?: number) => {
    const endsAt = Date.now() + seconds * 1000;
    const startedAt = Date.now();
    const details: RestClockDetails = {
      startedAt,
      ...(exerciseName ? { exerciseName } : {}),
      ...(nextSetNumber ? { nextSetNumber } : {}),
    };
    restClockRestoreGenerationRef.current += 1;
    if (activeWorkoutIdRef.current) {
      restClockWorkoutIdRef.current = activeWorkoutIdRef.current;
      const workoutId = activeWorkoutIdRef.current;
      enqueueRestClockWrite(() => saveRestClock(AsyncStorage, workoutId, endsAt, startedAt, details));
    }
    restEndRef.current = endsAt;
    setNow(startedAt);
    restHapticEndRef.current = null;
    setRestEndsAt(endsAt);
    showRestLockScreen(endsAt, details);
    scheduleRestNotification(endsAt);
  };

  const totalSets = activeWorkout?.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0) ?? 0;
  const completedSets = activeWorkout?.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length,
    0,
  ) ?? 0;
  const remainingRest = restEndsAt === null ? 0 : Math.max(0, Math.ceil((restEndsAt - now) / 1000));

  const updateField = (
    exerciseId: string,
    setId: string,
    field: SetField,
    text: string,
  ) => {
    const key = `${setId}:${field}`;
    setInputDrafts((current) => ({ ...current, [key]: text }));
    const normalized = text.trim();
    const hold = isHoldExercise(activeWorkout?.exercises.find((exercise) => exercise.id === exerciseId)?.libraryId);
    const { error, value } = validateSessionField(field, normalized, hold);
    setFieldErrors((current) => {
      const next = { ...current };
      if (error) next[key] = error; else delete next[key];
      return next;
    });
    if (error || value === null) return;

    const update: WorkoutSetUpdate = field === 'restMinutes'
      ? { restSeconds: Math.round(value * 60) }
      : field === 'reps'
        ? { reps: value, ...(value < 1 ? { completed: false } : {}) }
        : { weightKg: value };
    updateWorkoutSet(exerciseId, setId, update);
  };

  const clearDraft = (setId: string, field: SetField) => {
    const key = `${setId}:${field}`;
    const draft = inputDrafts[key];
    if (draft !== undefined) {
      const hold = isHoldExercise(activeWorkout?.exercises.find((exercise) => exercise.sets.some((set) => set.id === setId))?.libraryId);
      const { error } = validateSessionField(field, draft.trim(), hold);
      if (error) {
        // Keep the typed text visible with an actionable error instead of silently reverting.
        setFieldErrors((current) => ({ ...current, [key]: draft.trim() ? error : tx('الحقل فارغ · اكتب رقمًا') }));
        return;
      }
    }
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setInputDrafts((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const setHasError = (setId: string) => Object.keys(fieldErrors).some((key) => key.startsWith(`${setId}:`));
  const invalidCount = activeWorkout
    ? activeWorkout.exercises.reduce((sum, exercise) => sum + exercise.sets.filter((set) => setHasError(set.id)).length, 0)
    : 0;

  const markSetComplete = (exerciseId: string, set: WorkoutSet) => {
    if (set.completed) {
      updateWorkoutSet(exerciseId, set.id, { completed: false });
      stopRestTimer();
      return;
    }
    if (setHasError(set.id)) {
      Alert.alert(tx('صحّح أرقام المجموعة'), tx('أحد الحقول فيه رقم غير صالح (موضح بالأحمر). صحّحه قبل الإكمال.'));
      return;
    }
    if (!Number.isInteger(set.reps) || set.reps < 1 || set.weightKg < 0 || set.restSeconds < 0) {
      if (set.reps < 1) setFieldErrors(current => ({ ...current, [`${set.id}:reps`]: tx('أدخل تكرارًا واحدًا على الأقل قبل إكمال المجموعة') }));
      Alert.alert(tx('راجع بيانات المجموعة'), tx('أدخل تكرارًا واحدًا على الأقل، ووزنًا وراحة لا يقلان عن صفر.'));
      return;
    }
    updateWorkoutSet(exerciseId, set.id, { completed: true });
    if (set.restSeconds > 0) {
      const exerciseIndex = activeWorkout?.exercises.findIndex((exercise) => exercise.id === exerciseId) ?? -1;
      const exercise = exerciseIndex >= 0 ? activeWorkout?.exercises[exerciseIndex] : undefined;
      const setIndex = exercise?.sets.findIndex((candidate) => candidate.id === set.id) ?? -1;
      const nextSet = exercise && setIndex >= 0 ? exercise.sets[setIndex + 1] : undefined;
      const nextExercise = !nextSet && exerciseIndex >= 0
        ? activeWorkout?.exercises.slice(exerciseIndex + 1).find((candidate) => candidate.sets.length > 0)
        : undefined;
      startRestTimer(
        set.restSeconds,
        nextSet ? exercise?.name : nextExercise?.name ?? exercise?.name,
        nextSet ? setIndex + 2 : nextExercise ? 1 : undefined,
      );
    }
  };

  const askFinish = () => {
    if (invalidCount > 0) {
      Alert.alert(tx('أرقام غير محفوظة'), tx('في {0} مجموعة رقم غير صالح ولم يُحفظ بعد. صحّحه (موضح بالأحمر) ثم أنهِ التمرين.', invalidCount));
      return;
    }
    if (completedSets === 0) {
      Alert.alert(tx('سجّل مجموعة أولًا'), tx('علّم مجموعة واحدة على الأقل كمكتملة قبل حفظ التمرين.'));
      return;
    }
    confirm({
      title: tx('إنهاء التمرين؟'),
      message: tx('أكملت {0} من {1} مجموعة. سيُحفظ التمرين وسجلات المجموعات كما هي.', completedSets, totalSets),
      label: tx('إنهاء وحفظ'),
      onConfirm: () => {
        allowRouteRemovalRef.current = true;
        setCompletionSummary({
          planName: activeWorkout!.planName,
          completedSets,
          totalSets,
          exerciseCount: activeWorkout!.exercises.length,
        });
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
        stopRestTimer();
        finishWorkout();
        setTimeout(() => { allowRouteRemovalRef.current = false; }, 0);
      },
    });
  };

  const askDiscard = () => confirm({
    title: tx('إلغاء التمرين؟'), message: tx('سيتم حذف الجلسة الحالية دون إضافتها إلى سجل التمارين.'),
    label: tx('إلغاء التمرين'), destructive: true,
    onConfirm: () => {
      allowRouteRemovalRef.current = true;
      stopRestTimer();
      discardWorkout();
      router.replace('/workouts');
      setTimeout(() => { allowRouteRemovalRef.current = false; }, 0);
    },
  });

  if (!activeWorkout) {
    return (
      <Page>
        {completionSummary ? (
          <>
            <View style={logicalStyle(styles.completionHeader)}>
              <View style={logicalStyle([styles.completionIcon, { backgroundColor: colors.primary }])}>
                <Feather name="check" size={28} color={colors.primaryForeground} />
              </View>
              <Heading title={tx('أنهيت تمرينك! 🎉')} subtitle={completionSummary.planName} />
            </View>
            <Card style={logicalStyle([styles.completionCard, { borderColor: colors.primary }])}>
              <Text style={logicalStyle([styles.completionMessage, { color: colors.foreground }])}>
                {completionEncouragement(completionSummary.completedSets)}</Text>
              <Text style={logicalStyle([styles.completionStats, { color: colors.mutedForeground }])}>
                {tx('{0} مجموعة مكتملة', completionSummary.completedSets)} · {completionSummary.exerciseCount} {tx('تمارين')}
              </Text>
              <Text style={logicalStyle([styles.completionCaption, { color: colors.mutedForeground }])}>
                {tx('تم حفظ أوزانك وعداتك للمقارنة في جلساتك القادمة. ✨')}</Text>
            </Card>
            <ActionButton
              title={tx('العودة إلى تماريني')}
              onPress={() => router.replace('/workouts')}
              icon={<Feather name="activity" size={18} color={colors.primaryForeground} />}
              testID="completion-return-to-workouts"
            />
          </>
        ) : (
          <>
        <View style={logicalStyle(styles.topBar)}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('رجوع')}
            onPress={() => router.replace('/workouts')}
            style={logicalStyle(styles.iconButton)}
          >
            <Feather name="arrow-right" size={20} color={colors.foreground} />
          </Pressable>
          <Heading
            title={ready ? tx('لا يوجد تمرين جارٍ') : tx('يتم تجهيز بياناتك')}
            subtitle={ready ? tx('ابدأ أحد جداولك من صفحة التمارين.') : tx('لحظة واحدة…')}
          />
        </View>
        {ready ? (
          <ActionButton
            title={tx('افتح جداولي')}
            onPress={() => router.replace('/workouts')}
            icon={<Feather name="activity" size={18} color={colors.primaryForeground} />}
          />
        ) : null}
          </>
        )}
      </Page>
    );
  }

  const liveCoachExercise = activeWorkout.exercises.find((exercise) => exercise.sets.some((set) => !set.completed))
    ?? activeWorkout.exercises[0];
  const liveCoachSetIndex = liveCoachExercise?.sets.findIndex((set) => !set.completed) ?? -1;
  const liveCoachSet = liveCoachExercise?.sets[
    liveCoachSetIndex >= 0 ? liveCoachSetIndex : liveCoachExercise.sets.length - 1
  ];

  const listHeader = (
    <View style={logicalStyle({ gap: 16 })}>
      <View style={logicalStyle(styles.topBar)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع إلى التمارين')}
          onPress={() => router.back()}
          style={logicalStyle(styles.iconButton)}
        >
          <Feather name="arrow-right" size={20} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle(styles.topBarTitle)}>
          <Text style={logicalStyle([styles.kicker, { color: colors.mutedForeground }])}>{tx('جلسة تمرين')}</Text>
          <Heading title={activeWorkout.planName} subtitle={tx('سجّل كل مجموعة قبل الانتقال للي بعدها.')} />
        </View>
      </View>

      <Card style={logicalStyle(styles.progressCard)}>
        <View style={logicalStyle(styles.progressTop)}>
          <SmallTag label={tx('{0} / {1} مجموعات', completedSets, totalSets)} active />
          <View style={logicalStyle(styles.alignEnd)}>
            <Text style={logicalStyle([styles.progressTitle, { color: colors.foreground }])}>{tx('تقدمك اليوم')}</Text>
            <Text style={logicalStyle([styles.progressCaption, { color: colors.mutedForeground }])}>
              {tx('بدأ ')}{new Date(activeWorkout.startedAt).toLocaleTimeString(uiLocale(), { hour: 'numeric', minute: '2-digit' })}
            </Text>
          </View>
        </View>
        <View style={logicalStyle([styles.progressTrack, { backgroundColor: colors.muted }])}>
          <View
            style={logicalStyle([
              styles.progressFill,
              { backgroundColor: colors.primary, width: `${totalSets > 0 ? (completedSets / totalSets) * 100 : 0}%` },
            ])}
          />
        </View>
      </Card>

      {liveCoachExercise && liveCoachSet ? (
        <ErrorBoundary
          FallbackComponent={WorkoutCoachFallback}
          onError={(error) => console.error('Workout live coach error:', error.name)}
        >
          <WorkoutLiveCoach
            exerciseName={liveCoachExercise.name}
            setNumber={liveCoachSetIndex >= 0 ? liveCoachSetIndex + 1 : liveCoachExercise.sets.length}
            reps={liveCoachSet.reps}
            weightKg={liveCoachSet.weightKg}
          />
        </ErrorBoundary>
      ) : null}

      {restEndsAt !== null ? (
        <Card style={logicalStyle([styles.restCard, { backgroundColor: colors.accent, borderColor: colors.accent }])}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('تخطي وقت الراحة')}
            onPress={stopRestTimer}
            style={logicalStyle(styles.skipRest)}
          >
            <Text style={logicalStyle([styles.skipRestText, { color: colors.accentForeground }])}>{tx('تخطي')}</Text>
          </Pressable>
          <View style={logicalStyle(styles.restTimerInfo)}>
            <Text style={logicalStyle([styles.restTimerValue, { color: colors.accentForeground }])}>{clockLabel(remainingRest)}</Text>
            <Text style={logicalStyle([styles.restTimerLabel, { color: colors.accentForeground }])}>{tx('وقت الراحة')}</Text>
            {Platform.OS === 'android' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tx('ضبط التنبيه الدقيق')}
                onPress={() => { void openAndroidExactAlarmSettings().catch(() => {}); }}
                testID="open-workout-exact-alarm-settings"
                style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, paddingVertical: 3 })}
              >
                <Feather name="settings" size={11} color={colors.accentForeground} />
                <Text style={logicalStyle({ color: colors.accentForeground, fontSize: 10, fontWeight: '700' })}>{tx('تنبيه أدق')}</Text>
              </Pressable>
            ) : null}
          </View>
          <Feather name="clock" size={21} color={colors.accentForeground} />
        </Card>
      ) : null}
    </View>
  );

  const renderExercise = ({ item: exercise, index: exerciseIndex }: { item: WorkoutSessionExercise; index: number }) => {
    const recentPerformances = findRecentExercisePerformances(workoutSessions, activeWorkout, exercise, 2);
    const previousPerformance = recentPerformances[0] ?? null;
    const earlierPerformance = recentPerformances[1] ?? null;
    const previousDate = previousPerformance
      ? new Date(previousPerformance.session.completedAt ?? previousPerformance.session.startedAt)
          .toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short' })
      : null;
    const holdExercise = isHoldExercise(exercise.libraryId);
    const repUnit = holdExercise ? 'ثواني' : 'تكرار';

    return (
      <Card style={logicalStyle(styles.exerciseCard)}>
        <View style={logicalStyle(styles.exerciseHeader)}>
          <SmallTag label={`${exercise.sets.filter((set) => set.completed).length} / ${exercise.sets.length}`} />
          <View style={logicalStyle(styles.alignEnd)}>
            <Text style={logicalStyle([styles.exerciseIndex, { color: colors.mutedForeground }])}>{tx('تمرين ')}{exerciseIndex + 1}</Text>
            <Text style={logicalStyle([styles.exerciseTitle, { color: colors.foreground }])}>{exercise.name}</Text>
          </View>
          {getLibraryExercise(exercise.libraryId) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('طريقة أداء {0}', exercise.name)}
              onPress={() => setGuide({ id: exercise.libraryId!, seatNote: exercise.seatNote })}
              style={logicalStyle([styles.guideButton, { backgroundColor: colors.secondary }])}
              testID={`guide-${exerciseIndex + 1}`}
            >
              <Feather name="info" size={18} color={colors.secondaryForeground} />
            </Pressable>
          ) : null}
        </View>
        <View style={logicalStyle([
          styles.previousPerformance,
          { backgroundColor: previousPerformance ? colors.secondary : colors.muted },
        ])}>
          <Feather
            name={previousPerformance ? 'trending-up' : 'clock'}
            size={15}
            color={previousPerformance ? colors.primary : colors.mutedForeground}
          />
          <Text style={logicalStyle({
            flex: 1,
            color: previousPerformance ? colors.secondaryForeground : colors.mutedForeground,
            fontSize: 11,
            fontWeight: '700',
            textAlign: 'right',
          })}>
            {previousPerformance
              ? tx('آخر مرة {0} · قبلها {1}', previousDate ?? '', earlierPerformance
                ? new Date(earlierPerformance.session.completedAt ?? earlierPerformance.session.startedAt)
                    .toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short' })
                : tx('لا يوجد سجل سابق'))
              : tx('لا يوجد سجل سابق لهذا التمرين. ستظهر المقارنة بعد حفظ جلسة.')}
          </Text>
        </View>
        {exercise.seatNote ? (
          <View style={logicalStyle([styles.seatNote, { backgroundColor: colors.accent }])}>
            <Feather name="bookmark" size={14} color={colors.accentForeground} />
            <Text style={logicalStyle([styles.seatNoteText, { color: colors.accentForeground }])}>{tx('ضبطك: ')}{exercise.seatNote}</Text>
          </View>
        ) : null}

        {exercise.sets.map((set, setIndex) => {
          const previousSet = previousPerformance?.exercise.sets[setIndex];
          const earlierSet = earlierPerformance?.exercise.sets[setIndex];
          return (
            <View key={set.id} style={logicalStyle([styles.setCard, {
              borderColor: setHasError(set.id) ? colors.destructive : set.completed ? colors.primary : colors.border,
              backgroundColor: set.completed ? colors.accent : 'transparent',
            }])}>
              <View style={logicalStyle(styles.setHeader)}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={set.completed ? tx('إلغاء إكمال المجموعة {0}', setIndex + 1) : tx('إكمال المجموعة {0}', setIndex + 1)}
                  onPress={() => markSetComplete(exercise.id, set)}
                  style={logicalStyle([
                    styles.completeButton,
                    { backgroundColor: set.completed ? colors.accent : colors.secondary },
                  ])}
                  testID={`complete-set-${setIndex + 1}`}
                >
                  <Feather
                    name={set.completed ? 'check-circle' : 'circle'}
                    size={18}
                    color={set.completed ? colors.accentForeground : colors.mutedForeground}
                  />
                  <Text style={logicalStyle([styles.completeText, { color: set.completed ? colors.accentForeground : colors.secondaryForeground }])}>
                    {set.completed ? tx('تمت') : tx('إكمال')}
                  </Text>
                </Pressable>
                <View style={logicalStyle(styles.alignEnd)}>
                  <Text style={logicalStyle([styles.setTitle, { color: set.completed ? colors.accentForeground : colors.foreground }])}>{tx('المجموعة ')}{setIndex + 1}</Text>
                  <Text style={logicalStyle([styles.setHint, { color: set.completed ? colors.accentForeground : colors.mutedForeground }])}>
                    {set.completed ? tx('مسجّلة · عدّل الأرقام إن اختلف أداؤك') : tx('عدّل الوزن والتكرار الفعلي ثم اضغط إكمال')}
                  </Text>
                </View>
              </View>
              <View style={logicalStyle(styles.setFields)}>
                {([
                  { field: 'reps' as const, label: holdExercise ? tx('ثواني') : tx('التكرار'), keyboardType: 'number-pad' as const },
                  { field: 'weightKg' as const, label: tx('الوزن كغ'), keyboardType: 'decimal-pad' as const },
                  { field: 'restMinutes' as const, label: tx('راحة د'), keyboardType: 'decimal-pad' as const },
                ]).map(({ field, label, keyboardType }) => {
                  const key = `${set.id}:${field}`;
                  const error = fieldErrors[key];
                  return (
                    <View key={field} style={logicalStyle(styles.setField)}>
                      <Field
                        label={label}
                        value={inputDrafts[key] ?? numericText(set, field)}
                        onChangeText={(text) => updateField(exercise.id, set.id, field, text)}
                        onBlur={() => clearDraft(set.id, field)}
                        keyboardType={keyboardType}
                        style={logicalStyle([styles.setInput, error ? { borderColor: colors.destructive } : null])}
                        accessibilityLabel={tx('المجموعة {0} {1}', setIndex + 1, label)}
                        testID={`set-${setIndex + 1}-${field}`}
                      />
                      {error ? (
                        <Text style={logicalStyle([styles.fieldError, { color: colors.destructive }])} accessibilityLiveRegion="polite">{error}</Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
              {previousPerformance || earlierPerformance ? (
                previousSet?.completed || earlierSet?.completed ? (
                  <View style={logicalStyle([styles.comparisonCard, { backgroundColor: colors.card, borderColor: colors.border }])}>
                    {previousSet?.completed ? (
                      <View style={logicalStyle(styles.comparisonRow)}>
                        <Text style={logicalStyle([styles.comparisonLabel, { color: colors.mutedForeground }])}>{tx('آخر مرة')}</Text>
                        <Text style={logicalStyle([styles.comparisonValue, { color: colors.foreground }])}>{formatSetPerformance(previousSet, holdExercise)}</Text>
                      </View>
                    ) : null}
                    {earlierSet?.completed ? (
                      <View style={logicalStyle(styles.comparisonRow)}>
                        <Text style={logicalStyle([styles.comparisonLabel, { color: colors.mutedForeground }])}>{tx('المرة التي قبلها')}</Text>
                        <Text style={logicalStyle([styles.comparisonValue, { color: colors.foreground }])}>{formatSetPerformance(earlierSet, holdExercise)}</Text>
                      </View>
                    ) : null}
                    {set.completed ? (
                      <>
                        <View style={logicalStyle(styles.comparisonRow)}>
                          <Text style={logicalStyle([styles.comparisonLabel, { color: colors.mutedForeground }])}>{tx('هذه المرة')}</Text>
                          <Text style={logicalStyle([styles.comparisonValue, { color: colors.foreground }])}>{formatSetPerformance(set, holdExercise)}</Text>
                        </View>
                        {previousSet?.completed ? (
                          <Text style={logicalStyle({ color: colors.primary, fontSize: 11, fontWeight: '800', textAlign: 'right' })}>
                            {tx('الفرق عن آخر مرة')}: {formatDifference(set.weightKg, previousSet.weightKg, 'كغ')} · {formatDifference(set.reps, previousSet.reps, repUnit)}
                          </Text>
                        ) : null}
                      </>
                    ) : (
                      <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 10, textAlign: 'right' })}>
                        {tx('أكمل المجموعة لإظهار الفرق.')}
                      </Text>
                    )}
                  </View>
                ) : (
                  <Text style={logicalStyle([styles.comparisonHint, { color: colors.mutedForeground }])}>
                    {tx('لا توجد مجموعة سابقة مكتملة بهذا الرقم.')}
                  </Text>
                )
              ) : null}
              {exercise.sets.length > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('حذف المجموعة {0}', setIndex + 1)}
                  onPress={() => confirm({
                    title: tx('حذف المجموعة؟'),
                    message: tx('ستُحذف أرقام الوزن والتكرار المسجلة لهذه المجموعة.'),
                    label: tx('حذف المجموعة'),
                    destructive: true,
                    onConfirm: () => removeWorkoutSet(exercise.id, set.id),
                  })}
                  testID={`remove-set-${set.id}`}
                  style={logicalStyle(styles.removeSet)}
                >
                  <Feather name="trash-2" size={14} color={colors.mutedForeground} />
                  <Text style={logicalStyle([styles.removeSetText, { color: colors.mutedForeground }])}>{tx('حذف المجموعة')}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
        <ActionButton
          title={tx('أضف مجموعة')}
          secondary
          onPress={() => addWorkoutSet(exercise.id)}
          disabled={exercise.sets.length >= MAX_SETS}
          icon={<Feather name="plus" size={17} color={colors.secondaryForeground} />}
          testID={`add-set-${exerciseIndex + 1}`}
        />
      </Card>
    );
  };

  const listFooter = (
    <View style={logicalStyle({ gap: 16 })}>
      {invalidCount > 0 ? (
        <Text style={logicalStyle([styles.fieldError, { color: colors.destructive, textAlign: 'center' }])}>
          {tx('صحّح ')}{invalidCount} {tx(' مجموعة فيها أرقام غير صالحة قبل الإنهاء.')}</Text>
      ) : null}
      <ActionButton
        title={tx('إنهاء وحفظ التمرين')}
        onPress={askFinish}
        disabled={completedSets === 0}
        icon={<Feather name="check" size={18} color={colors.primaryForeground} />}
        testID="finish-workout"
      />
      <Pressable
        accessibilityRole="button"
        onPress={askDiscard}
        style={logicalStyle(styles.discardButton)}
        testID="discard-workout"
      >
        <Text style={logicalStyle([styles.discardText, { color: colors.destructive }])}>{tx('إلغاء التمرين الجاري')}</Text>
      </Pressable>
    </View>
  );

  return (
    <VirtualizedPage
      data={activeWorkout.exercises}
      renderItem={renderExercise}
      keyExtractor={(exercise) => exercise.id}
      extraData={{ activeWorkout, inputDrafts, fieldErrors, colors }}
      ListHeaderComponent={listHeader}
      ListFooterComponent={listFooter}
      overlays={
        <>
          <ExerciseGuideModal libraryId={guide?.id ?? null} seatNote={guide?.seatNote} onClose={() => setGuide(null)} />
          {confirmationDialog}
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  completionHeader: { alignItems: 'center', gap: 12, marginVertical: 12 },
  completionIcon: { width: 62, height: 62, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  completionCard: { alignItems: 'center', gap: 14, borderWidth: 1 },
  completionMessage: { fontSize: 17, fontWeight: '800', lineHeight: 26, textAlign: 'center', writingDirection: 'rtl' },
  completionStats: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  completionCaption: { fontSize: 11, lineHeight: 18, textAlign: 'center', writingDirection: 'rtl' },
  guideButton: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  seatNote: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12 },
  seatNoteText: { flex: 1, fontSize: 13, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  topBar: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 12, marginBottom: 4 },
  topBarTitle: { flex: 1, alignItems: 'flex-end', gap: 4 },
  kicker: { fontSize: 12, textAlign: 'right' },
  iconButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  alignEnd: { flex: 1, alignItems: 'flex-end', gap: 4 },
  progressCard: { gap: 14 },
  progressTop: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  progressTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  progressCaption: { fontSize: 11, textAlign: 'right' },
  progressTrack: { height: 8, borderRadius: 5, overflow: 'hidden', alignItems: 'flex-end', flexDirection: 'row-reverse' },
  progressFill: { height: 8, borderRadius: 5 },
  restCard: { borderWidth: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  restTimerInfo: { flex: 1, alignItems: 'flex-end', gap: 2 },
  restTimerValue: { fontSize: 25, fontWeight: '800', fontVariant: ['tabular-nums'] },
  restTimerLabel: { fontSize: 12, fontWeight: '700' },
  skipRest: { paddingVertical: 10, paddingHorizontal: 8 },
  skipRestText: { fontSize: 13, fontWeight: '800' },
  exerciseCard: { gap: 14 },
  exerciseHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  previousPerformance: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 12 },
  comparisonCard: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 6 },
  comparisonRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  comparisonLabel: { fontSize: 10, fontWeight: '700' },
  comparisonValue: { fontSize: 11, fontWeight: '800', textAlign: 'right' },
  comparisonHint: { fontSize: 10, textAlign: 'right' },
  exerciseIndex: { fontSize: 11, textAlign: 'right' },
  exerciseTitle: { fontSize: 17, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  setCard: { borderWidth: 1, borderRadius: 17, padding: 12, gap: 12 },
  setHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  setTitle: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  completeButton: { minHeight: 34, paddingHorizontal: 10, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 11 },
  completeText: { fontSize: 12, fontWeight: '800' },
  setFields: { flexDirection: 'row-reverse', gap: 8 },
  setField: { flex: 1, minWidth: 0 },
  setInput: { minHeight: 43, fontSize: 14, textAlign: 'center', writingDirection: 'ltr', paddingHorizontal: 5 },
  fieldError: { fontSize: 11, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl', marginTop: 3 },
  setHint: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  removeSet: { alignSelf: 'flex-end', flexDirection: 'row-reverse', alignItems: 'center', gap: 5, paddingVertical: 2 },
  removeSetText: { fontSize: 11 },
  discardButton: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 14 },
  discardText: { fontSize: 13, fontWeight: '700' },
});
