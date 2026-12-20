import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFastingClock, formatClockDuration, fastingProgress } from '../lib/fasting-clock.ts';

test('validates persisted fast timers and calculates remaining time accurately', () => {
  const clock = parseFastingClock(JSON.stringify({
    startedAt: 1000,
    endsAt: 16 * 60 * 60 * 1000 + 1000,
    fastingHours: 16,
    eatingHours: 8,
  }));
  assert.ok(clock);
  assert.equal(fastingProgress(clock, clock.startedAt + 4 * 60 * 60 * 1000), 0.25);
  assert.equal(formatClockDuration(clock.endsAt - (clock.startedAt + 4 * 60 * 60 * 1000)), '12:00:00');
});

test('rejects corrupt timer snapshots without restoring invalid state', () => {
  assert.equal(parseFastingClock('{'), null);
  assert.equal(parseFastingClock(JSON.stringify({
    startedAt: 2000, endsAt: 1000, fastingHours: 16, eatingHours: 8,
  })), null);
});
