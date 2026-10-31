// Run: node --test artifacts/api-server/scripts/exercise-motion-diagrams.test.mjs (from workspace root)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { motionSpec, renderMotionDiagram, capabilityReport, MOTION_FAMILIES, STATIC_HOLD_FAMILIES, unsupportedReason } from './exercise-motion-diagrams.mjs';

const list = JSON.parse(readFileSync(new URL('../../../generated-artifacts/exercise-media/all-guides.json', import.meta.url), 'utf8'));
const supported = list.filter(e => motionSpec(e));
const nums = svg => [...svg.matchAll(/-?\d+(?:\.\d+)?(?:e-?\d+)?|NaN|Infinity/g)].map(m => m[0]);

test('catalog loaded and coverage is honest (not all 1000)', () => {
  assert.equal(list.length, 1000);
  const r = capabilityReport(list);
  assert.equal(r.supported + r.unsupportedCount, 1000);
  assert.ok(r.supported > 500, `supported ${r.supported}`);
  assert.ok(r.unsupportedCount > 0);
});

test('every classified entry has a known, non-generic family with rationale', () => {
  for (const e of supported) {
    const s = motionSpec(e);
    assert.ok(MOTION_FAMILIES.includes(s.family), `${e.id} -> ${s.family}`);
    assert.ok(!/generic|fallback|default/i.test(s.family));
    assert.ok(s.rationale.includes(e.englishName));
    assert.ok(s.flags.includes('schematic-not-trainer-certified'));
    assert.ok(['side', 'front', 'top'].includes(s.view));
    assert.equal(s.motion === 'static-hold', STATIC_HOLD_FAMILIES.includes(s.family));
  }
});

test('unsupported exercises return null with a reason', () => {
  for (const e of list.filter(x => !motionSpec(x))) {
    assert.equal(renderMotionDiagram(e, 0.5), null);
    assert.ok(unsupportedReason(e));
  }
});

test('geometry is finite and phase 0 differs from phase 1 (dynamic + hold entry)', () => {
  for (const e of supported) {
    const a = renderMotionDiagram(e, 0), b = renderMotionDiagram(e, 0.35), c = renderMotionDiagram(e, 1);
    for (const svg of [a, b, c]) {
      assert.ok(!/NaN|Infinity|undefined/.test(svg), `${e.id} has invalid geometry`);
      for (const n of nums(svg)) assert.ok(Number.isFinite(Number(n)), `${e.id} non-finite ${n}`);
    }
    assert.notEqual(a, c, `${e.id} does not move`);
    assert.notEqual(a, b, `${e.id} static at 0.35`);
  }
});

test('render is deterministic and contains no text/title', () => {
  const e = supported[0];
  assert.equal(renderMotionDiagram(e, 0.4), renderMotionDiagram(e, 0.4));
  for (const x of supported) assert.ok(!/<text/.test(renderMotionDiagram(x, 0.5)));
});

test('variants change geometry (incline vs flat press, seated vs lying curl, smith vs barbell squat)', () => {
  const by = n => list.find(e => e.englishName === n);
  const pairs = [['Barbell Bench Press', 'Incline Barbell Bench Press'], ['Dumbbell Biceps Curl', 'Machine Preacher Curl'], ['Smith Machine Squat', 'Barbell Back Squat'], ['Lying Leg Curl', 'Seated Leg Curl'], ['Push Up', 'Knee Push Up']];
  for (const [x, y] of pairs) assert.notEqual(renderMotionDiagram(by(x), 0.5), renderMotionDiagram(by(y), 0.5), `${x} vs ${y}`);
});
