'use no memo';
import { tx, useUiLanguage, uiLocale , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { ActionButton, Card, Field, Heading, Page, SectionTitle, SmallTag } from '@/components/MacroUI';
import {
  useMacro,
  type WorkoutExercisePlan,
  type WorkoutPlan,
  type WorkoutSession,
  type WorkoutSessionExercise,
  todayKey,
} from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import ExerciseLibraryModal from '@/components/ExerciseLibrary';
import ExerciseAssistantModal, { ExerciseAssistantEntry } from '@/components/ExerciseAssistant';
import ExerciseGuideModal, { isHoldExercise } from '@/components/ExerciseGuide';
import WorkoutPlannerModal, { WorkoutPlannerEntry } from '@/components/WorkoutPlanner';
import { MotivationBanner } from '@/components/MotivationBanner';
import {
  draftsFromPlanExercise, MAX_SETS, parseSetCount, resizeTargets, validateTarget, type TargetDraft,
} from '@/lib/workout-set-targets';
import { getLibraryExercise, exerciseMatchesLibrary as matchesLibrary, type LibraryExercise } from '@/lib/exercise-library';
import { useWorkoutConfirmation } from '@/components/WorkoutConfirmation';
import {
  findPreviousWorkoutSession,
  getWorkoutWeekRange,
  pairWeeklyExerciseSummaries,
  pairWorkoutExercises,
  summarizeWorkoutWeek,
} from '@/lib/workout-comparison';

type ExerciseDraft = {
  id: string;
  name: string;
  sets: string;
  targets: TargetDraft[];
  libraryId?: string;
  seatNote: string;
};

function fromLibrary(ex: LibraryExercise): ExerciseDraft {
  return {
    id: makeId(), name: ex.name, sets: String(ex.defaults.sets),
    targets: Array.from({ length: ex.defaults.sets }, () => ({ reps: String(ex.defaults.reps), weightKg: '0', restMinutes: minutesLabel(ex.defaults.restSeconds) })),
    libraryId: ex.id, seatNote: '',
  };
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function makeExerciseDraft(): ExerciseDraft {
  return { id: makeId(), name: '', sets: '3', targets: Array.from({ length: 3 }, () => ({ ...DEFAULT_TARGET })), seatNote: '' };
}

const DEFAULT_TARGET: TargetDraft = { reps: '10', weightKg: '0', restMinutes: '2' };

type SessionStatsExercise = {
  libraryId?: string;
  sets: { completed: boolean; reps: number; weightKg: number }[];
};

function targetSummary(exercise: WorkoutExercisePlan, hold: boolean) {
  const rows = exercise.setTargets && exercise.setTargets.length === exercise.sets ? exercise.setTargets : null;
  const unit = hold ? tx(' ث') : '';
  if (!rows || rows.every((t) => t.reps === rows[0].reps && t.weightKg === rows[0].weightKg)) {
    const w = rows?.[0]?.weightKg ?? exercise.weightKg;
    return `${exercise.sets} × ${rows?.[0]?.reps ?? exercise.reps}${unit} · ${w > 0 ? tx('{0} كغ', w) : tx('بدون وزن محدد')}`;
  }
  return rows.map((t) => `${t.weightKg > 0 ? tx('{0}كغ×', t.weightKg) : ''}${t.reps}${unit}`).join(' · ');
}

function minutesLabel(seconds: number) {
  const minutes = seconds / 60;
  return Number.isInteger(minutes) ? `${minutes}` : minutes.toFixed(1);
}

function exerciseSessionStats(exercise: SessionStatsExercise) {
  const completed = exercise.sets.filter((set) => set.completed);
  const holdExercise = isHoldExercise(exercise.libraryId);
  return {
    completedSets: completed.length,
    count: completed.reduce((sum, set) => sum + set.reps, 0),
    countUnit: holdExercise ? 'ثواني' : 'تكرار',
    weightedVolume: holdExercise
      ? 0
      : completed.reduce((sum, set) => sum + (set.weightKg > 0 ? set.weightKg * set.reps : 0), 0),
  };
}

function workoutSessionStats(session: WorkoutSession) {
  const stats = session.exercises.map((exercise) => ({
    exercise,
    ...exerciseSessionStats(exercise),
    isHold: isHoldExercise(exercise.libraryId),
  }));
  return {
    totalSets: session.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0),
    completedSets: stats.reduce((sum, item) => sum + item.completedSets, 0),
    repetitions: stats.reduce((sum, item) => sum + (!item.isHold ? item.count : 0), 0),
    holdSeconds: stats.reduce((sum, item) => sum + (item.isHold ? item.count : 0), 0),
    weightedVolume: stats.reduce((sum, item) => sum + item.weightedVolume, 0),
  };
}

function formatWorkoutDifference(current: number, previous: number) {
  const difference = Math.round((current - previous) * 10) / 10;
  if (difference === 0) return tx('ثابت');
  return `${difference > 0 ? '+' : '−'}${Math.abs(difference).toLocaleString(uiLocale())}`;
}

function formatExerciseSessionStats(exercise: SessionStatsExercise) {
  const stats = exerciseSessionStats(exercise);
  const count = `${stats.count.toLocaleString(uiLocale())} ${tx(stats.countUnit)}`;
  const volume = stats.weightedVolume > 0
    ? ` · ${tx('حجم الأوزان')}: ${tx('{0} كغ', stats.weightedVolume.toLocaleString(uiLocale()))}`
    : '';
  return `${tx('{0} مجموعة مكتملة', stats.completedSets)} · ${count}${volume}`;
}

function WorkoutSessionComparison({ current, previous }: { current: WorkoutSession; previous: WorkoutSession }) {
  const colors = useColors();
  const currentStats = workoutSessionStats(current);
  const previousStats = workoutSessionStats(previous);
  const pairs = pairWorkoutExercises(current.exercises, previous.exercises);
  const currentDate = new Date(current.startedAt).toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short' });
  const previousDate = new Date(previous.startedAt).toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short' });
  const metrics = [
    {
      key: 'sets',
      label: tx('المجموعات المكتملة'),
      current: `${currentStats.completedSets} / ${currentStats.totalSets}`,
      previous: `${previousStats.completedSets} / ${previousStats.totalSets}`,
      delta: formatWorkoutDifference(currentStats.completedSets, previousStats.completedSets),
    },
    {
      key: 'reps',
      label: tx('التكرارات'),
      current: currentStats.repetitions.toLocaleString(uiLocale()),
      previous: previousStats.repetitions.toLocaleString(uiLocale()),
      delta: formatWorkoutDifference(currentStats.repetitions, previousStats.repetitions),
    },
    {
      key: 'hold',
      label: tx('ثواني التمارين الزمنية'),
      current: `${currentStats.holdSeconds.toLocaleString(uiLocale())} ${tx('ثواني')}`,
      previous: `${previousStats.holdSeconds.toLocaleString(uiLocale())} ${tx('ثواني')}`,
      delta: formatWorkoutDifference(currentStats.holdSeconds, previousStats.holdSeconds),
    },
    {
      key: 'volume',
      label: tx('حجم الأوزان المسجل · كغ × تكرار'),
      current: tx('{0} كغ', currentStats.weightedVolume.toLocaleString(uiLocale())),
      previous: tx('{0} كغ', previousStats.weightedVolume.toLocaleString(uiLocale())),
      delta: `${formatWorkoutDifference(currentStats.weightedVolume, previousStats.weightedVolume)} ${tx('كغ')}`,
    },
  ];

  return (
    <View style={logicalStyle([styles.sessionComparison, { backgroundColor: colors.secondary, borderColor: colors.border }])}>
      <View style={logicalStyle(styles.comparisonHeading)}>
        <Feather name="bar-chart-2" size={17} color={colors.primary} />
        <View style={logicalStyle(styles.alignEnd)}>
          <Text style={logicalStyle([styles.historyTitle, { color: colors.foreground }])}>{tx('مقارنة الجلستين')}</Text>
          <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
            {tx('السابق')}: {previousDate} · {tx('هذه المرة')}: {currentDate}
          </Text>
        </View>
      </View>

      <View style={logicalStyle(styles.comparisonMetrics)}>
        {metrics.map((metric) => (
          <View key={metric.key} style={logicalStyle([styles.comparisonMetric, { backgroundColor: colors.card, borderColor: colors.border }])}>
            <View style={logicalStyle(styles.rowBetween)}>
              <Text style={logicalStyle([styles.comparisonDelta, { color: colors.primary }])}>{metric.delta}</Text>
              <Text style={logicalStyle([styles.comparisonMetricLabel, { color: colors.foreground }])}>{metric.label}</Text>
            </View>
            <Text style={logicalStyle([styles.comparisonMetricValue, { color: colors.mutedForeground }])}>
              {tx('هذه المرة')}: {metric.current} · {tx('السابق')}: {metric.previous}
            </Text>
          </View>
        ))}
      </View>

      <Text style={logicalStyle([styles.exerciseName, { color: colors.foreground, textAlign: 'right' }])}>
        {tx('مقارنة كل تمرين')}
      </Text>
      <View style={logicalStyle(styles.comparisonExerciseList)}>
        {pairs.map(({ current: now, previous: before }, index) => {
          const name = now?.name ?? before?.name ?? '';
          const currentExerciseStats = now ? exerciseSessionStats(now) : null;
          const previousExerciseStats = before ? exerciseSessionStats(before) : null;
          return (
            <View key={`${now?.libraryId ?? now?.name ?? ''}:${before?.libraryId ?? before?.name ?? ''}:${index}`} style={logicalStyle([styles.comparisonExercise, { borderTopColor: colors.border }])}>
              <Text style={logicalStyle([styles.exerciseName, { color: colors.foreground }])}>{name}</Text>
              {now ? (
                <Text style={logicalStyle([styles.comparisonMetricValue, { color: colors.foreground }])}>
                  {tx('هذه المرة')}: {formatExerciseSessionStats(now)}
                </Text>
              ) : (
                <Text style={logicalStyle([styles.comparisonMetricValue, { color: colors.mutedForeground }])}>
                  {tx('لم يُسجل هذا التمرين في الجلسة الحالية.')}
                </Text>
              )}
              {before ? (
                <Text style={logicalStyle([styles.comparisonMetricValue, { color: colors.mutedForeground }])}>
                  {tx('السابق')}: {formatExerciseSessionStats(before)}
                </Text>
              ) : (
                <Text style={logicalStyle([styles.comparisonMetricValue, { color: colors.mutedForeground }])}>
                  {tx('تمرين جديد في الجدول.')}
                </Text>
              )}
              {currentExerciseStats && previousExerciseStats ? (
                <Text style={logicalStyle([styles.comparisonMetricValue, { color: colors.primary }])}>
                  {tx('الفرق')}: {tx('المجموعات')} {formatWorkoutDifference(currentExerciseStats.completedSets, previousExerciseStats.completedSets)}
                  {' · '}{tx(currentExerciseStats.countUnit)} {formatWorkoutDifference(currentExerciseStats.count, previousExerciseStats.count)}
                  {currentExerciseStats.weightedVolume > 0 || previousExerciseStats.weightedVolume > 0
                    ? ` · ${tx('حجم الأوزان')} ${formatWorkoutDifference(currentExerciseStats.weightedVolume, previousExerciseStats.weightedVolume)} ${tx('كغ')}`
                    : ''}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
      <Text style={logicalStyle([styles.comparisonFootnote, { color: colors.mutedForeground }])}>
        {tx('حجم الأوزان يجمع الوزن المسجل × التكرارات للمجموعات غير الزمنية فقط، ولا يشمل وزن الجسم.')}
      </Text>
    </View>
  );
}

function WeeklyWorkoutComparison({ sessions }: { sessions: WorkoutSession[] }) {
  const colors = useColors();
  const [weekOffset, setWeekOffset] = useState(0);
  const anchor = todayKey();
  const newerRange = getWorkoutWeekRange(anchor, weekOffset - 1);
  const olderRange = getWorkoutWeekRange(anchor, weekOffset - 2);
  const newerWeek = summarizeWorkoutWeek(sessions, newerRange);
  const olderWeek = summarizeWorkoutWeek(sessions, olderRange);
  const pairs = pairWeeklyExerciseSummaries(newerWeek, olderWeek);
  const dateLabel = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString(uiLocale(), {
    day: 'numeric',
    month: 'short',
  });
  const rangeLabel = (start: string, end: string) => `${dateLabel(start)} – ${dateLabel(end)}`;
  const formatWeight = (weight: number) => weight > 0
    ? tx('{0} كغ', weight.toLocaleString(uiLocale()))
    : tx('وزن الجسم');

  return (
    <Card style={logicalStyle([styles.weeklyComparisonCard, { backgroundColor: colors.secondary, borderColor: colors.border }])}>
      <View style={logicalStyle(styles.comparisonHeading)}>
        <Feather name="bar-chart-2" size={18} color={colors.primary} />
        <View style={logicalStyle(styles.alignEnd)}>
          <Text style={logicalStyle([styles.historyTitle, { color: colors.foreground }])}>{tx('مقارنة الأداء أسبوعيًا')}</Text>
          <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
            {tx('قارن الأوزان والعدات أسبوعًا بأسبوع؛ لا تحكم من يوم واحد.')}</Text>
        </View>
      </View>

      <View style={logicalStyle(styles.weekNavigation)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('عرض الأسبوعين الأقدم')}
          onPress={() => setWeekOffset((current) => Math.max(current - 1, -12))}
          disabled={weekOffset <= -12}
          style={logicalStyle([styles.weekNavButton, { backgroundColor: colors.card, opacity: weekOffset <= -12 ? 0.4 : 1 }])}
          testID="older-workout-weeks"
        >
          <Feather name="chevron-right" size={17} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle(styles.weekRangeLabels)}>
          <Text style={logicalStyle([styles.cardSubtitle, { color: colors.foreground }])}>
            {weekOffset === 1 ? tx('الأسبوع الجاري حتى اليوم') : tx('الأسبوع الأحدث')}: {rangeLabel(newerRange.start, newerRange.end)}</Text>
          <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
            {weekOffset === 1 ? tx('الأسبوع السابق') : tx('الأسبوع الأسبق')}: {rangeLabel(olderRange.start, olderRange.end)}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('عرض الأسبوعين الأحدث')}
          onPress={() => setWeekOffset((current) => Math.min(current + 1, 1))}
          disabled={weekOffset >= 1}
          style={logicalStyle([styles.weekNavButton, { backgroundColor: colors.card, opacity: weekOffset >= 1 ? 0.4 : 1 }])}
          testID="newer-workout-weeks"
        >
          <Feather name="chevron-left" size={17} color={colors.foreground} />
        </Pressable>
      </View>

      {!pairs.length ? (
        <Text style={logicalStyle([styles.comparisonFootnote, { color: colors.mutedForeground }])}>
          {tx('لا توجد تمارين مكتملة في هذين الأسبوعين بعد.')}</Text>
      ) : (
        <View style={logicalStyle(styles.weekExerciseList)}>
          {pairs.map(({ current, previous }) => {
            const name = current?.name ?? previous?.name ?? '';
            const repUnit = isHoldExercise(current?.libraryId ?? previous?.libraryId) ? tx('ثواني') : tx('عدة');
            return (
              <View key={current?.key ?? previous?.key} style={logicalStyle([styles.weekExercise, { borderTopColor: colors.border }])}>
                <Text style={logicalStyle([styles.exerciseName, { color: colors.foreground }])}>{name}</Text>
                {current ? (
                  <Text style={logicalStyle([styles.weekExerciseValue, { color: colors.foreground }])}>
                    {tx('الأحدث')}: {formatWeight(current.maxWeightKg)} · {current.reps} {repUnit} · {current.completedSets} {tx('مجموعة')}
                  </Text>
                ) : (
                  <Text style={logicalStyle([styles.weekExerciseValue, { color: colors.mutedForeground }])}>
                    {tx('لم يُسجل هذا التمرين في الأسبوع الأحدث.')}</Text>
                )}
                {previous ? (
                  <Text style={logicalStyle([styles.weekExerciseValue, { color: colors.mutedForeground }])}>
                    {tx('الأسبق')}: {formatWeight(previous.maxWeightKg)} · {previous.reps} {repUnit} · {previous.completedSets} {tx('مجموعة')}
                  </Text>
                ) : (
                  <Text style={logicalStyle([styles.weekExerciseValue, { color: colors.mutedForeground }])}>
                    {tx('لا يوجد أداء سابق لهذا التمرين في الأسبوع الأسبق.')}</Text>
                )}
                {current && previous ? (
                  <Text style={logicalStyle([styles.weekDifference, { color: colors.primary }])}>
                    {tx('فرق أعلى وزن')}: {formatWorkoutDifference(current.maxWeightKg, previous.maxWeightKg)} {tx('كغ')}
                    {' · '}{tx('فرق العدات')}: {formatWorkoutDifference(current.reps, previous.reps)}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}


export default function WorkoutsScreen() {
  useUiLanguage();
  const colors = useColors();
  const {
    ready,
    workoutPlans,
    workoutSessions,
    activeWorkout,
    saveWorkoutPlan,
    deleteWorkoutPlan,
    startWorkout,
  } = useMacro();
  const { confirm, dialog: confirmationDialog } = useWorkoutConfirmation(`${ready}:${workoutPlans.map(p => p.id).join('|')}`);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planName, setPlanName] = useState('');
  const [exerciseDrafts, setExerciseDrafts] = useState<ExerciseDraft[]>(() => [makeExerciseDraft()]);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [guide, setGuide] = useState<{ id: string; seatNote?: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const fail = (title: string, message = '') => {
    setFormError(message ? `${title}: ${message}` : title);
    Alert.alert(title, message || undefined);
  };

  const addFromLibrary = (items: LibraryExercise[]) => {
    const added = items.map(fromLibrary);
    if (!editorVisible) {
      setEditingPlanId(null);
      setPlanName('');
      setExerciseDrafts(added);
      setEditorVisible(true);
    } else {
      setExerciseDrafts((current) => {
        const blankOnly = current.length === 1 && !current[0].name.trim() && !current[0].libraryId;
        return blankOnly ? added : [...current, ...added];
      });
    }
    setFormError(null);
    setLibraryOpen(false);
  };

  const resetEditor = () => {
    setEditorVisible(false);
    setEditingPlanId(null);
    setPlanName('');
    setExerciseDrafts([makeExerciseDraft()]);
    setFormError(null);
    setShowErrors(false);
  };

  const beginNewPlan = () => {
    setEditingPlanId(null);
    setPlanName('');
    setExerciseDrafts([makeExerciseDraft()]);
    setFormError(null);
    setEditorVisible(true);
  };

  const editPlan = (plan: WorkoutPlan) => {
    setEditingPlanId(plan.id);
    setPlanName(plan.name);
    setExerciseDrafts(plan.exercises.map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      sets: String(exercise.sets),
      targets: draftsFromPlanExercise(exercise),
      libraryId: exercise.libraryId,
      seatNote: exercise.seatNote ?? '',
    })));
    setFormError(null);
    setShowErrors(false);
    setEditorVisible(true);
  };

  const changeSetCount = (id: string, text: string) => {
    const count = parseSetCount(text);
    setExerciseDrafts((current) => current.map((exercise) => exercise.id !== id ? exercise : {
      ...exercise,
      sets: text,
      targets: count ? resizeTargets(exercise.targets, count, DEFAULT_TARGET) : exercise.targets,
    }));
    setFormError(null);
  };

  const updateTarget = (id: string, index: number, update: Partial<TargetDraft>) => {
    setExerciseDrafts((current) => current.map((exercise) => exercise.id !== id ? exercise : {
      ...exercise,
      targets: exercise.targets.map((row, i) => i === index ? { ...row, ...update } : row),
    }));
    setFormError(null);
  };

  const copyFirstToAll = (id: string) => {
    setExerciseDrafts((current) => current.map((exercise) => exercise.id !== id || !exercise.targets[0] ? exercise : {
      ...exercise,
      targets: exercise.targets.map(() => ({ ...exercise.targets[0] })),
    }));
  };

  const updateExerciseDraft = (id: string, update: Partial<ExerciseDraft>) => {
    setExerciseDrafts((current) => current.map((exercise) =>
      exercise.id === id ? { ...exercise, ...update } : exercise,
    ));
    setFormError(null);
  };

  const savePlan = () => {
    const cleanedName = planName.trim();
    if (!cleanedName) {
      fail(tx('اكتب اسم الجدول'), tx('مثال: علوي A أو تمرين الأرجل.'));
      return;
    }
    if (exerciseDrafts.length === 0) {
      fail(tx('أضف تمرينًا واحدًا على الأقل'));
      return;
    }

    const exercises: WorkoutExercisePlan[] = [];
    for (const [index, exercise] of exerciseDrafts.entries()) {
      if (!exercise.name.trim()) {
        fail(tx('اسم التمرين ناقص'), tx('أكمل اسم التمرين رقم {0}.', index + 1));
        return;
      }
      const sets = parseSetCount(exercise.sets);
      if (!sets || exercise.targets.length !== sets) {
        setShowErrors(true);
        fail(tx('راجع عدد مجموعات التمرين {0}', index + 1), tx('عدد صحيح من 1 إلى {0}.', MAX_SETS));
        return;
      }
      const hold = isHoldExercise(matchesLibrary(exercise.name, exercise.libraryId) ? exercise.libraryId : undefined);
      const setTargets = [];
      for (const [setIndex, row] of exercise.targets.entries()) {
        const { value } = validateTarget(row, hold);
        if (!value) {
          setShowErrors(true);
          fail(tx('راجع التمرين {0} · المجموعة {1}', index + 1, setIndex + 1), tx('الأخطاء موضحة تحت الحقول باللون الأحمر.'));
          return;
        }
        setTargets.push(value);
      }
      const first = setTargets[0];
      exercises.push({
        id: exercise.id,
        name: exercise.name.trim(),
        sets,
        reps: first.reps,
        weightKg: first.weightKg,
        restSeconds: first.restSeconds,
        setTargets,
        ...(exercise.libraryId && matchesLibrary(exercise.name, exercise.libraryId) ? { libraryId: exercise.libraryId } : {}),
        ...(exercise.seatNote.trim() ? { seatNote: exercise.seatNote.trim() } : {}),
      });
    }

    const existing = workoutPlans.find((plan) => plan.id === editingPlanId);
    saveWorkoutPlan({
      id: existing?.id ?? makeId(),
      name: cleanedName,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      exercises,
    });
    resetEditor();
  };

  const askDeletePlan = (plan: WorkoutPlan) => {
    confirm({
      title: tx('حذف الجدول؟'), message: tx('سيتم حذف «{0}» فقط. سجلات التمارين السابقة ستبقى محفوظة.', plan.name),
      label: tx('حذف'), destructive: true, onConfirm: () => deleteWorkoutPlan(plan.id),
    });
  };

  const beginWorkout = (planId: string) => {
    if (activeWorkout) return;
    startWorkout(planId);
    router.push('/workout-session');
  };

  const completedSets = activeWorkout?.exercises.reduce(
    (sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length,
    0,
  ) ?? 0;

  return (
    <Page keyboardAware>
      <View style={logicalStyle(styles.topBar)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع')}
          onPress={() => router.back()}
          style={logicalStyle(styles.iconButton)}
        >
          <Feather name="arrow-right" size={20} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle(styles.topBarTitle)}>
          <Text style={logicalStyle([styles.kicker, { color: colors.mutedForeground }])}>{tx('تدريبك بطريقتك')}</Text>
          <Heading title={tx('تماريني')} subtitle={tx('وش تمرينك اليوم؟ 💪 أنشئ جدولك أو سجّل كل مجموعة.')} />
        </View>
      </View>
      <MotivationBanner topic="movement" compact />

      {activeWorkout ? (
        <Card style={logicalStyle([styles.activeCard, { borderColor: colors.primary }])}>
          <View style={logicalStyle(styles.rowBetween)}>
            <SmallTag label={tx('{0} مجموعة مكتملة', completedSets)} active />
            <View style={logicalStyle(styles.alignEnd)}>
              <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{activeWorkout.planName}</Text>
              <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('لديك تمرين غير منتهٍ')}</Text>
            </View>
          </View>
          <ActionButton
            title={tx('تابع التمرين')}
            onPress={() => router.push('/workout-session')}
            icon={<Feather name="play" size={17} color={colors.primaryForeground} />}
            testID="resume-workout"
          />
        </Card>
      ) : null}

      <WorkoutPlannerEntry onPress={() => setPlannerOpen(true)} />
      <ExerciseAssistantEntry onPress={() => setAssistantOpen(true)} />
      <WeeklyWorkoutComparison sessions={workoutSessions} />

      {!editorVisible ? (
        <>
          <ActionButton
            title={tx('أنشئ جدولًا جديدًا')}
            onPress={beginNewPlan}
            icon={<Feather name="plus" size={18} color={colors.primaryForeground} />}
            testID="create-workout-plan"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('استكشف مكتبة التمارين')}
            onPress={() => setLibraryOpen(true)}
            style={logicalStyle(({ pressed }) => [styles.libraryEntry, { backgroundColor: colors.secondary, opacity: pressed ? 0.85 : 1 }])}
            testID="open-exercise-library"
          >
            <View style={logicalStyle([styles.libraryIcon, { backgroundColor: colors.card }])}>
              <Feather name="book-open" size={19} color={colors.primary} />
            </View>
            <View style={logicalStyle(styles.alignEnd)}>
              <Text style={logicalStyle([styles.cardTitle, { color: colors.secondaryForeground }])}>{tx('مكتبة التمارين')}</Text>
              <Text style={logicalStyle([styles.cardSubtitle, { color: colors.secondaryForeground }])}>{tx('صدر، ظهر، باي، تراي وأرجل · ضبط الجهاز وطريقة الأداء')}</Text>
            </View>
            <Feather name="chevron-left" size={18} color={colors.secondaryForeground} />
          </Pressable>
        </>
      ) : (
        <Card style={logicalStyle(styles.editorCard)}>
          <View style={logicalStyle(styles.rowBetween)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('إغلاق محرر الجدول')}
              onPress={resetEditor}
              style={logicalStyle(styles.iconButton)}
            >
              <Feather name="x" size={19} color={colors.mutedForeground} />
            </Pressable>
            <SectionTitle>{editingPlanId ? tx('تعديل الجدول') : tx('جدول جديد')}</SectionTitle>
          </View>
          <Field
            label={tx('اسم الجدول')}
            value={planName}
            onChangeText={setPlanName}
            placeholder={tx('مثال: علوي A أو الأرجل')}
            maxLength={40}
            testID="workout-plan-name"
          />
          {exerciseDrafts.map((exercise, index) => {
            const linked = matchesLibrary(exercise.name, exercise.libraryId) ? getLibraryExercise(exercise.libraryId) : undefined;
            const hold = isHoldExercise(linked?.id);
            return (
            <Card key={exercise.id} style={logicalStyle(styles.exerciseDraftCard)}>
              <View style={logicalStyle(styles.rowBetween)}>
                {exerciseDrafts.length > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tx('حذف التمرين {0}', index + 1)}
                    onPress={() => setExerciseDrafts((current) => current.filter((item) => item.id !== exercise.id))}
                    style={logicalStyle(styles.iconButton)}
                  >
                    <Feather name="trash-2" size={16} color={colors.destructive} />
                  </Pressable>
                ) : <View />}
                <Text style={logicalStyle([styles.exerciseDraftTitle, { color: colors.foreground }])}>{tx('تمرين ')}{index + 1}</Text>
              </View>
              <Field
                label={tx('اسم التمرين')}
                value={exercise.name}
                onChangeText={(name) => updateExerciseDraft(exercise.id, {
                  name,
                  libraryId: matchesLibrary(name, exercise.libraryId) ? exercise.libraryId : undefined,
                })}
                placeholder={tx('مثال: ضغط صدر')}
                maxLength={50}
                testID={`exercise-name-${index + 1}`}
              />
              {linked ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('دليل {0}', linked.name)}
                  onPress={() => setGuide({ id: linked.id, seatNote: exercise.seatNote.trim() || undefined })}
                  style={logicalStyle([styles.linkedRow, { backgroundColor: colors.accent }])}
                >
                  <Feather name="info" size={15} color={colors.accentForeground} />
                  <Text style={logicalStyle([styles.linkedText, { color: colors.accentForeground }])}>
                    {tx('من المكتبة · ')}{linked.target} {tx(' · الأرقام أمثلة قابلة للتعديل')}</Text>
                </Pressable>
              ) : null}
              <View style={logicalStyle(styles.setCountRow)}>
                {exercise.targets.length > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tx('انسخ المجموعة 1 لكل مجموعات التمرين {0}', index + 1)}
                    onPress={() => copyFirstToAll(exercise.id)}
                    style={logicalStyle([styles.copyBtn, { backgroundColor: colors.secondary }])}
                  >
                    <Feather name="copy" size={13} color={colors.secondaryForeground} />
                    <Text style={logicalStyle([styles.copyText, { color: colors.secondaryForeground }])}>{tx('وحّد كالأولى')}</Text>
                  </Pressable>
                ) : <View />}
                <View style={logicalStyle(styles.setCountField)}>
                  <Field
                    label={tx('عدد المجموعات')}
                    value={exercise.sets}
                    onChangeText={(sets) => changeSetCount(exercise.id, sets)}
                    keyboardType="number-pad"
                    style={logicalStyle(styles.compactInput)}
                    testID={`exercise-sets-${index + 1}`}
                  />
                </View>
              </View>
              {exercise.sets.trim() && !parseSetCount(exercise.sets) ? (
                <Text style={logicalStyle([styles.inlineError, { color: colors.destructive }])}>{tx('عدد صحيح من 1 إلى ')}{MAX_SETS}{tx('؛ الصفوف الحالية محفوظة.')}</Text>
              ) : null}
              <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
                {tx('هدف كل مجموعة لوحده · مثال: 20كغ×12 ثم 20كغ×10 ثم 15كغ×8')}</Text>
              {exercise.targets.map((row, setIndex) => {
                const allErrors = validateTarget(row, hold).errors;
                const errors: typeof allErrors = {};
                for (const k of ['reps', 'weightKg', 'restMinutes'] as const) {
                  if (allErrors[k] && (showErrors || row[k].trim())) errors[k] = allErrors[k];
                }
                return (
                  <View key={setIndex} style={logicalStyle([styles.targetRow, { borderColor: colors.border }])}>
                    <View style={logicalStyle([styles.setBadge, { backgroundColor: colors.muted }])}>
                      <Text style={logicalStyle([styles.setBadgeText, { color: colors.foreground }])}>{setIndex + 1}</Text>
                    </View>
                    {([
                      { key: 'weightKg' as const, label: tx('كغ'), kb: 'decimal-pad' as const },
                      { key: 'reps' as const, label: hold ? tx('ثوانٍ') : tx('تكرار'), kb: 'number-pad' as const },
                      { key: 'restMinutes' as const, label: tx('راحة د'), kb: 'decimal-pad' as const },
                    ]).map(({ key, label, kb }) => (
                      <View key={key} style={logicalStyle(styles.draftField)}>
                        <Field
                          label={label}
                          value={row[key]}
                          onChangeText={(text) => updateTarget(exercise.id, setIndex, { [key]: text })}
                          keyboardType={kb}
                          accessibilityLabel={tx('المجموعة {0} {1}', setIndex + 1, label)}
                          style={logicalStyle([styles.compactInput, errors[key] ? { borderColor: colors.destructive } : null])}
                          testID={`exercise-${index + 1}-set-${setIndex + 1}-${key}`}
                        />
                        {errors[key] ? <Text style={logicalStyle([styles.inlineError, { color: colors.destructive }])}>{errors[key]}</Text> : null}
                      </View>
                    ))}
                  </View>
                );
              })}
              <Field
                label={tx('ملاحظة ضبط الجهاز (اختياري)')}
                value={exercise.seatNote}
                onChangeText={(seatNote) => updateExerciseDraft(exercise.id, { seatNote })}
                placeholder={tx('مثال: الكرسي 4 · جهاز رقم 12')}
                maxLength={60}
                testID={`exercise-seat-${index + 1}`}
              />
            </Card>
            );
          })}
          <ActionButton
            title={tx('اختر من مكتبة التمارين')}
            secondary
            onPress={() => setLibraryOpen(true)}
            icon={<Feather name="book-open" size={17} color={colors.secondaryForeground} />}
            testID="add-from-library"
          />
          <ActionButton
            title={tx('أضف تمرينًا للجدول')}
            secondary
            onPress={() => setExerciseDrafts((current) => [...current, makeExerciseDraft()])}
            icon={<Feather name="plus" size={17} color={colors.secondaryForeground} />}
            testID="add-exercise-to-plan"
          />
          {formError ? (
            <View style={logicalStyle([styles.errorBox, { borderColor: colors.destructive }])} accessibilityLiveRegion="polite">
              <Feather name="alert-circle" size={15} color={colors.destructive} />
              <Text style={logicalStyle([styles.errorText, { color: colors.destructive }])}>{formError}</Text>
            </View>
          ) : null}
          <ActionButton
            title={editingPlanId ? tx('حفظ التعديلات') : tx('حفظ الجدول')}
            onPress={savePlan}
            icon={<Feather name="check" size={18} color={colors.primaryForeground} />}
            testID="save-workout-plan"
          />
        </Card>
      )}

      <View style={logicalStyle(styles.sectionHeader)}>
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{workoutPlans.length} {tx(' جداول')}</Text>
        <SectionTitle>{tx('جداولك')}</SectionTitle>
      </View>
      {!ready ? (
        <Card><Text style={logicalStyle([styles.emptyText, { color: colors.mutedForeground }])}>{tx('يتم تحميل جداولك…')}</Text></Card>
      ) : workoutPlans.length === 0 ? (
        <Card style={logicalStyle(styles.emptyCard)}>
          <View style={logicalStyle([styles.emptyIcon, { backgroundColor: colors.accent }])}>
            <Feather name="activity" size={22} color={colors.accentForeground} />
          </View>
          <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('ابدأ بجدول يناسبك')}</Text>
          <Text style={logicalStyle([styles.emptyText, { color: colors.mutedForeground }])}>
            {tx('أضف التمارين وعدد المجموعات والتكرارات والوزن والراحة التي تريدها.')}</Text>
        </Card>
      ) : (
        workoutPlans.map((plan) => (
          <Card key={plan.id} style={logicalStyle(styles.planCard)}>
            <View style={logicalStyle(styles.rowBetween)}>
              <View style={logicalStyle(styles.planActions)}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('تعديل {0}', plan.name)}
                  onPress={() => editPlan(plan)}
                  style={logicalStyle(styles.iconButton)}
                  testID={`edit-plan-${plan.id}`}
                >
                  <Feather name="edit-2" size={17} color={colors.mutedForeground} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('حذف {0}', plan.name)}
                  onPress={() => askDeletePlan(plan)}
                  style={logicalStyle(styles.iconButton)}
                  testID={`delete-plan-${plan.id}`}
                >
                  <Feather name="trash-2" size={17} color={colors.destructive} />
                </Pressable>
              </View>
              <View style={logicalStyle(styles.alignEnd)}>
                <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{plan.name}</Text>
                <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
                  {plan.exercises.length} {tx(' تمارين')}</Text>
              </View>
            </View>
            <View style={logicalStyle(styles.exerciseSummaryList)}>
              {plan.exercises.map((exercise) => (
                <View key={exercise.id} style={logicalStyle([styles.exerciseSummary, { borderTopColor: colors.border }])}>
                  <Text style={logicalStyle([styles.exerciseSummaryText, { color: colors.mutedForeground }])}>
                    {targetSummary(exercise, isHoldExercise(exercise.libraryId))}
                  </Text>
                  {getLibraryExercise(exercise.libraryId) ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={tx('دليل {0}', exercise.name)}
                      onPress={() => setGuide({ id: exercise.libraryId!, seatNote: exercise.seatNote })}
                      style={logicalStyle(styles.summaryNameBtn)}
                    >
                      <Feather name="info" size={13} color={colors.primary} />
                      <Text style={logicalStyle([styles.exerciseName, { color: colors.foreground }])}>{exercise.name}</Text>
                    </Pressable>
                  ) : (
                    <Text style={logicalStyle([styles.exerciseName, { color: colors.foreground }])}>{exercise.name}</Text>
                  )}
                </View>
              ))}
            </View>
            <ActionButton
              title={activeWorkout ? tx('أنهِ التمرين الجاري أولًا') : tx('ابدأ هذا الجدول')}
              onPress={() => beginWorkout(plan.id)}
              disabled={!!activeWorkout}
              icon={<Feather name="play" size={17} color={colors.primaryForeground} />}
              testID={`start-plan-${plan.id}`}
            />
          </Card>
        ))
      )}

      {workoutSessions.length > 0 ? (
        <>
          <View style={logicalStyle(styles.sectionHeader)}>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{workoutSessions.length} {tx(' محفوظ')}</Text>
            <SectionTitle>{tx('آخر التمارين')}</SectionTitle>
          </View>
          {workoutSessions.map((session) => {
            const done = session.exercises.reduce(
              (sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length,
              0,
            );
            const previousSession = findPreviousWorkoutSession(workoutSessions, session);
            const expanded = expandedSessionId === session.id;
            return (
              <Card key={session.id} style={logicalStyle(styles.historyCard)}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('{0} تفاصيل {1}', expanded ? tx('إخفاء') : tx('عرض'), session.planName)}
                  onPress={() => setExpandedSessionId(expanded ? null : session.id)}
                  style={logicalStyle(styles.rowBetween)}
                  testID={`toggle-session-${session.id}`}
                >
                  <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
                  <View style={logicalStyle(styles.alignEnd)}>
                    <Text style={logicalStyle([styles.historyTitle, { color: colors.foreground }])}>{session.planName}</Text>
                    <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
                      {new Date(session.startedAt).toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short' })} · {done} {tx(' مجموعة مكتملة · ')}{session.exercises.length} {tx(' تمارين')}</Text>
                  </View>
                </Pressable>
                {expanded ? (
                  <View style={logicalStyle(styles.historyDetails)}>
                    {previousSession ? (
                      <WorkoutSessionComparison current={session} previous={previousSession} />
                    ) : (
                      <View style={logicalStyle([styles.noComparison, { backgroundColor: colors.muted }])}>
                        <Feather name="info" size={15} color={colors.mutedForeground} />
                        <Text style={logicalStyle([styles.comparisonMetricValue, { color: colors.mutedForeground }])}>
                          {tx('لا توجد جلسة أقدم لهذا الجدول للمقارنة.')}
                        </Text>
                      </View>
                    )}
                    {session.exercises.map((exercise) => (
                      <View key={exercise.id} style={logicalStyle([styles.historyExercise, { borderTopColor: colors.border }])}>
                        <Text style={logicalStyle([styles.exerciseName, { color: colors.foreground }])}>{exercise.name}</Text>
                        {exercise.sets.map((set, setIndex) => (
                          <Text key={set.id} style={logicalStyle([styles.historySet, { color: colors.mutedForeground }])}>
                            {tx('مجموعة ')}{setIndex + 1} · {set.reps} {isHoldExercise(exercise.libraryId) ? tx('ثانية') : tx('عدة')} · {set.weightKg > 0 ? tx('{0} كغ', set.weightKg) : tx('لم يُسجَّل وزن إضافي')} {tx(' · راحة ')}{minutesLabel(set.restSeconds)} {tx(' د · ')}{set.completed ? tx('مكتملة') : tx('غير مكتملة')}
                          </Text>
                        ))}
                      </View>
                    ))}
                  </View>
                ) : null}
              </Card>
            );
          })}
        </>
      ) : null}
      <ExerciseLibraryModal
        visible={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onAdd={addFromLibrary}
        addLabel={editorVisible ? tx('أضف للمسودة') : tx('ابدأ جدولًا بها')}
      />
      <WorkoutPlannerModal visible={plannerOpen} onClose={() => setPlannerOpen(false)} />
      <ExerciseAssistantModal visible={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <ExerciseGuideModal libraryId={guide?.id ?? null} seatNote={guide?.seatNote} onClose={() => setGuide(null)} />
      {confirmationDialog}
    </Page>
  );
}

const styles = StyleSheet.create({
  libraryEntry: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, minHeight: 64 },
  libraryIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  linkedRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 44, borderRadius: 12 },
  linkedText: { flex: 1, fontSize: 12, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  errorBox: { flexDirection: 'row-reverse', gap: 8, alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 10 },
  errorText: { flex: 1, fontSize: 12, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  summaryNameBtn: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, minHeight: 32, flexShrink: 1 },
  topBar: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 12, marginBottom: 4 },
  topBarTitle: { flex: 1, alignItems: 'flex-end', gap: 4 },
  kicker: { fontSize: 12, textAlign: 'right' },
  iconButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  rowBetween: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  alignEnd: { flex: 1, alignItems: 'flex-end', gap: 4 },
  activeCard: { gap: 15, borderWidth: 1.5 },
  cardTitle: { fontSize: 17, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  cardSubtitle: { fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  editorCard: { gap: 16 },
  exerciseDraftCard: { gap: 14, padding: 14, borderRadius: 18 },
  exerciseDraftTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  setCountRow: { flexDirection: 'row-reverse', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 },
  setCountField: { width: 120 },
  copyBtn: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, paddingHorizontal: 10, minHeight: 40, borderRadius: 12 },
  copyText: { fontSize: 12, fontWeight: '800' },
  targetRow: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 6, borderTopWidth: 1, paddingTop: 10 },
  setBadge: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', marginTop: 28 },
  setBadgeText: { fontSize: 13, fontWeight: '800' },
  inlineError: { fontSize: 11, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  draftField: { flex: 1, minWidth: 0 },
  compactInput: { minHeight: 44, paddingHorizontal: 8, fontSize: 14, textAlign: 'center' },
  sectionHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  emptyCard: { alignItems: 'center', gap: 10, paddingVertical: 26 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 20, writingDirection: 'rtl' },
  planCard: { gap: 15 },
  planActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  exerciseSummaryList: { gap: 0 },
  exerciseSummary: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 10, paddingBottom: 2, borderTopWidth: 1, marginTop: 8 },
  exerciseName: { fontSize: 13, fontWeight: '700', textAlign: 'right', flexShrink: 1 },
  exerciseSummaryText: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  historyCard: { gap: 12 },
  historyDetails: { gap: 2 },
  historyExercise: { gap: 7, borderTopWidth: 1, paddingTop: 10, marginTop: 7 },
  historySet: { fontSize: 12, textAlign: 'right', writingDirection: 'rtl' },
  historyTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  sessionComparison: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 12, marginBottom: 8 },
  comparisonHeading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  comparisonMetrics: { gap: 7 },
  comparisonMetric: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 5 },
  comparisonMetricLabel: { flex: 1, fontSize: 11, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  comparisonMetricValue: { fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  comparisonDelta: { fontSize: 11, fontWeight: '800' },
  comparisonExerciseList: { gap: 2 },
  comparisonExercise: { gap: 5, borderTopWidth: 1, paddingTop: 9, marginTop: 7 },
  comparisonFootnote: { fontSize: 10, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  weeklyComparisonCard: { gap: 12, borderWidth: 1 },
  weekNavigation: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  weekRangeLabels: { flex: 1, alignItems: 'center', gap: 4 },
  weekNavButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  weekExerciseList: { gap: 2 },
  weekExercise: { gap: 6, borderTopWidth: 1, paddingTop: 10, marginTop: 8 },
  weekExerciseValue: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  weekDifference: { fontSize: 11, fontWeight: '800', lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  noComparison: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, marginBottom: 8 },
});
