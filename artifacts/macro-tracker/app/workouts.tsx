import { Feather } from '@/components/SafeFeather';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { ActionButton, Card, Field, Heading, Page, SectionTitle, SmallTag } from '@/components/MacroUI';
import {
  useMacro,
  type WorkoutExercisePlan,
  type WorkoutPlan,
} from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import ExerciseLibraryModal from '@/components/ExerciseLibrary';
import ExerciseAssistantModal, { ExerciseAssistantEntry } from '@/components/ExerciseAssistant';
import ExerciseGuideModal, { isHoldExercise } from '@/components/ExerciseGuide';
import { getLibraryExercise, exerciseMatchesLibrary as matchesLibrary, type LibraryExercise } from '@/lib/exercise-library';

type ExerciseDraft = {
  id: string;
  name: string;
  sets: string;
  reps: string;
  weightKg: string;
  restMinutes: string;
  libraryId?: string;
  seatNote: string;
};

function fromLibrary(ex: LibraryExercise): ExerciseDraft {
  return {
    id: makeId(), name: ex.name, sets: String(ex.defaults.sets), reps: String(ex.defaults.reps),
    weightKg: '0', restMinutes: minutesLabel(ex.defaults.restSeconds), libraryId: ex.id, seatNote: '',
  };
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function makeExerciseDraft(): ExerciseDraft {
  return { id: makeId(), name: '', sets: '3', reps: '10', weightKg: '0', restMinutes: '2', seatNote: '' };
}

function minutesLabel(seconds: number) {
  const minutes = seconds / 60;
  return Number.isInteger(minutes) ? `${minutes}` : minutes.toFixed(1);
}

function parseNumber(value: string) {
  const latin = value
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٫,]/g, '.');
  return Number(latin);
}

