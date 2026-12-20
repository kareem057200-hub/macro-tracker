import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProgressReportData } from '../lib/progress-report-data.ts';

const empty = { entries: [], workoutSessions: [], weightLogs: [], bodyLogs: [] };

test('report keeps empty days blank and averages only logged days', () => {
  const report = buildProgressReportData({
    ...empty,
    start: '2026-12-20',
    end: '2026-12-22',
    entries: [
      { id: 'a', date: '2026-12-20', meal: 'lunch', food: {}, calories: 500, protein: 25, carbs: 40, fat: 15 },
      { id: 'b', date: '2026-12-20', meal: 'dinner', food: {}, calories: 700, protein: 30, carbs: 65, fat: 20 },
      { id: 'c', date: '2026-12-22', meal: 'lunch', food: { nutritionConfidence: 'low' }, calories: 900, protein: 35, carbs: 90, fat: 25 },
    ],
  });
  assert.ok(report);
  assert.equal(report.days.length, 3);
  assert.equal(report.days[1].logged, false);
  assert.deepEqual(report.averages, { calories: 1050, protein: 45, carbs: 97.5, fat: 30 });
  assert.equal(report.days[2].approximateEntries, 1);
});

test('report compares completed lifts with the most recent session before the period', () => {
  const report = buildProgressReportData({
    ...empty,
    start: '2026-12-20',
    end: '2026-12-21',
    currentWeightKg: 70,
    workoutSessions: [
      {
        id: 'before', planId: 'p', planName: 'A', startedAt: '2026-12-18T10:00:00Z', completedAt: '2026-12-18T11:00:00Z',
        exercises: [{ id: 'e1', name: 'Bench press', libraryId: 'bench', sets: [{ id: 's1', reps: 8, weightKg: 50, restSeconds: 60, completed: true }] }],
      },
      {
        id: 'after', planId: 'p', planName: 'A', startedAt: '2026-12-20T10:00:00Z', completedAt: '2026-12-20T11:00:00Z',
        exercises: [{ id: 'e2', name: 'Bench press', libraryId: 'bench', sets: [{ id: 's2', reps: 8, weightKg: 55, restSeconds: 60, completed: true }] }],
      },
    ],
  });
  assert.ok(report);
  assert.equal(report.completedWorkouts, 1);
  assert.equal(report.estimatedWorkoutCalories, 257);
  assert.deepEqual(report.exerciseChanges, [{ name: 'Bench press', direction: 'up', kilograms: 5 }]);
});

test('report includes only the selected weight and measurement range', () => {
  const report = buildProgressReportData({
    ...empty,
    start: '2026-12-20',
    end: '2026-12-31',
    weightLogs: [
      { id: 'old', date: '2026-12-19', kilograms: 80 },
      { id: 'first', date: '2026-12-20', kilograms: 79.5 },
      { id: 'last', date: '2026-12-25', kilograms: 78.8 },
    ],
    bodyLogs: [
      { id: 'outside', date: '2026-12-19', measurements: { waist: 90 } },
      { id: 'inside', date: '2026-12-22', measurements: { waist: 89 } },
    ],
  });
  assert.ok(report);
  assert.deepEqual(report.weight, {
    first: { id: 'first', date: '2026-12-20', kilograms: 79.5 },
    last: { id: 'last', date: '2026-12-25', kilograms: 78.8 },
    change: -0.7,
  });
  assert.deepEqual(report.bodyMeasurements.map((entry) => entry.id), ['inside']);
});

test('invalid or reversed custom dates are rejected', () => {
  assert.equal(buildProgressReportData({ ...empty, start: '2026-02-30', end: '2026-03-01' }), null);
  assert.equal(buildProgressReportData({ ...empty, start: '2026-12-21', end: '2026-12-20' }), null);
});
