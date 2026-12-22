export type ComparableWorkoutSet = {
  completed: boolean;
  reps: number;
  weightKg: number;
};

export type ComparableExercise = {
  name: string;
  libraryId?: string;
  sets: ComparableWorkoutSet[];
};

export type ComparableSession = {
  id: string;
  startedAt: string;
  completedAt?: string;
  planId?: string;
  planName?: string;
  exercises: ComparableExercise[];
};

export type ExerciseIdentity = Pick<ComparableExercise, 'name' | 'libraryId'>;

export type PreviousExercisePerformance = {
  session: ComparableSession;
  exercise: ComparableExercise;
};

export type WorkoutExercisePair = {
  current: ComparableExercise | null;
  previous: ComparableExercise | null;
};

export type WeekRange = { start: string; end: string };

export type WeeklyExerciseSummary = {
  key: string;
  name: string;
  libraryId?: string;
  completedSets: number;
  reps: number;
  maxWeightKg: number;
  weightedVolume: number;
};

function normalizedName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getWorkoutWeekRange(anchorDate: string, offset = 0): WeekRange {
  const [year, month, day] = anchorDate.split('-').map(Number);
  const start = new Date(year, month - 1, day, 12);
  start.setDate(start.getDate() - start.getDay() + offset * 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { start: dateKey(start), end: dateKey(end) };
}

export function summarizeWorkoutWeek(
  sessions: readonly ComparableSession[],
  range: WeekRange,
): WeeklyExerciseSummary[] {
  const summaries = new Map<string, WeeklyExerciseSummary>();
  for (const session of sessions) {
    const timestamp = Date.parse(session.completedAt ?? session.startedAt);
    if (!Number.isFinite(timestamp)) continue;
    const key = dateKey(new Date(timestamp));
    if (key < range.start || key > range.end) continue;

    for (const exercise of session.exercises) {
      const completed = exercise.sets.filter((set) => set.completed);
      if (!completed.length) continue;
      const key = exercise.libraryId ? `library:${exercise.libraryId}` : `name:${normalizedName(exercise.name)}`;
      const summary = summaries.get(key) ?? {
        key,
        name: exercise.name,
        libraryId: exercise.libraryId,
        completedSets: 0,
        reps: 0,
        maxWeightKg: 0,
        weightedVolume: 0,
      };
      for (const set of completed) {
        summary.completedSets += 1;
        summary.reps += set.reps;
        summary.maxWeightKg = Math.max(summary.maxWeightKg, set.weightKg);
        summary.weightedVolume += set.weightKg > 0 ? set.weightKg * set.reps : 0;
      }
      summaries.set(key, summary);
    }
  }
  return [...summaries.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function pairWeeklyExerciseSummaries(
  current: readonly WeeklyExerciseSummary[],
  previous: readonly WeeklyExerciseSummary[],
) {
  const previousByKey = new Map(previous.map((item) => [item.key, item]));
  const currentByKey = new Map(current.map((item) => [item.key, item]));
  const keys = [...new Set([...currentByKey.keys(), ...previousByKey.keys()])];
  return keys.map((key) => ({
    current: currentByKey.get(key) ?? null,
    previous: previousByKey.get(key) ?? null,
  })).sort((a, b) =>
    (a.current?.name ?? a.previous?.name ?? '').localeCompare(b.current?.name ?? b.previous?.name ?? ''),
  );
}

function sameExercise(target: ExerciseIdentity, candidate: ExerciseIdentity) {
  if (target.libraryId && candidate.libraryId) return target.libraryId === candidate.libraryId;
  return normalizedName(target.name) === normalizedName(candidate.name);
}

export function findPreviousWorkoutSession<Session extends ComparableSession>(
  sessions: readonly Session[],
  current: Pick<Session, 'id' | 'startedAt' | 'planId' | 'planName'>,
): Session | null {
  const currentStart = Date.parse(current.startedAt);
  if (!Number.isFinite(currentStart)) return null;

  const candidates = sessions
    .filter((session) => {
      if (session.id === current.id) return false;
      if (current.planId && session.planId) return current.planId === session.planId;
      return Boolean(current.planName && session.planName &&
        normalizedName(current.planName) === normalizedName(session.planName));
    })
    .map((session) => ({
      session,
      completedAt: Date.parse(session.completedAt ?? session.startedAt),
    }))
    .filter(({ session, completedAt }) =>
      Number.isFinite(completedAt) && completedAt < currentStart &&
      session.exercises.some((exercise) => exercise.sets.some((set) => set.completed)),
    )
    .sort((a, b) => b.completedAt - a.completedAt);

  return candidates[0]?.session ?? null;
}

export function pairWorkoutExercises(
  current: readonly ComparableExercise[],
  previous: readonly ComparableExercise[],
): WorkoutExercisePair[] {
  const unmatchedPrevious = [...previous];
  const pairs = current.map((currentExercise) => {
    const matchIndex = unmatchedPrevious.findIndex((candidate) => sameExercise(currentExercise, candidate));
    if (matchIndex === -1) return { current: currentExercise, previous: null };
    const [previousExercise] = unmatchedPrevious.splice(matchIndex, 1);
    return { current: currentExercise, previous: previousExercise };
  });

  return [
    ...pairs,
    ...unmatchedPrevious.map((previousExercise) => ({ current: null, previous: previousExercise })),
  ];
}

export function findPreviousExercisePerformance(
  sessions: readonly ComparableSession[],
  activeSession: Pick<ComparableSession, 'id' | 'startedAt'>,
  target: Pick<ComparableExercise, 'name' | 'libraryId'>,
): PreviousExercisePerformance | null {
  const activeStart = Date.parse(activeSession.startedAt);
  if (!Number.isFinite(activeStart)) return null;

  const candidates = sessions
    .filter((session) => session.id !== activeSession.id)
    .map((session) => ({
      session,
      completedAt: Date.parse(session.completedAt ?? session.startedAt),
    }))
    .filter(({ completedAt }) => Number.isFinite(completedAt) && completedAt < activeStart)
    .sort((a, b) => b.completedAt - a.completedAt);

  for (const { session } of candidates) {
    const exercise = session.exercises.find(
      (candidate) => sameExercise(target, candidate) &&
        candidate.sets.some((set) => set.completed),
    );
    if (exercise) return { session, exercise };
  }
  return null;
}

export function findRecentExercisePerformances(
  sessions: readonly ComparableSession[],
  activeSession: Pick<ComparableSession, 'id' | 'startedAt'>,
  target: Pick<ComparableExercise, 'name' | 'libraryId'>,
  limit = 2,
): PreviousExercisePerformance[] {
  const activeStart = Date.parse(activeSession.startedAt);
  if (!Number.isFinite(activeStart) || limit < 1) return [];
  return sessions
    .filter((session) => session.id !== activeSession.id)
    .map((session) => ({
      session,
      completedAt: Date.parse(session.completedAt ?? session.startedAt),
    }))
    .filter(({ session, completedAt }) =>
      Number.isFinite(completedAt) && completedAt < activeStart &&
      session.exercises.some((exercise) => sameExercise(target, exercise) && exercise.sets.some((set) => set.completed)),
    )
    .sort((a, b) => b.completedAt - a.completedAt)
    .map(({ session }) => ({
      session,
      exercise: session.exercises.find(
        (exercise) => sameExercise(target, exercise) && exercise.sets.some((set) => set.completed),
      )!,
    }))
    .slice(0, limit);
}
