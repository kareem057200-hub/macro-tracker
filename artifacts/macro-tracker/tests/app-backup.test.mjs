import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAppBackupFile } from '../lib/app-backup.ts';

const snapshot = { entries: [], goals: { calories: 1800 } };

test('parses the supported backup format and removes unsafe non-HTTPS images', () => {
  const backup = parseAppBackupFile(JSON.stringify({
    format: 'macro-tracker-backup',
    version: 1,
    exportedAt: '2026-12-20T10:00:00.000Z',
    snapshot,
    favorites: [{
      id: 'food-1',
      name: 'Food',
      brand: 'Test',
      calories: 100,
      protein: 5,
      carbs: 10,
      fat: 3,
      image: 'javascript:alert(1)',
      source: 'manual',
    }],
  }));
  assert.deepEqual(backup.snapshot, snapshot);
  assert.equal(backup.favorites[0].image, undefined);
});

test('rejects invalid envelopes, malformed JSON, and oversized files', () => {
  assert.throws(() => parseAppBackupFile('{'));
  assert.throws(() => parseAppBackupFile(JSON.stringify({ format: 'other', version: 1, snapshot, favorites: [] })));
  assert.throws(() => parseAppBackupFile('x'.repeat(10 * 1024 * 1024 + 1)));
});
