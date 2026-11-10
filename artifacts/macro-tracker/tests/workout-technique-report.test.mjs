import test from 'node:test';
import assert from 'node:assert/strict';
import { appendTechniqueObservation } from '../lib/workout-technique-report.ts';

const note = (overrides = {}) => ({
  status: 'adjust',
  feedback: 'حافظ على استقامة الظهر',
  cue: 'شد الجذع',
  confidence: 'medium',
  safetyNote: 'خفف الحمل إذا ظهر ألم',
  ...overrides,
});

test('repeated camera notes are grouped and do not replace their first set context', () => {
  const first = appendTechniqueObservation([], note(), { setNumber: 1, reps: 10, weightKg: 20 });
  const repeated = appendTechniqueObservation(first, note({ feedback: ' حافظ على استقامة الظهر ' }), {
    setNumber: 2,
    reps: 8,
    weightKg: 22,
  });

  assert.equal(repeated.length, 1);
  assert.equal(repeated[0].repeatCount, 2);
  assert.equal(repeated[0].setNumber, 1);
});

test('distinct feedback is retained in the report', () => {
  let observations = [];
  for (let i = 0; i < 12; i += 1) {
    observations = appendTechniqueObservation(observations, note({
      feedback: `ملاحظة ${i}`,
      cue: `توجيه ${i}`,
    }), { setNumber: 1, reps: 10, weightKg: 20 });
  }

  assert.equal(observations.length, 12);
  assert.equal(observations[0].feedback, 'ملاحظة 0');
});
