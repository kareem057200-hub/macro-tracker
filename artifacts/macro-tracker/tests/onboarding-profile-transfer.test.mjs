import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMacroCalories,
  calculateNutritionEstimate,
} from '../lib/nutrition-calculations.ts';
import {
  matchesOnboardingProfileEmail,
  mergeOnboardingProfile,
  parseOnboardingProfileDraft,
} from '../lib/onboarding-profile-transfer.ts';

const profile = {
  age: 29,
  heightCm: 176,
  currentWeightKg: 84,
  targetWeightKg: 77,
  sexForFormula: 'male',
  activityLevel: 'moderate',
  goal: 'lose',
};

const goals = { calories: 1650, protein: 100, carbs: 200, fat: 50 };
const startingWeight = { id: 'weight-start', date: '2026-11-10', kilograms: 84 };
const draft = {
  emailAddress: 'person@example.com',
  personalProfile: profile,
  goals,
  startingWeight,
};

test('macro targets calculate calories consistently', () => {
  assert.equal(calculateMacroCalories({ protein: 100, carbs: 200, fat: 50 }), 1650);

  const estimate = calculateNutritionEstimate(profile);
  assert.ok(estimate);
  assert.equal(estimate.goals.calories, calculateMacroCalories(estimate.goals));
});

test('signup draft adds only profile, goals, and its initial weight', () => {
  const account = {
    personalProfile: null,
    goals: { calories: 2000, protein: 120, carbs: 220, fat: 60 },
    entries: [{ id: 'existing-meal' }],
    weightLogs: [],
    customFoods: [{ id: 'existing-food' }],
    _deleted: { weightLogs: [] },
  };
  const merged = mergeOnboardingProfile(account, draft);

  assert.deepEqual(merged.personalProfile, profile);
  assert.deepEqual(merged.goals, goals);
  assert.deepEqual(merged.weightLogs, [startingWeight]);
  assert.deepEqual(merged.entries, account.entries);
  assert.deepEqual(merged.customFoods, account.customFoods);
});

test('signup draft never overwrites an existing account profile or deleted weight', () => {
  const existingProfile = { ...profile, currentWeightKg: 80 };
  const accountWithProfile = {
    personalProfile: existingProfile,
    goals: { calories: 1900, protein: 120, carbs: 180, fat: 60 },
    weightLogs: [],
  };
  assert.equal(mergeOnboardingProfile(accountWithProfile, draft), accountWithProfile);

  const accountWithDeletion = {
    personalProfile: null,
    goals: { calories: 2000, protein: 120, carbs: 220, fat: 60 },
    weightLogs: [],
    _deleted: { weightLogs: [startingWeight.date] },
  };
  assert.deepEqual(mergeOnboardingProfile(accountWithDeletion, draft).weightLogs, []);
});

test('signup drafts must be valid JSON with a profile and same-user email binding', () => {
  assert.deepEqual(parseOnboardingProfileDraft(JSON.stringify(draft)), draft);
  assert.equal(matchesOnboardingProfileEmail(draft, ' PERSON@example.com '), true);
  assert.equal(matchesOnboardingProfileEmail(draft, 'someone-else@example.com'), false);
  assert.equal(parseOnboardingProfileDraft('not json'), null);
  assert.equal(parseOnboardingProfileDraft(JSON.stringify({ ...draft, emailAddress: '' })), null);
});
