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

function normalizedName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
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
