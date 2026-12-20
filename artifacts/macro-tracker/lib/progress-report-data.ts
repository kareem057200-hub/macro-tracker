import type { BodyEntry, DiaryEntry, WeightEntry, WorkoutSession } from '../context/MacroContext.ts';
import { findPreviousExercisePerformance } from './workout-comparison.ts';
import { estimateWorkoutEnergy } from './workout-energy-estimate.ts';

export type ProgressReportDay = {
  date: string;
  logged: boolean;
  entries: number;
  approximateEntries: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type ProgressReportData = {
  start: string;
  end: string;
  days: ProgressReportDay[];
  loggedDays: number;
  averages: Pick<ProgressReportDay, 'calories' | 'protein' | 'carbs' | 'fat'> | null;
  completedWorkouts: number;
  estimatedWorkoutCalories: number | null;
  exerciseChanges: Array<{ name: string; direction: 'up' | 'down'; kilograms: number }>;
  weight: { first: WeightEntry | null; last: WeightEntry | null; change: number | null };
  bodyMeasurements: BodyEntry[];
};

function isDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime())
    && date.getFullYear() === year
    && date.getMonth() + 1 === month
    && date.getDate() === day;
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function nextDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + 1);
  return dateKey(date);
}

function localDateFromTimestamp(value: string | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? dateKey(date) : null;
}

function roundOne(value: number) {
  return Math.round(value * 10) / 10;
}

function completedSets(session: WorkoutSession) {
  return session.exercises.flatMap((exercise) => exercise.sets
    .filter((set) => set.completed && Number.isFinite(set.weightKg) && set.weightKg >= 0)
    .map((set) => ({ exercise, set })));
}

export function buildProgressReportData(input: {
  start: string;
  end: string;
  entries: readonly DiaryEntry[];
  workoutSessions: readonly WorkoutSession[];
  weightLogs: readonly WeightEntry[];
  bodyLogs: readonly BodyEntry[];
  currentWeightKg?: number | null;
  exerciseCategory?: (libraryId?: string | null) => 'strength' | 'cardio' | 'mobility' | 'power' | undefined;
}): ProgressReportData | null {
  const { start, end } = input;
  if (!isDateKey(start) || !isDateKey(end) || start > end) return null;

  const daily = new Map<string, ProgressReportDay>();
  for (const entry of input.entries) {
    if (entry.date < start || entry.date > end) continue;
    if (![entry.calories, entry.protein, entry.carbs, entry.fat].every((value) => Number.isFinite(value) && value >= 0)) continue;
    const day = daily.get(entry.date) ?? {
      date: entry.date,
      logged: true,
      entries: 0,
      approximateEntries: 0,
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    };
    day.entries += 1;
    if (entry.food.nutritionIsApproximate || entry.food.nutritionConfidence === 'low') day.approximateEntries += 1;
    day.calories += entry.calories;
    day.protein += entry.protein;
    day.carbs += entry.carbs;
    day.fat += entry.fat;
    daily.set(entry.date, day);
  }

  const days: ProgressReportDay[] = [];
  for (let day = start; day <= end; day = nextDate(day)) {
    const totals = daily.get(day);
    days.push(totals
      ? {
          ...totals,
          calories: roundOne(totals.calories),
          protein: roundOne(totals.protein),
          carbs: roundOne(totals.carbs),
          fat: roundOne(totals.fat),
        }
      : { date: day, logged: false, entries: 0, approximateEntries: 0, calories: 0, protein: 0, carbs: 0, fat: 0 });
  }

  const logged = days.filter((day) => day.logged);
  const averages = logged.length
    ? {
        calories: roundOne(logged.reduce((sum, day) => sum + day.calories, 0) / logged.length),
        protein: roundOne(logged.reduce((sum, day) => sum + day.protein, 0) / logged.length),
        carbs: roundOne(logged.reduce((sum, day) => sum + day.carbs, 0) / logged.length),
        fat: roundOne(logged.reduce((sum, day) => sum + day.fat, 0) / logged.length),
      }
    : null;

  const completedWorkouts = input.workoutSessions.filter((session) => {
    const date = localDateFromTimestamp(session.completedAt);
    return date !== null && date >= start && date <= end && completedSets(session).length > 0;
  });
  const bodyWeightKg = input.weightLogs
    .filter((weight) => weight.date <= end && Number.isFinite(weight.kilograms) && weight.kilograms > 0)
    .sort((left, right) => left.date.localeCompare(right.date))
    .at(-1)?.kilograms ?? input.currentWeightKg ?? null;
  const workoutEstimates = completedWorkouts
    .map((session) => estimateWorkoutEnergy({
      ...session,
      exercises: session.exercises.map((exercise) => ({
        ...exercise,
        category: input.exerciseCategory?.(exercise.libraryId),
      })),
    }, bodyWeightKg))
    .filter((estimate): estimate is NonNullable<typeof estimate> => estimate !== null);
  const estimatedWorkoutCalories = workoutEstimates.length
    ? workoutEstimates.reduce((sum, estimate) => sum + estimate.calories, 0)
    : null;

  const currentExercises = new Map<string, { name: string; libraryId?: string; maxWeight: number }>();
  for (const session of completedWorkouts) {
    for (const { exercise, set } of completedSets(session)) {
      const key = exercise.libraryId ? `id:${exercise.libraryId}` : `name:${exercise.name.trim().toLocaleLowerCase()}`;
      const current = currentExercises.get(key) ?? { name: exercise.name, libraryId: exercise.libraryId, maxWeight: 0 };
      current.maxWeight = Math.max(current.maxWeight, set.weightKg);
      currentExercises.set(key, current);
    }
  }
  const beforePeriod = input.workoutSessions.filter((session) => {
    const date = localDateFromTimestamp(session.completedAt ?? session.startedAt);
    return date !== null && date < start;
  });
  const baselineSession = { id: '__progress_report__', startedAt: `${start}T00:00:00` };
  const exerciseChanges = [...currentExercises.entries()].flatMap(([key, current]) => {
    const previous = findPreviousExercisePerformance(
      beforePeriod,
      baselineSession,
      { name: current.name, libraryId: current.libraryId },
    )?.exercise;
    const previousMaxWeight = previous?.sets
      .filter((set) => set.completed)
      .reduce((maximum, set) => Math.max(maximum, set.weightKg), 0) ?? 0;
    const delta = roundOne(current.maxWeight - previousMaxWeight);
    return previousMaxWeight > 0 && delta !== 0
      ? [{ key, name: current.name, direction: delta > 0 ? 'up' as const : 'down' as const, kilograms: Math.abs(delta) }]
      : [];
  }).sort((a, b) => a.name.localeCompare(b.name));

  const weights = input.weightLogs
    .filter((weight) => weight.date >= start && weight.date <= end && Number.isFinite(weight.kilograms) && weight.kilograms > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const first = weights[0] ?? null;
  const last = weights.at(-1) ?? null;
  const measurements = input.bodyLogs
    .filter((measurement) => measurement.date >= start && measurement.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    start,
    end,
    days,
    loggedDays: logged.length,
    averages,
    completedWorkouts: completedWorkouts.length,
    estimatedWorkoutCalories,
    exerciseChanges: exerciseChanges.map(({ name, direction, kilograms }) => ({ name, direction, kilograms })),
    weight: {
      first,
      last,
      change: first && last && first.id !== last.id ? roundOne(last.kilograms - first.kilograms) : null,
    },
    bodyMeasurements: measurements,
  };
}
