import test from 'node:test';
import assert from 'node:assert/strict';
import { findPreviousExercisePerformance } from '../lib/workout-comparison.ts';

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
