import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EXERCISE_LIBRARY, MUSCLE_GROUPS, EQUIPMENT, filterExercises,
  getLibraryExercise, exerciseMatchesLibrary,
} from '../lib/exercise-library.ts';
import { mediaRange } from '../../api-server/src/lib/media-range.ts';
import { EXERCISE_MEDIA } from '../lib/exercise-media.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspaceRoot = process.env.MACROS_WORKSPACE_ROOT
  ?? fileURLToPath(new URL('../../../', import.meta.url));

test('every exercise has a stable unique ID, complete guide and editable defaults', () => {
  assert.equal(new Set(EXERCISE_LIBRARY.map(e => e.id)).size, EXERCISE_LIBRARY.length);
  assert.equal(EXERCISE_LIBRARY.length, 1000);
  for (const e of EXERCISE_LIBRARY) {
    assert.match(e.id, /^[a-z0-9-]+$/);
    assert.ok(e.name && e.englishName && e.target && e.setup && e.seat);
    assert.ok(MUSCLE_GROUPS.some(m => m.id === e.muscle));
    assert.ok(EQUIPMENT.some(item => item.id === e.equipment));
    assert.ok(e.steps.length >= 3 && e.mistakes.length >= 2);
    assert.ok(Number.isInteger(e.defaults.sets) && e.defaults.sets > 0);
    assert.ok(e.defaults.reps > 0 && e.defaults.restSeconds >= 0);
    assert.match(e.sourceUrl, /^https:\/\//);
  }
});

test('all requested muscle groups and chest emphases are discoverable', () => {
  for (const group of MUSCLE_GROUPS) assert.ok(filterExercises({ muscle: group.id }).length > 0);
  for (const target of ['صدر مستوي', 'صدر علوي', 'صدر سفلي']) {
    const result = filterExercises({ muscle: 'chest', target });
    assert.ok(result.length > 0);
    assert.ok(result.every(e => e.target === target));
  }
});
test('cardio devices, Smith, new equipment and timed prescriptions are discoverable', () => {
  assert.ok(filterExercises({ equipment: 'smith' }).length >= 20);
  const cardio = filterExercises({ muscle: 'cardio' });
  assert.ok(cardio.length >= 15);
  for (const query of ['Treadmill', 'Elliptical', 'Recumbent', 'SkiErg', 'Arm Ergometer']) {
    assert.ok(cardio.some(e => e.englishName.includes(query)), query);
  }
  for (const e of cardio) {
    assert.ok(e.durationSeconds > 0);
    assert.equal(e.defaults.reps, e.durationSeconds);
  }
  const projection = JSON.parse(readFileSync(join(workspaceRoot, 'artifacts/api-server/src/lib/workout-planner-catalog.json'), 'utf8'));
  assert.deepEqual(projection.exercises.map(e => e.id), EXERCISE_LIBRARY.map(e => e.id));
});

test('Arabic spelling variations, English, aliases and combined filters work', () => {
  assert.ok(filterExercises({ query: 'ضغط صدر بالجهاز' }).some(e => e.id === 'machine-chest-press'));
  assert.ok(filterExercises({ query: 'اَرْجُل' }).length > 0);
  assert.equal(filterExercises({ query: 'لات بول داون' })[0].id, 'lat-pulldown');
  assert.equal(filterExercises({ query: 'Incline Dumbbell', equipment: 'dumbbell', muscle: 'chest' })[0].id, 'incline-dumbbell-press');
  assert.ok(filterExercises({ muscle: 'biceps', equipment: 'barbell' }).some(e => e.id === 'barbell-curl'));
  assert.deepEqual(filterExercises({ query: 'zzzzzz' }), []);
});

test('renaming to another or partial exercise clears its link; old custom exercises remain valid', () => {
  assert.equal(exerciseMatchesLibrary('ضغط صدر بالجهاز', 'machine-chest-press'), true);
  assert.equal(exerciseMatchesLibrary('Machine Chest Press', 'machine-chest-press'), true);
  assert.equal(exerciseMatchesLibrary('باي', 'machine-chest-press'), false);
  assert.equal(exerciseMatchesLibrary('صدر', 'machine-chest-press'), false);
  assert.equal(exerciseMatchesLibrary('', 'machine-chest-press'), false);
  assert.equal(exerciseMatchesLibrary('تمرين خاص', undefined), false);
  assert.equal(getLibraryExercise('deleted-or-unknown'), undefined);
  assert.equal(getLibraryExercise(null), undefined);
});

test('seat guidance describes body alignment and never promises a universal seat number', () => {
  assert.match(getLibraryExercise('machine-chest-press').seat, /منتصف الصدر/);
  assert.match(getLibraryExercise('leg-extension').seat, /محور.*الركبة/);
  assert.match(getLibraryExercise('seated-leg-curl').seat, /محور.*الركبة/);
  assert.equal(getLibraryExercise('plank').defaults.reps, 20);
});

test('media byte ranges support native seek, suffix, open end and invalid input', () => {
  assert.equal(mediaRange(undefined, 1000), null);
  assert.deepEqual(mediaRange('bytes=0-99', 1000), { start: 0, end: 99 });
  assert.deepEqual(mediaRange('bytes=100-', 1000), { start: 100, end: 999 });
  assert.deepEqual(mediaRange('bytes=-100', 1000), { start: 900, end: 999 });
  assert.deepEqual(mediaRange('bytes=-2000', 1000), { start: 0, end: 999 });
  assert.deepEqual(mediaRange('bytes=900-2000', 1000), { start: 900, end: 999 });
  for (const header of ['bytes=1000-', 'bytes=5-1', 'bytes=-0', 'bytes=-', 'bytes=0-1,5-6', 'bytes=99999999999999999999-', 'abc']) {
    assert.equal(mediaRange(header, 1000), 'invalid', header);
  }
});

test('uploaded media entries match the server allowlist and actual library IDs', () => {
  const manifest = JSON.parse(readFileSync(join(workspaceRoot, 'artifacts/api-server/src/lib/exercise-media-manifest.json'), 'utf8'));
  assert.equal(Object.keys(EXERCISE_MEDIA).length, EXERCISE_LIBRARY.length);
  assert.equal(Object.values(EXERCISE_MEDIA).filter(item => item.video).length, 1000);
  for (const [id, media] of Object.entries(EXERCISE_MEDIA)) {
    assert.ok(getLibraryExercise(id));
    assert.ok(media.audio);
    if (media.video) {
      assert.ok(media.webVideo, `${id}: browser codec variant missing`);
      assert.ok(media.poster, `${id}: poster missing`);
    }
    assert.ok(['steps', 'motion'].includes(media.kind));
    for (const path of [media.audio, media.video, media.webVideo, media.poster]) {
      const prefix = `/api/exercise-media/${id}/`;
      assert.ok(path.startsWith(prefix));
      const filename = path.slice(prefix.length);
      assert.match(filename, /^[a-f0-9]{16}\.(mp3|mp4|webm|jpg)$/);
      assert.ok(manifest[id].includes(filename));
    }
  }
});
