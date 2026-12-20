import test from 'node:test';
import assert from 'node:assert/strict';
import {
  finishAppReviewPrompt,
  postponeAppReviewPrompt,
  shouldShowAppReviewPrompt,
} from '../lib/app-review-policy.ts';

const DAY = 24 * 60 * 60 * 1000;
const initial = { firstSeenAt: 1000, status: 'pending', remindAt: null, snoozedOnce: false };

test('review prompt waits two days and three distinct logged meals', () => {
  assert.equal(shouldShowAppReviewPrompt(initial, 3, initial.firstSeenAt + 2 * DAY - 1), false);
  assert.equal(shouldShowAppReviewPrompt(initial, 2, initial.firstSeenAt + 2 * DAY), false);
  assert.equal(shouldShowAppReviewPrompt(initial, 3, initial.firstSeenAt + 2 * DAY), true);
});

test('review prompt snoozes once for seven days then cannot repeat', () => {
  const snoozed = postponeAppReviewPrompt(initial, 10_000);
  assert.equal(snoozed.remindAt, 10_000 + 7 * DAY);
  assert.equal(shouldShowAppReviewPrompt(snoozed, 3, snoozed.remindAt - 1), false);
  assert.equal(shouldShowAppReviewPrompt(snoozed, 3, snoozed.remindAt), true);
  assert.equal(postponeAppReviewPrompt(snoozed, snoozed.remindAt).status, 'completed');
});

test('accepting or dismissing the prompt prevents another request', () => {
  assert.equal(finishAppReviewPrompt(initial).status, 'completed');
  assert.equal(shouldShowAppReviewPrompt(finishAppReviewPrompt(initial), 10, 100 * DAY), false);
});
