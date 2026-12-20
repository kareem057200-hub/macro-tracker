import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProgressReportData } from '../lib/progress-report-data.ts';
import { buildProgressReportHtml } from '../lib/progress-report-html.ts';

test('Arabic report embeds the bundled Arabic font and escapes workout names', () => {
  const report = buildProgressReportData({
    start: '2026-12-20',
    end: '2026-12-20',
    entries: [],
    workoutSessions: [
      {
        id: 'previous',
        planId: 'plan',
        planName: 'Plan',
        startedAt: '2026-12-18T09:00:00Z',
        completedAt: '2026-12-18T10:00:00Z',
        exercises: [{
          id: 'previous-exercise',
          name: '<img src=x onerror=alert(1)>',
          libraryId: 'unsafe-name',
          sets: [{ id: 'previous-set', reps: 10, weightKg: 8, restSeconds: 60, completed: true }],
        }],
      },
      {
        id: 'session',
        planId: 'plan',
        planName: 'Plan',
        startedAt: '2026-12-20T09:00:00Z',
        completedAt: '2026-12-20T10:00:00Z',
        exercises: [{
          id: 'exercise',
          name: '<img src=x onerror=alert(1)>',
          libraryId: 'unsafe-name',
          sets: [{ id: 'set', reps: 10, weightKg: 10, restSeconds: 60, completed: true }],
        }],
      },
    ],
    weightLogs: [],
    bodyLogs: [],
  });
  assert.ok(report);
  const html = buildProgressReportHtml(report, 'ar', 'Zm9udA==');
  assert.match(html, /dir="rtl"/);
  assert.match(html, /data:font\/ttf;base64,Zm9udA==/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /لا يوجد سجل/);
});

test('English report remains left-to-right and contains no personal account identifiers', () => {
  const report = buildProgressReportData({
    start: '2026-12-20',
    end: '2026-12-20',
    entries: [],
    workoutSessions: [],
    weightLogs: [],
    bodyLogs: [],
  });
  assert.ok(report);
  const html = buildProgressReportHtml(report, 'en');
  assert.match(html, /dir="ltr"/);
  assert.match(html, /Averages use logged days only/);
  assert.doesNotMatch(html, /mailto:/);
});

test('measurement table compares the first and last values in the selected period', () => {
  const report = buildProgressReportData({
    start: '2026-12-01',
    end: '2026-12-20',
    entries: [],
    workoutSessions: [],
    weightLogs: [],
    bodyLogs: [
      { id: 'first', date: '2026-12-02', measurements: { waist: 90, hips: 102 } },
      { id: 'last', date: '2026-12-18', measurements: { waist: 88.5 } },
    ],
  });
  assert.ok(report);
  const html = buildProgressReportHtml(report, 'en');
  assert.match(html, /Waist/);
  assert.match(html, /90 cm/);
  assert.match(html, /88\.5 cm/);
  assert.match(html, /-1\.5 cm/);
  assert.match(html, /Hips/);
  assert.match(html, /—/);
});

test('report labels estimated workout calories separately and never adds them to food targets', () => {
  const report = buildProgressReportData({
    start: '2026-12-20',
    end: '2026-12-20',
    entries: [],
    workoutSessions: [],
    weightLogs: [],
    bodyLogs: [],
  });
  assert.ok(report);
  const html = buildProgressReportHtml({ ...report, estimatedWorkoutCalories: 245 }, 'en');
  assert.match(html, /Estimated workout energy/);
  assert.match(html, /~245/);
  assert.match(html, /Workout energy is not added to the food target/);
});
