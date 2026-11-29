import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWeeklyReviewData,
  hasWeeklyReviewBehaviorData,
  makeWeeklyReviewPrompt,
  parseCardioMinutesInput,
  withSelfReportedCardioMinutes,
} from '../lib/weekly-review.ts';

const goals = { calories: 2000, protein: 130, carbs: 220, fat: 65 };

test('summarizes only the seven complete days and averages logged days only', () => {
  const review = buildWeeklyReviewData({
    today: '2026-11-29',
    entries: [
      { date: '2026-11-28', calories: 1800, protein: 110, carbs: 200, fat: 60 },
      { date: '2026-11-28', calories: 200, protein: 10, carbs: 20, fat: 5 },
      { date: '2026-11-26', calories: 1600, protein: 100, carbs: 180, fat: 55 },
      { date: '2026-11-21', calories: 999, protein: 99, carbs: 99, fat: 99 },
      { date: '2026-11-29', calories: 999, protein: 99, carbs: 99, fat: 99 },
    ],
    goals,
    weightLogs: [],
    workoutSessions: [],
    profile: null,
    isCardioExercise: () => false,
  });

  assert.deepEqual(review.period, { start: '2026-11-22', end: '2026-11-28', completeDays: 7 });
  assert.equal(review.logging.foodDaysWithEntries, 2);
  assert.equal(review.logging.foodEntryCount, 3);
  assert.deepEqual(review.logging.foodAveragesOnLoggedDays, {
    calories: 1800,
    proteinG: 110,
    carbsG: 200,
    fatG: 60,
  });
  assert.equal(review.logging.loggedDayTotals[1].calories, 2000);
});

test('reports limited weight evidence and does not invent cardio minutes', () => {
  const review = buildWeeklyReviewData({
    today: '2026-11-29',
    entries: [],
    goals,
    weightLogs: [
      { date: '2026-11-22', kilograms: 80 },
      { date: '2026-11-24', kilograms: 79.8 },
      { date: '2026-11-28', kilograms: 79 },
    ],
    workoutSessions: [{
      id: 'cardio-session',
      planId: 'plan-1',
      planName: 'Plan',
      startedAt: '2026-11-25T10:00:00.000Z',
      completedAt: '2026-11-25T10:40:00.000Z',
      exercises: [{
        id: 'treadmill',
        name: 'Treadmill',
        libraryId: 'treadmill',
        sets: [{ id: 'set-1', reps: 30, weightKg: 0, restSeconds: 0, completed: true }],
      }],
    }],
    profile: { age: 35, goal: 'lose' },
    isCardioExercise: (id) => id === 'treadmill',
  });

  assert.equal(review.weight.recordedChangeKg, -1);
  assert.equal(review.weight.trendQuality, 'usable');
  assert.equal(review.training.completedSessions, 1);
  assert.equal(review.training.daysWithCatalogCardio, 1);
  assert.equal(review.training.moderateEquivalentMinutes, null);
  assert.equal(review.ageGroup, '18to64');
  assert.equal(hasWeeklyReviewBehaviorData(review), true);
  const prompt = makeWeeklyReviewPrompt(review, 'ar');
  assert.match(prompt, /لا تخترع الدقائق/);
  assert.match(prompt, /لا تكفي لتحديد هل ينبغي زيادة الكارديو/);
});

test('accepts Arabic cardio digits and compares self-reported intensity equivalently', () => {
  const review = buildWeeklyReviewData({
    today: '2026-11-29',
    entries: [],
    goals,
    weightLogs: [],
    workoutSessions: [],
    profile: { age: 35, goal: 'maintain' },
    isCardioExercise: () => false,
  });
  const withCardio = withSelfReportedCardioMinutes(review, 90, 30);

  assert.equal(parseCardioMinutesInput('١٢٥'), 125);
  assert.equal(parseCardioMinutesInput('۱۲'), 12);
  assert.equal(parseCardioMinutesInput('1.5'), 'invalid');
  assert.equal(parseCardioMinutesInput('-5'), 'invalid');
  assert.equal(parseCardioMinutesInput('1001'), 'invalid');
  assert.equal(parseCardioMinutesInput(''), null);
  assert.equal(withCardio.training.moderateEquivalentMinutes, 150);
  assert.match(makeWeeklyReviewPrompt(withCardio, 'en'), /moderateEquivalentMinutes=150/);
});

test('excludes low-confidence nutrition values while reporting their count', () => {
  const review = buildWeeklyReviewData({
    today: '2026-11-29',
    entries: [
      {
        date: '2026-11-28',
        calories: 1800,
        protein: 100,
        carbs: 180,
        fat: 60,
        food: { nutritionConfidence: 'high' },
      },
      {
        date: '2026-11-28',
        calories: 900,
        protein: 20,
        carbs: 100,
        fat: 20,
        food: { nutritionConfidence: 'low' },
      },
      {
        date: '2026-11-28',
        calories: 600,
        protein: 15,
        carbs: 70,
        fat: 15,
        food: { nutritionIsApproximate: true },
      },
    ],
    goals,
    weightLogs: [],
    workoutSessions: [],
    profile: null,
    isCardioExercise: () => false,
  });

  assert.equal(review.logging.foodEntryCount, 3);
  assert.equal(review.logging.foodEntriesIncludedInNutrition, 1);
  assert.deepEqual(review.logging.foodConfidenceCounts, { high: 1, medium: 0, low: 2, unknown: 0 });
  assert.equal(review.logging.foodAveragesOnLoggedDays.calories, 1800);
  assert.equal(hasWeeklyReviewBehaviorData(review), true);
});

test('empty weeks do not become zero-intake or zero-activity advice', () => {
  const review = buildWeeklyReviewData({
    today: '2026-11-29',
    entries: [],
    goals,
    weightLogs: [],
    workoutSessions: [],
    profile: { age: 16, goal: 'lose' },
    isCardioExercise: () => false,
  });

  assert.equal(hasWeeklyReviewBehaviorData(review), false);
  assert.equal(review.ageGroup, 'under18');
  assert.equal(review.logging.foodAveragesOnLoggedDays, null);
  assert.equal(review.weight.trendQuality, 'no-comparison');
  assert.equal(review.training.completedSessions, 0);
  assert.match(makeWeeklyReviewPrompt(review, 'en'), /missing days are unknown/);
  assert.match(makeWeeklyReviewPrompt(review, 'en'), /do not apply adult targets/);
});

test('a week containing only low-confidence foods is not sent as a nutrition review', () => {
  const review = buildWeeklyReviewData({
    today: '2026-11-29',
    entries: [{
      date: '2026-11-28',
      calories: 900,
      protein: 20,
      carbs: 100,
      fat: 20,
      food: { nutritionConfidence: 'low' },
    }],
    goals,
    weightLogs: [],
    workoutSessions: [],
    profile: null,
    isCardioExercise: () => false,
  });

  assert.equal(review.logging.foodDaysWithEntries, 1);
  assert.equal(review.logging.foodDaysWithUsableNutrition, 0);
  assert.equal(hasWeeklyReviewBehaviorData(review), false);
});
