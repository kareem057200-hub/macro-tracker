import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateWorkoutEnergy } from '../lib/workout-energy-estimate.ts';

const completed = {
  startedAt: '2026-12-20T09:00:00.000Z',
  completedAt: '2026-12-20T10:00:00.000Z',
  exercises: [
    { name: 'Bench press', libraryId: 'barbell-bench-press', sets: [{ reps: 10, weightKg: 50, completed: true }] },
    { name: 'Walk', libraryId: 'treadmill-walk', category: 'cardio', sets: [{ reps: 12, weightKg: 0, completed: true }] },
  ],
};

test('estimates workout energy from recorded body weight, session time, and exercise categories', () => {
  const result = estimateWorkoutEnergy(completed, 70);
  assert.ok(result);
  assert.equal(result.durationMinutes, 60);
  assert.equal(result.completedSets, 2);
  assert.equal(result.repetitions, 22);
  assert.equal(result.volumeKg, 500);
  assert.equal(result.met, 3.8);
  assert.ok(result.calories > 0);
});

test('does not estimate without a plausible body weight, duration, or completed sets', () => {
  assert.equal(estimateWorkoutEnergy(completed, null), null);
  assert.equal(estimateWorkoutEnergy({ ...completed, completedAt: '2026-12-20T09:01:00.000Z' }, 70), null);
  assert.equal(estimateWorkoutEnergy({
    ...completed,
    exercises: [{ ...completed.exercises[0], sets: [{ reps: 10, weightKg: 50, completed: false }] }],
  }, 70), null);
});

test('lifting volume adds a small capped adjustment to the MET and duration estimate', () => {
  const lowVolume = estimateWorkoutEnergy({
    ...completed,
    exercises: [{ name: 'Bench press', sets: [{ reps: 10, weightKg: 5, completed: true }] }],
  }, 70);
  const highVolume = estimateWorkoutEnergy({
    ...completed,
    exercises: [{ name: 'Bench press', sets: [{ reps: 600, weightKg: 50, completed: true }] }],
  }, 70);

  assert.ok(lowVolume && highVolume);
  assert.ok(highVolume.calories > lowVolume.calories);
  assert.ok(highVolume.calories <= Math.round(lowVolume.calories * 1.1) + 1);
  assert.equal(highVolume.volumeKg, 30_000);
});
