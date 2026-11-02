import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findPreviousExercisePerformance,
  findPreviousWorkoutSession,
  pairWorkoutExercises,
} from '../lib/workout-comparison.ts';

const target = { name: 'Leg extension', libraryId: 'leg-extension' };
const completeExercise = (overrides = {}) => ({
  ...target,
  sets: [{ completed: true, reps: 12, weightKg: 35 }],
  ...overrides,
});
const session = (id, startedAt, exercises, completedAt = startedAt) => ({
  id,
  startedAt,
  completedAt,
  exercises,
});

test('chooses the newest completed prior session for the same exercise', () => {
  const sessions = [
    session('old', '2026-10-01T10:00:00.000Z', [completeExercise({ sets: [{ completed: true, reps: 10, weightKg: 30 }] })]),
    session('future', '2026-11-03T10:00:00.000Z', [completeExercise({ sets: [{ completed: true, reps: 20, weightKg: 50 }] })]),
    session('latest', '2026-10-30T10:00:00.000Z', [completeExercise({ sets: [{ completed: true, reps: 12, weightKg: 37.5 }] })]),
    session('active', '2026-11-02T10:00:00.000Z', [completeExercise()]),
  ];

  const result = findPreviousExercisePerformance(sessions, { id: 'active', startedAt: '2026-11-02T10:00:00.000Z' }, target);
  assert.equal(result?.session.id, 'latest');
  assert.equal(result?.exercise.sets[0].weightKg, 37.5);
});

test('matches custom exercises by normalized name when a library ID is absent', () => {
  const previous = session('previous', '2026-10-30T10:00:00.000Z', [{
    name: '  Dumbbell   Curl ',
    sets: [{ completed: true, reps: 10, weightKg: 8 }],
  }]);

  const result = findPreviousExercisePerformance(
    [previous],
    { id: 'active', startedAt: '2026-11-02T10:00:00.000Z' },
    { name: 'dumbbell curl' },
  );
  assert.equal(result?.session.id, 'previous');
});

test('does not match different library exercises by name alone', () => {
  const previous = session('previous', '2026-10-30T10:00:00.000Z', [
    completeExercise({ libraryId: 'different-exercise' }),
  ]);

  assert.equal(
    findPreviousExercisePerformance(
      [previous],
      { id: 'active', startedAt: '2026-11-02T10:00:00.000Z' },
      target,
    ),
    null,
  );
});

test('skips an older workout exercise with no completed sets', () => {
  const incomplete = session('incomplete', '2026-10-31T10:00:00.000Z', [
    completeExercise({ sets: [{ completed: false, reps: 12, weightKg: 35 }] }),
  ]);
  const completed = session('completed', '2026-10-29T10:00:00.000Z', [completeExercise()]);

  const result = findPreviousExercisePerformance(
    [incomplete, completed],
    { id: 'active', startedAt: '2026-11-02T10:00:00.000Z' },
    target,
  );
  assert.equal(result?.session.id, 'completed');
});

test('returns no comparison when no past session has a matching exercise', () => {
  const unrelated = session('other', '2026-10-30T10:00:00.000Z', [{
    name: 'Dumbbell Row',
    libraryId: 'dumbbell-row',
    sets: [{ completed: true, reps: 10, weightKg: 20 }],
  }]);

  assert.equal(
    findPreviousExercisePerformance(
      [unrelated],
      { id: 'active', startedAt: '2026-11-02T10:00:00.000Z' },
      target,
    ),
    null,
  );
});

test('finds the most recent completed session from the same workout plan', () => {
  const chestSession = (id, startedAt, planId = 'chest', completedAt = startedAt) => ({
    id,
    planId,
    planName: 'Chest day',
    startedAt,
    completedAt,
    exercises: [completeExercise()],
  });
  const sessions = [
    chestSession('old', '2026-10-10T10:00:00.000Z'),
    chestSession('other-plan', '2026-10-31T10:00:00.000Z', 'legs'),
    chestSession('future', '2026-11-05T10:00:00.000Z'),
    chestSession('latest', '2026-10-31T10:00:00.000Z'),
    chestSession('active', '2026-11-02T10:00:00.000Z'),
  ];

  const result = findPreviousWorkoutSession(
    sessions,
    { id: 'active', planId: 'chest', planName: 'Chest day', startedAt: '2026-11-02T10:00:00.000Z' },
  );
  assert.equal(result?.id, 'latest');
});

test('pairs each workout exercise once and retains removed or newly added exercises', () => {
  const current = [
    completeExercise({ name: 'Bench Press', libraryId: 'bench' }),
    completeExercise({ name: 'Cable Fly', libraryId: 'cable-fly' }),
  ];
  const previous = [
    completeExercise({ name: 'Bench Press', libraryId: 'bench' }),
    completeExercise({ name: 'Incline Press', libraryId: 'incline-press' }),
  ];

  const pairs = pairWorkoutExercises(current, previous);
  assert.deepEqual(pairs.map(({ current: now, previous: before }) => [
    now?.name ?? null,
    before?.name ?? null,
  ]), [
    ['Bench Press', 'Bench Press'],
    ['Cable Fly', null],
    [null, 'Incline Press'],
  ]);
});
