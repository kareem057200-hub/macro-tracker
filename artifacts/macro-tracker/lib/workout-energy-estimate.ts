export type WorkoutEnergySession = {
  startedAt: string;
  completedAt?: string;
  exercises: Array<{
    name: string;
    libraryId?: string;
    category?: 'strength' | 'power' | 'cardio' | 'mobility';
    sets: Array<{ reps: number; weightKg: number; completed: boolean }>;
  }>;
};

export type WorkoutEnergyEstimate = {
  calories: number;
  durationMinutes: number;
  completedSets: number;
  repetitions: number;
  volumeKg: number;
  bodyWeightKg: number;
  met: number;
};

const MET_BY_CATEGORY = {
  strength: 3.5,
  power: 4.5,
  cardio: 4,
  mobility: 2.3,
} as const;

export function estimateWorkoutEnergy(
  session: WorkoutEnergySession,
  bodyWeightKg: number | null | undefined,
  now = Date.now(),
): WorkoutEnergyEstimate | null {
  if (!Number.isFinite(bodyWeightKg) || !bodyWeightKg || bodyWeightKg < 25 || bodyWeightKg > 350) return null;
  const start = Date.parse(session.startedAt);
  const end = session.completedAt ? Date.parse(session.completedAt) : now;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  const durationMinutes = Math.min(240, Math.max(0, (end - start) / 60_000));
  const exercises = session.exercises.flatMap((exercise) => {
    const completedSets = exercise.sets.filter((set) => set.completed);
    const category = exercise.category ?? 'strength';
    return completedSets.map((set) => ({ set, met: MET_BY_CATEGORY[category] }));
  });
  if (durationMinutes < 2 || exercises.length === 0) return null;
  const met = exercises.reduce((sum, exercise) => sum + exercise.met, 0) / exercises.length;
  const repetitions = exercises.reduce(
    (sum, exercise) => sum + (Number.isFinite(exercise.set.reps) ? Math.max(0, exercise.set.reps) : 0),
    0,
  );
  const volumeKg = exercises.reduce(
    (sum, exercise) => {
      const reps = Number.isFinite(exercise.set.reps) ? Math.max(0, exercise.set.reps) : 0;
      const weightKg = Number.isFinite(exercise.set.weightKg) ? Math.max(0, exercise.set.weightKg) : 0;
      const setVolume = reps * weightKg;
      return sum + (Number.isFinite(setVolume) ? setVolume : 0);
    },
    0,
  );
  // Lifting volume contributes modestly; it cannot inflate the MET/time estimate by more than 10%.
  const volumeBonus = Math.min(0.1, volumeKg / (bodyWeightKg * 300) * 0.1);
  const calories = Math.round(met * 3.5 * bodyWeightKg * durationMinutes / 200 * (1 + volumeBonus));
  if (!Number.isFinite(calories) || calories <= 0) return null;
  return {
    calories,
    durationMinutes: Math.round(durationMinutes),
    completedSets: exercises.length,
    repetitions,
    volumeKg: Math.round(volumeKg),
    bodyWeightKg,
    met: Math.round(met * 10) / 10,
  };
}

export function localWorkoutDateKey(timestamp: string) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
