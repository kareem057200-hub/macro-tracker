import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearRestClock,
  loadRestClock,
  loadRestClockDetails,
  parseRestClockEnd,
  saveRestClock,
  workoutRestClockKey,
  workoutRestClockDetailsKey,
} from '../lib/workout-rest-clock.ts';

function storageWith(seed = {}) {
  const values = new Map(Object.entries(seed));
  return {
    values,
    async getItem(key) {
      return values.get(key) ?? null;
    },
    async setItem(key, value) {
      values.set(key, value);
    },
    async removeItem(key) {
      values.delete(key);
    },
  };
}

test('stores rest clock per workout and restores the same remaining end time', async () => {
  const now = 1_800_000_000_000;
  const storage = storageWith();
  const endsAt = now + 90_000;
  await saveRestClock(storage, 'session/1', endsAt, now, {
    startedAt: now,
    exerciseName: 'Bench press',
    nextSetNumber: 3,
  });

  assert.equal(storage.values.get(workoutRestClockKey('session/1')), String(endsAt));
  assert.equal(await loadRestClock(storage, 'session/1', now), endsAt);
  assert.deepEqual(await loadRestClockDetails(storage, 'session/1', endsAt), {
    startedAt: now,
    exerciseName: 'Bench press',
    nextSetNumber: 3,
  });
  assert.equal(await loadRestClock(storage, 'session/2', now), null);
});

test('removes expired, malformed, and implausibly long rest clocks', async () => {
  const now = 1_800_000_000_000;
  const storage = storageWith({
    [workoutRestClockKey('expired')]: String(now - 1000),
    [workoutRestClockKey('malformed')]: 'tomorrow',
    [workoutRestClockKey('too-long')]: String(now + 31 * 60 * 1000),
  });

  assert.equal(parseRestClockEnd(String(now + 10_000), now), now + 10_000);
  assert.equal(parseRestClockEnd(String(now - 10_000), now), null);
  assert.equal(await loadRestClock(storage, 'expired', now), null);
  assert.equal(await loadRestClock(storage, 'malformed', now), null);
  assert.equal(await loadRestClock(storage, 'too-long', now), null);
  assert.equal(storage.values.size, 0);
});

test('clears a rest clock when the timer is stopped', async () => {
  const storage = storageWith();
  await saveRestClock(storage, 'session-3', Date.now() + 60_000);
  await clearRestClock(storage, 'session-3');
  assert.equal(await loadRestClock(storage, 'session-3'), null);
  assert.equal(storage.values.has(workoutRestClockDetailsKey('session-3')), false);
});
