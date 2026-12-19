import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orphanedProgressPhotoUris } from '../lib/progress-photo-retention.ts';

test('retains photos referenced by any local owner and selects only unreferenced app photos', () => {
  const folder = 'file:///app/body-progress/';
  const saved = [
    JSON.stringify([{ uri: `${folder}1700-abc123.jpg` }]),
    JSON.stringify([{ uri: `${folder}1701-def456.jpg` }]),
  ];
  assert.deepEqual(
    orphanedProgressPhotoUris(folder, ['1700-abc123.jpg', '1701-def456.jpg', '1702-ghi789.jpg', 'notes.txt'], saved),
    [`${folder}1702-ghi789.jpg`],
  );
});

test('does not delete any image when a photo record is malformed or unreadable', () => {
  const folder = 'file:///app/body-progress/';
  assert.deepEqual(orphanedProgressPhotoUris(folder, ['1702-ghi789.jpg'], ['{broken']), []);
  assert.deepEqual(orphanedProgressPhotoUris(folder, ['1702-ghi789.jpg'], ['{}']), []);
});
