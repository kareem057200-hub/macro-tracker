import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWeeklyWeightSuggestion } from '../lib/weekly-weight-suggestion.ts';

const goals = { calories: 2000, protein: 120, carbs: 225, fat: 60 };
const entries = (start, value = 2000, count = 5) => Array.from({ length: count }, (_, index) => {
  const date = new Date(`${start}T12:00:00`);
  date.setDate(date.getDate() + index);
  return { date: date.toISOString().slice(0, 10), calories: value };
});
const weights = (start, value) => [0, 2, 4, 6].map((offset) => {
  const date = new Date(`${start}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return { date: date.toISOString().slice(0, 10), kilograms: value };
});

test('suggests a small user-approved adjustment only after two complete logged weeks', () => {
  const suggestion = buildWeeklyWeightSuggestion({
    today: '2026-12-20',
    profile: { age: 35, goal: 'lose' },
    goals,
    entries: [...entries('2026-12-06'), ...entries('2026-12-13')],
    weightLogs: [...weights('2026-12-06', 80), ...weights('2026-12-13', 80)],
  });
  assert.ok(suggestion);
  assert.equal(suggestion.suggestedCalories, 1900);
  assert.equal(suggestion.suggestedGoals.protein, goals.protein);
  assert.equal(suggestion.reason, 'slow');
});

test('suppresses suggestions with sparse logs, changed intake, or a teen profile', () => {
  const common = {
    today: '2026-12-20',
    profile: { age: 35, goal: 'lose' },
    goals,
    weightLogs: [...weights('2026-12-06', 80), ...weights('2026-12-13', 80)],
  };
  assert.equal(buildWeeklyWeightSuggestion({
    ...common,
    entries: [...entries('2026-12-06', 2000, 4), ...entries('2026-12-13')],
  }), null);
  assert.equal(buildWeeklyWeightSuggestion({
    ...common,
    entries: [...entries('2026-12-06', 2000), ...entries('2026-12-13', 1800)],
  }), null);
  assert.equal(buildWeeklyWeightSuggestion({
    ...common,
    profile: { age: 16, goal: 'lose' },
    entries: [...entries('2026-12-06'), ...entries('2026-12-13')],
  }), null);
});
