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
  exercises: ComparableExercise[];
};

export type ExerciseIdentity = Pick<ComparableExercise, 'name' | 'libraryId'>;

export type PreviousExercisePerformance = {
  session: ComparableSession;
  exercise: ComparableExercise;
};

function normalizedName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function sameExercise(target: ExerciseIdentity, candidate: ExerciseIdentity) {
  if (target.libraryId && candidate.libraryId) return target.libraryId === candidate.libraryId;
  return normalizedName(target.name) === normalizedName(candidate.name);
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