export default function WorkoutsScreen() {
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
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planName, setPlanName] = useState('');
  const [exerciseDrafts, setExerciseDrafts] = useState<ExerciseDraft[]>(() => [makeExerciseDraft()]);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [guide, setGuide] = useState<{ id: string; seatNote?: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);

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
      reps: String(exercise.reps),
      weightKg: String(exercise.weightKg),
      restMinutes: minutesLabel(exercise.restSeconds),
      libraryId: exercise.libraryId,
      seatNote: exercise.seatNote ?? '',
    })));
    setFormError(null);
    setEditorVisible(true);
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
      fail('اكتب اسم الجدول', 'مثال: علوي A أو تمرين الأرجل.');
      return;
    }
    if (exerciseDrafts.length === 0) {
      fail('أضف تمرينًا واحدًا على الأقل');
      return;
    }

    const exercises: WorkoutExercisePlan[] = [];
    for (const [index, exercise] of exerciseDrafts.entries()) {
      const sets = parseNumber(exercise.sets);
      const reps = parseNumber(exercise.reps);
      const weightKg = parseNumber(exercise.weightKg);
      const restMinutes = parseNumber(exercise.restMinutes);
      if (!exercise.name.trim()) {
        fail('اسم التمرين ناقص', `أكمل اسم التمرين رقم ${index + 1}.`);
        return;
      }
      if (
        !exercise.sets.trim() || !exercise.reps.trim() || !exercise.weightKg.trim() || !exercise.restMinutes.trim() ||
        !Number.isInteger(sets) || sets < 1 ||
        !Number.isInteger(reps) || reps < 1 ||
        !Number.isFinite(weightKg) || weightKg < 0 ||
        !Number.isFinite(restMinutes) || restMinutes < 0
      ) {
        fail(`راجع تفاصيل التمرين ${index + 1}`, 'المجموعات والتكرارات (أو الثواني) أعداد صحيحة من 1 فأكثر، والوزن والراحة لا تقل عن صفر ولا تُترك فارغة.');
        return;
      }
      exercises.push({
        id: exercise.id,
        name: exercise.name.trim(),
        sets,
        reps,
        weightKg,
        restSeconds: Math.round(restMinutes * 60),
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
    Alert.alert('حذف الجدول؟', `سيتم حذف «${plan.name}» فقط. سجلات التمارين السابقة ستبقى محفوظة.`, [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: () => deleteWorkoutPlan(plan.id) },
    ]);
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
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="رجوع"
          onPress={() => router.back()}
          style={styles.iconButton}
        >
          <Feather name="arrow-right" size={20} color={colors.foreground} />
        </Pressable>
        <View style={styles.topBarTitle}>
          <Text style={[styles.kicker, { color: colors.mutedForeground }]}>تدريبك بطريقتك</Text>
          <Heading title="تماريني" subtitle="أنشئ جداولك وسجّل كل مجموعة." />
        </View>
      </View>

      {activeWorkout ? (
        <Card style={[styles.activeCard, { borderColor: colors.primary }]}>
          <View style={styles.rowBetween}>
            <SmallTag label={`${completedSets} مجموعة مكتملة`} active />
            <View style={styles.alignEnd}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>{activeWorkout.planName}</Text>
              <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>لديك تمرين غير منتهٍ</Text>
            </View>
          </View>
          <ActionButton
            title="تابع التمرين"
            onPress={() => router.push('/workout-session')}
            icon={<Feather name="play" size={17} color={colors.primaryForeground} />}
            testID="resume-workout"
          />
        </Card>
      ) : null}

      <ExerciseAssistantEntry onPress={() => setAssistantOpen(true)} />

      {!editorVisible ? (
        <>
          <ActionButton
            title="أنشئ جدولًا جديدًا"
            onPress={beginNewPlan}
            icon={<Feather name="plus" size={18} color={colors.primaryForeground} />}
            testID="create-workout-plan"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="استكشف مكتبة التمارين"
            onPress={() => setLibraryOpen(true)}
            style={({ pressed }) => [styles.libraryEntry, { backgroundColor: colors.secondary, opacity: pressed ? 0.85 : 1 }]}
            testID="open-exercise-library"
          >
            <View style={[styles.libraryIcon, { backgroundColor: colors.card }]}>
              <Feather name="book-open" size={19} color={colors.primary} />
            </View>
            <View style={styles.alignEnd}>
              <Text style={[styles.cardTitle, { color: colors.secondaryForeground }]}>مكتبة التمارين</Text>
              <Text style={[styles.cardSubtitle, { color: colors.secondaryForeground }]}>صدر، ظهر، باي، تراي وأرجل · ضبط الجهاز وطريقة الأداء</Text>
            </View>
            <Feather name="chevron-left" size={18} color={colors.secondaryForeground} />
          </Pressable>
        </>
      ) : (
        <Card style={styles.editorCard}>
          <View style={styles.rowBetween}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="إغلاق محرر الجدول"
              onPress={resetEditor}
              style={styles.iconButton}
            >
              <Feather name="x" size={19} color={colors.mutedForeground} />
            </Pressable>
            <SectionTitle>{editingPlanId ? 'تعديل الجدول' : 'جدول جديد'}</SectionTitle>
          </View>
          <Field
            label="اسم الجدول"
            value={planName}
            onChangeText={setPlanName}
            placeholder="مثال: علوي A أو الأرجل"
            maxLength={40}
            testID="workout-plan-name"
          />
          {exerciseDrafts.map((exercise, index) => {
            const linked = matchesLibrary(exercise.name, exercise.libraryId) ? getLibraryExercise(exercise.libraryId) : undefined;
            const hold = isHoldExercise(linked?.id);
            return (
            <Card key={exercise.id} style={styles.exerciseDraftCard}>
              <View style={styles.rowBetween}>
                {exerciseDrafts.length > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`حذف التمرين ${index + 1}`}
                    onPress={() => setExerciseDrafts((current) => current.filter((item) => item.id !== exercise.id))}
                    style={styles.iconButton}
                  >
                    <Feather name="trash-2" size={16} color={colors.destructive} />
                  </Pressable>
                ) : <View />}
                <Text style={[styles.exerciseDraftTitle, { color: colors.foreground }]}>تمرين {index + 1}</Text>
              </View>
              <Field
                label="اسم التمرين"
                value={exercise.name}
                onChangeText={(name) => updateExerciseDraft(exercise.id, {
                  name,
                  libraryId: matchesLibrary(name, exercise.libraryId) ? exercise.libraryId : undefined,
                })}
                placeholder="مثال: ضغط صدر"
                maxLength={50}
                testID={`exercise-name-${index + 1}`}
              />
              {linked ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`دليل ${linked.name}`}
                  onPress={() => setGuide({ id: linked.id, seatNote: exercise.seatNote.trim() || undefined })}
                  style={[styles.linkedRow, { backgroundColor: colors.accent }]}
                >
                  <Feather name="info" size={15} color={colors.accentForeground} />
                  <Text style={[styles.linkedText, { color: colors.accentForeground }]}>
                    من المكتبة · {linked.target} · الأرقام أمثلة قابلة للتعديل
                  </Text>
                </Pressable>
              ) : null}
              <View style={styles.draftColumns}>
                <View style={styles.draftField}>
                  <Field
                    label="المجموعات"
                    value={exercise.sets}
                    onChangeText={(sets) => updateExerciseDraft(exercise.id, { sets })}
                    keyboardType="number-pad"
                    style={styles.compactInput}
                    testID={`exercise-sets-${index + 1}`}
                  />
                </View>
                <View style={styles.draftField}>
                  <Field
                    label={hold ? 'الثواني' : 'التكرارات'}
                    value={exercise.reps}
                    onChangeText={(reps) => updateExerciseDraft(exercise.id, { reps })}
                    keyboardType="number-pad"
                    style={styles.compactInput}
                    testID={`exercise-reps-${index + 1}`}
                  />
                </View>
                <View style={styles.draftField}>
                  <Field
                    label="الوزن كغ"
                    value={exercise.weightKg}
                    onChangeText={(weightKg) => updateExerciseDraft(exercise.id, { weightKg })}
                    keyboardType="decimal-pad"
                    style={styles.compactInput}
                    testID={`exercise-weight-${index + 1}`}
                  />
                </View>
              </View>
              <Field
                label="الراحة بين المجموعات (دقائق)"
                value={exercise.restMinutes}
                onChangeText={(restMinutes) => updateExerciseDraft(exercise.id, { restMinutes })}
                keyboardType="decimal-pad"
                placeholder="2"
                testID={`exercise-rest-${index + 1}`}
              />
              <Field
                label="ملاحظة ضبط الجهاز (اختياري)"
                value={exercise.seatNote}
                onChangeText={(seatNote) => updateExerciseDraft(exercise.id, { seatNote })}
                placeholder="مثال: الكرسي 4 · جهاز رقم 12"
                maxLength={60}
                testID={`exercise-seat-${index + 1}`}
              />
            </Card>
            );
          })}
          <ActionButton
            title="اختر من مكتبة التمارين"
            secondary
            onPress={() => setLibraryOpen(true)}
            icon={<Feather name="book-open" size={17} color={colors.secondaryForeground} />}
            testID="add-from-library"
          />
          <ActionButton
            title="أضف تمرينًا للجدول"
            secondary
            onPress={() => setExerciseDrafts((current) => [...current, makeExerciseDraft()])}
            icon={<Feather name="plus" size={17} color={colors.secondaryForeground} />}
            testID="add-exercise-to-plan"
          />
          {formError ? (
            <View style={[styles.errorBox, { borderColor: colors.destructive }]} accessibilityLiveRegion="polite">
              <Feather name="alert-circle" size={15} color={colors.destructive} />
              <Text style={[styles.errorText, { color: colors.destructive }]}>{formError}</Text>
            </View>
          ) : null}
          <ActionButton
            title={editingPlanId ? 'حفظ التعديلات' : 'حفظ الجدول'}
            onPress={savePlan}
            icon={<Feather name="check" size={18} color={colors.primaryForeground} />}
            testID="save-workout-plan"
          />
        </Card>
      )}

      <View style={styles.sectionHeader}>
        <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>{workoutPlans.length} جداول</Text>
        <SectionTitle>جداولك</SectionTitle>
      </View>
      {!ready ? (
        <Card><Text style={[styles.emptyText, { color: colors.mutedForeground }]}>يتم تحميل جداولك…</Text></Card>
      ) : workoutPlans.length === 0 ? (
        <Card style={styles.emptyCard}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.accent }]}>
            <Feather name="activity" size={22} color={colors.accentForeground} />
          </View>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>ابدأ بجدول يناسبك</Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            أضف التمارين وعدد المجموعات والتكرارات والوزن والراحة التي تريدها.
          </Text>
        </Card>
      ) : (
        workoutPlans.map((plan) => (
          <Card key={plan.id} style={styles.planCard}>
            <View style={styles.rowBetween}>
              <View style={styles.planActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`تعديل ${plan.name}`}
                  onPress={() => editPlan(plan)}
                  style={styles.iconButton}
                  testID={`edit-plan-${plan.id}`}
                >
                  <Feather name="edit-2" size={17} color={colors.mutedForeground} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`حذف ${plan.name}`}
                  onPress={() => askDeletePlan(plan)}
                  style={styles.iconButton}
                  testID={`delete-plan-${plan.id}`}
                >
                  <Feather name="trash-2" size={17} color={colors.destructive} />
                </Pressable>
              </View>
              <View style={styles.alignEnd}>
                <Text style={[styles.cardTitle, { color: colors.foreground }]}>{plan.name}</Text>
                <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
                  {plan.exercises.length} تمارين
                </Text>
              </View>
            </View>
            <View style={styles.exerciseSummaryList}>
              {plan.exercises.map((exercise) => (
                <View key={exercise.id} style={[styles.exerciseSummary, { borderTopColor: colors.border }]}>
                  <Text style={[styles.exerciseSummaryText, { color: colors.mutedForeground }]}>
                    {exercise.sets} × {exercise.reps}{isHoldExercise(exercise.libraryId) ? ' ث' : ''} · {exercise.weightKg > 0 ? `${exercise.weightKg} كغ` : 'لم يُسجَّل وزن إضافي'} · راحة {minutesLabel(exercise.restSeconds)} د
                  </Text>
                  {getLibraryExercise(exercise.libraryId) ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`دليل ${exercise.name}`}
                      onPress={() => setGuide({ id: exercise.libraryId!, seatNote: exercise.seatNote })}
                      style={styles.summaryNameBtn}
                    >
                      <Feather name="info" size={13} color={colors.primary} />
                      <Text style={[styles.exerciseName, { color: colors.foreground }]}>{exercise.name}</Text>
                    </Pressable>
                  ) : (
                    <Text style={[styles.exerciseName, { color: colors.foreground }]}>{exercise.name}</Text>
                  )}
                </View>
              ))}
            </View>
            <ActionButton
              title={activeWorkout ? 'أنهِ التمرين الجاري أولًا' : 'ابدأ هذا الجدول'}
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
          <View style={styles.sectionHeader}>
            <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>{workoutSessions.length} محفوظ</Text>
            <SectionTitle>آخر التمارين</SectionTitle>
          </View>
          {workoutSessions.map((session) => {
            const done = session.exercises.reduce(
              (sum, exercise) => sum + exercise.sets.filter((set) => set.completed).length,
              0,
            );
            const expanded = expandedSessionId === session.id;
            return (
              <Card key={session.id} style={styles.historyCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${expanded ? 'إخفاء' : 'عرض'} تفاصيل ${session.planName}`}
                  onPress={() => setExpandedSessionId(expanded ? null : session.id)}
                  style={styles.rowBetween}
                  testID={`toggle-session-${session.id}`}
                >
                  <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
                  <View style={styles.alignEnd}>
                    <Text style={[styles.historyTitle, { color: colors.foreground }]}>{session.planName}</Text>
                    <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
                      {new Date(session.startedAt).toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' })} · {done} مجموعة مكتملة · {session.exercises.length} تمارين
                    </Text>
                  </View>
                </Pressable>
                {expanded ? (
                  <View style={styles.historyDetails}>
                    {session.exercises.map((exercise) => (
                      <View key={exercise.id} style={[styles.historyExercise, { borderTopColor: colors.border }]}>
                        <Text style={[styles.exerciseName, { color: colors.foreground }]}>{exercise.name}</Text>
                        {exercise.sets.map((set, setIndex) => (
                          <Text key={set.id} style={[styles.historySet, { color: colors.mutedForeground }]}>
                            مجموعة {setIndex + 1} · {set.reps} {isHoldExercise(exercise.libraryId) ? 'ثانية' : 'عدة'} · {set.weightKg > 0 ? `${set.weightKg} كغ` : 'لم يُسجَّل وزن إضافي'} · راحة {minutesLabel(set.restSeconds)} د · {set.completed ? 'مكتملة' : 'غير مكتملة'}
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
        addLabel={editorVisible ? 'أضف للمسودة' : 'ابدأ جدولًا بها'}
      />
      <ExerciseAssistantModal visible={assistantOpen} onClose={() => setAssistantOpen(false)} />
      <ExerciseGuideModal libraryId={guide?.id ?? null} seatNote={guide?.seatNote} onClose={() => setGuide(null)} />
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
  draftColumns: { flexDirection: 'row-reverse', gap: 8 },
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
});
