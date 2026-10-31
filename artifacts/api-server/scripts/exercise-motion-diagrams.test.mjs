// Run: node --test artifacts/api-server/scripts/exercise-motion-diagrams.test.mjs (from workspace root)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { motionSpec, renderMotionDiagram, capabilityReport, MOTION_FAMILIES, unsupportedReason, PLAYBACK } from './exercise-motion-diagrams.mjs';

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
    assert.ok(PLAYBACK[s.motion], `${e.id} motion ${s.motion}`);
    assert.deepEqual(s.playback, PLAYBACK[s.motion]);
    if (s.motion === 'sequence') { assert.ok(s.stages.length >= 2); assert.equal(s.stages[0].at, 0); assert.equal(s.stages.at(-1).at, 1); }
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
    const s = motionSpec(e);
    if (s.motion === 'cyclic') {
      assert.equal(a, c, `${e.id} cycle must close (phase 1 == phase 0)`);
      assert.notEqual(a, renderMotionDiagram(e, .5), `${e.id} does not move mid-cycle`);
      assert.notEqual(a, renderMotionDiagram(e, .25), `${e.id} quarter-cycle identical`);
    } else if (s.motion === 'sequence') {
      assert.notEqual(a, renderMotionDiagram(e, .5), `${e.id} sequence does not move`);
    } else {
      assert.notEqual(a, c, `${e.id} does not move`);
      assert.notEqual(a, b, `${e.id} static at 0.35`);
    }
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

test('clear machine and stretch variants use their dedicated movement diagrams', () => {
  const by = n => list.find(e => e.englishName === n);
  for (const name of [
    'Step Mill', "Jacob's Ladder", 'Seated Hamstring', 'Overhead Triceps',
    'Ball Leg Curl', 'Cable Iron Cross', 'Standing Low-Pulley Deltoid Raise',
  ]) {
    const exercise = by(name);
    assert.ok(exercise, `${name} exists in the catalogue`);
    const spec = motionSpec(exercise);
    assert.ok(spec, `${name} has an exact exercise-specific renderer`);
    const endPhase = spec.motion === 'cyclic' ? 0.25 : 1;
    assert.notEqual(renderMotionDiagram(exercise, 0), renderMotionDiagram(exercise, endPhase), `${name} shows movement into the position`);
  }
});

test('sequence families show intermediate stages (each stage boundary renders a distinct pose)', () => {
  for (const e of supported) {
    const s = motionSpec(e);
    if (s.motion !== 'sequence') continue;
    const frames = s.stages.map(st => renderMotionDiagram(e, st.at));
    for (let i = 1; i < frames.length; i++) assert.notEqual(frames[i], frames[i - 1], `${e.id} stage ${s.stages[i].name} repeats previous pose`);
    assert.ok(new Set(frames).size >= Math.min(3, frames.length), `${e.id} too few distinct stage poses`);
  }
});

test('weak-spot fixes: side plank frontal, one-leg seated calf, calf raise on dumbbell, deficit platform raises feet', () => {
  const by = n => list.find(e => e.englishName === n);
  assert.equal(motionSpec(by('Side Plank')).view, 'front');
  assert.notEqual(renderMotionDiagram(by('Side Plank'), 1), renderMotionDiagram(by('Plank'), 1));
  assert.notEqual(renderMotionDiagram(by('Seated Dumbbell Calf Raise'), 1), renderMotionDiagram(by('Dumbbell Seated One-Leg Calf Raise'), 1));
  assert.notEqual(renderMotionDiagram(by('Standing Calf Raise'), .5), renderMotionDiagram(by('Calf Raise On A Dumbbell'), .5));
  assert.match(renderMotionDiagram(by('Romanian Deadlift from Deficit'), 0), /translate\(0,-30\)/);
});

test('strongman implements stay unsupported with a detailed reason', () => {
  for (const n of ['Atlas Stones', 'Log Lift', 'Tire Flip', 'Yoke Walk']) {
    const e = list.find(x => x.englishName === n);
    if (!e) continue;
    assert.equal(motionSpec(e), null);
    assert.match(unsupportedReason(e), /strongman implement/);
  }
});
