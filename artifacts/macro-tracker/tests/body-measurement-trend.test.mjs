import test from 'node:test';
import assert from 'node:assert/strict';
import { findStableWeightMeasurementProgress } from '../lib/body-measurement-trend.ts';

test('shows a gentle measurement progress signal when several weights stay stable', () => {
  const trend = findStableWeightMeasurementProgress(
    [
      { id: 'w1', date: '2026-12-01', kilograms: 80 },
      { id: 'w2', date: '2026-12-05', kilograms: 80.2 },
      { id: 'w3', date: '2026-12-10', kilograms: 79.9 },
    ],
    [
      { id: 'm1', date: '2026-12-01', measurements: { waist: 90, chest: 100 } },
      { id: 'm2', date: '2026-12-10', measurements: { waist: 89.2, chest: 100.5 } },
    ],
    '2026-12-10',
  );
  assert.deepEqual(trend, {
    measurements: [{ key: 'waist', labelAr: 'الخصر', centimeters: 0.8 }],
    weighIns: 3,
  });
});

test('does not infer stable weight or a measurement improvement from thin or noisy data', () => {
  const bodyLogs = [
    { id: 'm1', date: '2026-12-01', measurements: { waist: 90 } },
    { id: 'm2', date: '2026-12-10', measurements: { waist: 89 } },
  ];
  assert.equal(findStableWeightMeasurementProgress([
    { id: 'w1', date: '2026-12-01', kilograms: 80 },
    { id: 'w2', date: '2026-12-05', kilograms: 80.1 },
  ], bodyLogs, '2026-12-10'), null);
  assert.equal(findStableWeightMeasurementProgress([
    { id: 'w1', date: '2026-12-01', kilograms: 80 },
    { id: 'w2', date: '2026-12-05', kilograms: 80.3 },
    { id: 'w3', date: '2026-12-10', kilograms: 80.7 },
  ], bodyLogs, '2026-12-10'), null);
});
