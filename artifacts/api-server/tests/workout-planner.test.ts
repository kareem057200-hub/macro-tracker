import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectWorkoutCatalog, validateWorkoutProposal } from '../src/lib/workout-planner';
const catalog = [
  { id: 'a', name: 'ضغط', equipment: 'dumbbell', muscle: 'chest' },
  { id: 'b', name: 'سحب', equipment: 'dumbbell', muscle: 'back' },
  { id: 'c', name: 'جهاز', equipment: 'machine', muscle: 'legs' },
  { id: 'bike', name: 'دراجة', equipment: 'cardio', muscle: 'cardio', durationSeconds: 300 },
];
const preferences = (n = 3) => ({ daysPerWeek: n, equipment: ['dumbbell'] });
test('beginner recommendations exclude intermediate, advanced and technical power moves', () => {
  const items = ['beginner', 'intermediate', 'advanced'].map((level, i) => ({
    id: String(i), name: 'تمرين', equipment: 'dumbbell', muscle: 'legs', level, category: 'strength',
  }));
  items.push({ ...items[0], id: 'power', category: 'power' });
  assert.deepEqual(selectWorkoutCatalog(items, { equipment: ['dumbbell'], level: 'beginner' }).map(e => e.id), ['0']);
  assert.deepEqual(selectWorkoutCatalog(items, { equipment: ['dumbbell'], level: 'intermediate' }).map(e => e.id), ['0', '1']);
});
function proposal(n = 3): any {
  return { title: 'جدول أسبوعي', summary: 'مع أيام راحة', safetyNote: 'توقف عند الألم', days: Array.from({ length: n }, (_, i) => ({
    dayNumber: i + 1, title: `اليوم ${i + 1}`, focus: 'كامل الجسم',
    exercises: ['a', 'b'].map(id => ({ libraryId: id, sets: 3, reps: 10, restSeconds: 90, note: '' })),
  })) };
}
for (const days of [3, 4, 6]) test(`valid ${days}-day proposals have exactly the requested number`, () => {
  assert.equal(validateWorkoutProposal(proposal(days), preferences(days), catalog).days.length, days);
});
test('rejects hallucinated exercises and unavailable equipment', () => {
  for (const id of ['invented', 'c']) {
    const p = proposal(); p.days[0].exercises[0].libraryId = id;
    assert.throws(() => validateWorkoutProposal(p, preferences(), catalog));
  }
});
test('rejects wrong day counts, duplicate days and duplicate exercises', () => {
  assert.throws(() => validateWorkoutProposal(proposal(4), preferences(), catalog));
  const p = proposal(); p.days[1].dayNumber = 1;
  assert.throws(() => validateWorkoutProposal(p, preferences(), catalog));
  p.days[1].dayNumber = 2; p.days[0].exercises[1].libraryId = 'a';
  assert.throws(() => validateWorkoutProposal(p, preferences(), catalog));
});
test('rejects unsafe volume, fractional sets and malformed fields', () => {
  for (const value of [0, 6, 1.2, Infinity]) {
    const p = proposal(); p.days[0].exercises[0].sets = value;
    assert.throws(() => validateWorkoutProposal(p, preferences(), catalog));
  }
});
test('cardio durations are seconds, not hundreds of strength reps', () => {
  const p = proposal(); p.days[0].exercises[0] = { libraryId: 'bike', sets: 1, reps: 600, restSeconds: 30, note: '' };
  assert.equal(validateWorkoutProposal(p, { daysPerWeek: 3, equipment: ['dumbbell', 'cardio'] }, catalog).days[0].exercises[0].reps, 600);
  p.days[0].exercises[0].libraryId = 'a';
  assert.throws(() => validateWorkoutProposal(p, preferences(), catalog));
});
test('strips model-provided save commands, identifiers and weights', () => {
  const p = proposal(); p.ownerId = 'untrusted'; p.days[0].exercises[0].weightKg = 999;
  const safe = validateWorkoutProposal(p, preferences(), catalog);
  assert.equal((safe as any).ownerId, undefined);
  assert.equal((safe.days[0].exercises[0] as any).weightKg, undefined);
});
