import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resizeTargets, validateTarget, draftsFromPlanExercise, parseSetCount, plansFromProposal, validateSessionField, buildWorkoutSets, weeklyDaysFromMessage, MAX_SETS } from '../lib/workout-set-targets.ts';

const row = (r, w, m) => ({ reps: r, weightKg: w, restMinutes: m });
test('natural-language day requests update schedules from Arabic words and numerals', () => {
  for (const [text, count] of [['معي 3 أيام في الأسبوع', 3], ['ابغى ٤ أيام', 4], ['أنا أقدر ستة أيام', 6], ['عدله إلى ۶ أيام', 6], ['أبي يومين', 2], ['لا أريد 6 أيام، أريد 3 أيام', 3]]) {
    assert.equal(weeklyDaysFromMessage(text), count);
  }
  assert.equal(weeklyDaysFromMessage('غيّر تمارين الصدر'), null);
});
test('actual session copies independent 20x12, 20x10 and 15x8 targets', () => {
  const targets = [{ reps: 12, weightKg: 20, restSeconds: 60 }, { reps: 10, weightKg: 20, restSeconds: 90 }, { reps: 8, weightKg: 15, restSeconds: 120 }];
  let n = 0;
  const rows = buildWorkoutSets({ sets: 3, reps: 10, weightKg: 0, restSeconds: 60, setTargets: targets }, () => String(++n));
  assert.deepEqual(rows.map(({ id, completed, ...target }) => target), targets);
  assert.equal(new Set(rows.map(r => r.id)).size, 3);
  rows[0].weightKg = 25;
  rows[0].completed = true;
  assert.equal(targets[0].weightKg, 20);
  assert.equal(rows[1].weightKg, 20);
  assert.equal(rows[1].completed, false);
});

test('resize preserves existing rows and copies last', () => {
  const rows = [row('12', '20', '2'), row('10', '20', '2'), row('8', '15', '2')];
  assert.deepEqual(resizeTargets(rows, 2, row('10', '0', '2')), rows.slice(0, 2));
  const grown = resizeTargets(rows, 4, row('10', '0', '2'));
  assert.equal(grown.length, 4);
  assert.deepEqual(grown[3], rows[2]);
  assert.deepEqual(grown.slice(0, 3), rows);
});

test('validates Arabic/Persian digits and rejects bad input', () => {
  assert.deepEqual(validateTarget(row('١٢', '۲۰٫۵', '١.٥')).value, { reps: 12, weightKg: 20.5, restSeconds: 90 });
  const bad = validateTarget(row('8.5', '-1', ''));
  assert.equal(bad.value, null);
  assert.ok(bad.errors.reps && bad.errors.weightKg && bad.errors.restMinutes);
});
test('timed cardio targets support a full hour without treating seconds as strength reps', () => {
  assert.equal(validateTarget(row('١٢٠٠', '0', '1'), true).value.reps, 1200);
  assert.equal(validateTarget(row('100', '0', '1'), false).value.reps, 100);
  assert.equal(validateTarget(row('101', '0', '1'), false).value, null);
  assert.equal(validateTarget(row('3601', '0', '1'), true).value, null);
});

test('legacy plans without setTargets expand aggregate', () => {
  const d = draftsFromPlanExercise({ sets: 3, reps: 10, weightKg: 40, restSeconds: 120 });
  assert.equal(d.length, 3);
  assert.deepEqual(d[2], row('10', '40', '2'));
  const t = draftsFromPlanExercise({ sets: 2, reps: 10, weightKg: 40, restSeconds: 60, setTargets: [{ reps: 12, weightKg: 20, restSeconds: 60 }, { reps: 8, weightKg: 15, restSeconds: 60 }] });
  assert.deepEqual(t[1], row('8', '15', '1'));
});

test('set count bounds', () => {
  assert.equal(parseSetCount('٣'), 3);
  assert.equal(parseSetCount('0'), null);
  assert.equal(parseSetCount('2.5'), null);
});

test('session field validation', () => {
  assert.equal(validateSessionField('reps', '١٠').value, 10);
  assert.ok(validateSessionField('reps', '10.5').error);
  assert.equal(validateSessionField('reps', '101').value, null);
  assert.equal(validateSessionField('reps', '١٢٠٠', true).value, 1200);
  assert.ok(validateSessionField('weightKg', 'abc').error);
});

test('legacy or malformed workout plans cannot create unbounded sets', () => {
  let n = 0;
  const huge = { sets: 99_999_999, reps: 10, weightKg: 0, restSeconds: 60 };
  assert.equal(draftsFromPlanExercise(huge).length, MAX_SETS);
  assert.equal(buildWorkoutSets(huge, () => String(++n)).length, MAX_SETS);
  const plans = plansFromProposal(
    { title: 'x', days: [{ dayNumber: 1, title: 'اليوم', exercises: [{ libraryId: 'a', sets: 99_999_999, reps: 999_999, restSeconds: 60, note: '' }] }] },
    () => ({ id: 'a', name: 'تمرين' }),
    () => String(++n), '2025-01-01T00:00:00.000Z',
  );
  assert.equal(plans[0].exercises[0].sets, MAX_SETS);
  assert.equal(plans[0].exercises[0].setTargets.length, MAX_SETS);
  assert.equal(plans[0].exercises[0].reps, 100);
});

test('proposal to plans skips unknown ids and names days', () => {
  let n = 0;
  const plans = plansFromProposal(
    { title: 'x', days: [{ dayNumber: 1, title: 'علوي', exercises: [{ libraryId: 'a', sets: 3, reps: 10, restSeconds: 90, note: '' }, { libraryId: 'zz', sets: 3, reps: 10, restSeconds: 90, note: '' }] }, { dayNumber: 2, title: 'فارغ', exercises: [{ libraryId: 'zz', sets: 2, reps: 5, restSeconds: 60, note: '' }] }] },
    (id) => (id === 'a' ? { id: 'a', name: 'ضغط' } : undefined),
    () => `id${n++}`, '2025-01-01T00:00:00.000Z',
  );
  assert.equal(plans.length, 1);
  assert.equal(plans[0].name, 'اليوم 1 · علوي');
  assert.equal(plans[0].exercises.length, 1);
  assert.equal(plans[0].exercises[0].setTargets.length, 3);
  assert.equal(plans[0].exercises[0].weightKg, 0);
  assert.equal(new Set([plans[0].id, plans[0].exercises[0].id]).size, 2);
});
