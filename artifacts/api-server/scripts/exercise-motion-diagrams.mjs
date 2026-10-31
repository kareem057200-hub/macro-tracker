// Exercise-specific articulated motion diagrams (pure Node ESM, no deps).
// Schematic only: NOT trainer-certified, NOT human-reviewed imagery.
//
// Contract
//   motionSpec(ex)                 -> spec | null  (null = unsupported / ambiguous, never a generic fallback)
//   renderMotionDiagram(ex, phase) -> SVG fragment for a 1920x1080 canvas, drawn inside x100..1250, y250..950
//   phase is REP POSITION: 0 = start posture, 1 = end of the working movement (or the settled hold for
//   isometric holds / mid-stride for cyclic cardio). Caller should ease 0→1→0 to show a full rep forward/back.
//   Fragment contains no exercise title text, so identical movement+equipment+posture gives identical SVG
//   (safe to cache by hash); any variant that changes posture/equipment/side changes the geometry.
//
// Geometry: limbs solved with planar two-link IK so segment lengths stay constant.

import { createExtraFamilies } from './exercise-motion-extra.mjs';
import { createRegistry } from './motion-registry.mjs';

const C = { ink: '#243D45', far: '#7F9792', teal: '#16847A', coral: '#EA875A', grey: '#A0B1AE', light: '#D1DCD6', bg: '#F6F1E8', band: '#C9644A' };
const L = { th: 150, sh: 150, to: 215, ua: 120, fa: 115, neck: 65, head: 34 };
const ARM = L.ua + L.fa, LEG = L.th + L.sh, G = 915;
export const CANVAS_AREA = { x0: 100, y0: 250, x1: 1250, y1: 950 };
// design space x100..1350, y170..950 mapped into CANVAS_AREA
const S = 0.89, TRANSFORM = `translate(100,250) scale(${S}) translate(-100,-170)`;

// ---------- math ----------
const r1 = v => Math.round(v * 10) / 10;
const clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const lerp = (a, b, p) => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
const mix = (a, b, p) => a + (b - a) * p;
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const unit = v => { const d = Math.hypot(v[0], v[1]) || 1; return [v[0] / d, v[1] / d]; };
const polar = (o, len, a) => [o[0] + len * Math.cos(a), o[1] + len * Math.sin(a)];
const lean = (hip, a, len = L.to) => [hip[0] + len * Math.sin(a), hip[1] - len * Math.cos(a)]; // a=0 upright, + forward(right)
const P = p => `${r1(p[0])},${r1(p[1])}`;
/** two-link IK; joint chosen nearest to hint; returned end keeps exact lengths */
function ik(a, t, l1, l2, hint) {
  const d0 = dist(a, t), d = Math.max(Math.abs(l1 - l2) + 1, Math.min(l1 + l2 - 0.5, d0 || 1));
  const base = Math.atan2(t[1] - a[1], t[0] - a[0]);
  const k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const c1 = polar(a, l1, base + k), c2 = polar(a, l1, base - k);
  const j = hint ? (dist(c1, hint) <= dist(c2, hint) ? c1 : c2) : c1;
  return [j, add(j, mul(unit(sub(t, j)), l2))];
}

// ---------- primitives ----------
const seg = (a, b, c = C.ink, w = 22, extra = '') => `<path d="M${P(a)} L${P(b)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;
const dot = (p, r, c = C.ink) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r1(r)}" fill="${c}"/>`;
const ring = (p, r, c = C.coral, w = 4) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r1(r)}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const box = (x, y, w, h, c = C.light, r = 8) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${r}" fill="${c}"/>`;
const poly = (pts, c = C.light) => `<path d="M${pts.map(P).join(' L')} Z" fill="${c}"/>`;
const floor = seg([140, G + 8], [1330, G + 8], C.light, 6);

// ---------- equipment ----------
const EQ = {
  db: (h, rot = 0) => `<g transform="translate(${P(h)}) rotate(${r1(rot)})">${seg([-24, 0], [24, 0], C.grey, 10)}${box(-38, -20, 14, 40, C.ink, 4)}${box(24, -20, 14, 40, C.ink, 4)}</g>`,
  plate: (h, r = 46) => ring(h, r, C.ink, 12) + dot(h, 9, C.grey),
  bigPlate: (h) => dot(h, 40, C.grey) + ring(h, 40, C.ink, 6) + dot(h, 9, C.bg),
  kb: (h) => `<path d="M${P(add(h, [-16, 4]))} Q${P(add(h, [0, -22]))} ${P(add(h, [16, 4]))}" stroke="${C.ink}" stroke-width="8" fill="none"/>` + dot(add(h, [0, 30]), 26, C.ink),
  handle: (h, v = true) => v ? seg(add(h, [0, -26]), add(h, [0, 26]), C.coral, 15) : seg(add(h, [-26, 0]), add(h, [26, 0]), C.coral, 15),
  cable: (from, to) => seg(from, to, C.grey, 5) + dot(from, 13, C.ink),
  band: (from, to) => seg(from, to, C.band, 7, ' stroke-dasharray="16 9"'),
  tower: (x, top = 200) => box(x - 18, top, 36, G - top, C.grey, 6) + box(x - 46, 470, 30, 340, C.light, 4),
  rails: (x) => box(x - 30, 190, 10, G - 190, C.grey, 3) + box(x + 20, 190, 10, G - 190, C.grey, 3),
  lever: (pivot, h) => seg(pivot, h, C.grey, 16) + dot(pivot, 14, C.ink),
  bench: (x0, x1, y) => seg([x0, y], [x1, y], C.grey, 30) + seg([x0 + 30, y], [x0 + 30, G], C.grey, 14) + seg([x1 - 30, y], [x1 - 30, G], C.grey, 14),
  pad: (a, b) => seg(a, b, C.grey, 34),
  chain: (h) => seg(h, [h[0], G], C.ink, 4, ' stroke-dasharray="6 6"'),
};
function load(kind, h, o = {}) {
  switch (kind) {
    case 'dumbbell': return EQ.db(h, o.rot || 0);
    case 'barbell': case 'ez': return EQ.plate(h, o.r || 46);
    case 'kettlebell': return EQ.kb(h);
    case 'plate': return EQ.bigPlate(h);
    case 'machine': case 'cable': case 'band': return EQ.handle(h, o.vertical !== false);
    default: return '';
  }
}

// ---------- side-view figure ----------
// arms/legs arrays are [far, near]; entries {to, hint} or null
function fig(F) {
  const u = unit(sub(F.sh, F.hip));
  const head = F.head || add(F.sh, mul(u, L.neck));
  const out = { hands: [], elbows: [], knees: [], feet: [] };
  const focus = new Set(F.focus || []);
  let svg = '';
  const drawLeg = (l, i) => {
    if (!l) return '';
    const [k, a] = ik(F.hip, l.to, L.th, L.sh, l.hint); out.knees[i] = k; out.feet[i] = a;
    const col = i === 0 ? C.far : C.ink, face = l.face ?? F.face ?? 1;
    const toe = l.toe || add(a, [face * 40, l.noFloor ? 0 : 8]);
    return seg(F.hip, k, col, 22) + seg(k, a, col, 20) + (l.noShoe ? '' : seg(a, toe, col, 15)) +
      (i === 1 && focus.has('leg') ? seg(lerp(F.hip, k, .2), lerp(F.hip, k, .8), C.coral, 10) : '') + dot(k, 8, C.bg) + dot(a, 9, col);
  };
  const drawArm = (l, i) => {
    if (!l) return '';
    const root = l.from || F.sh;
    const [e, h] = ik(root, l.to, L.ua, L.fa, l.hint); out.elbows[i] = e; out.hands[i] = h;
    const col = i === 0 ? C.far : C.ink;
    return seg(root, e, col, 18) + seg(e, h, col, 16) +
      (i === 1 && focus.has('arm') ? seg(lerp(root, e, .2), lerp(root, e, .8), C.coral, 8) : '') + dot(e, 7, C.bg) + dot(h, 10, col);
  };
  const legs = F.legs || [], arms = F.arms || [];
  svg += drawLeg(legs[0], 0) + drawArm(arms[0], 0);
  svg += seg(F.hip, F.sh, C.teal, 60) + (focus.has('torso') ? seg(lerp(F.hip, F.sh, .2), lerp(F.hip, F.sh, .75), C.coral, 12) : '');
  svg += seg(F.sh, head, C.ink, 16) + dot(head, L.head, C.ink);
  svg += drawLeg(legs[1], 1) + drawArm(arms[1], 1);
  out.svg = svg; out.head = head;
  return out;
}
const scene = (back, F, front) => { const J = fig(F); return back + J.svg + (front ? front(J) : ''); };

// ---------- front-view figure ----------
function ffig(F) {
  const cx = F.cx ?? 650, tilt = F.tilt || 0, shW = F.shW ?? 58, hipW = 34;
  const hipC = [cx, F.hipY], shC = add(hipC, [Math.sin(tilt) * (F.hipY - F.shY), -Math.cos(tilt) * (F.hipY - F.shY)]);
  const perp = [Math.cos(tilt), Math.sin(tilt)];
  const shL = F.shPts ? F.shPts[0] : sub(shC, mul(perp, shW)), shR = F.shPts ? F.shPts[1] : add(shC, mul(perp, shW));
  const hipL = [cx - hipW, F.hipY], hipR = [cx + hipW, F.hipY];
  const head = F.head || add(shC, [Math.sin(tilt) * 72, -Math.cos(tilt) * 72 + (F.headDrop || 0)]);
  const out = { hands: [], feet: [], shL, shR, shC, head };
  let svg = '';
  (F.legs || []).forEach((l, i) => {
    if (!l) return; const root = i ? hipR : hipL; const [k, a] = ik(root, l.to, L.th, L.sh, l.hint); out.feet[i] = a;
    svg += seg(root, k, C.ink, 22) + seg(k, a, C.ink, 20) + (l.noShoe ? '' : seg(a, add(a, [i ? 26 : -26, 6]), C.ink, 14)) + dot(k, 8, C.bg);
  });
  svg += poly([shL, shR, hipR, hipL], C.teal) + seg(shL, shR, C.teal, 30) + seg(hipL, hipR, C.teal, 26);
  if (F.focus === 'shoulder') svg += dot(shL, 18, C.coral) + dot(shR, 18, C.coral);
  if (F.focus === 'torso') svg += seg(lerp(hipC, shC, .2), lerp(hipC, shC, .8), C.coral, 12);
  if (F.focus === 'hip') svg += dot(hipL, 16, C.coral) + dot(hipR, 16, C.coral);
  svg += seg(shC, head, C.ink, 16) + dot(head, L.head, C.ink);
  (F.arms || []).forEach((l, i) => {
    if (!l) return; const root = i ? shR : shL; const [e, h] = ik(root, l.to, L.ua, L.fa, l.hint); out.hands[i] = h;
    svg += seg(root, e, C.ink, 18) + seg(e, h, C.ink, 16) + dot(e, 7, C.bg) + dot(h, 10, C.ink);
  });
  out.svg = svg; return out;
}

// ---------- top view (looking down) ----------
function topFig(rot, hands, opts = {}) {
  const c = [650, 600], hw = 95;
  const a = rot, shL = polar(c, hw, Math.PI + a), shR = polar(c, hw, a);
  let svg = (opts.seat ? dot(c, 120, C.light) : '') + `<ellipse cx="650" cy="600" rx="${hw + 12}" ry="44" transform="rotate(${r1(a * 180 / Math.PI)} 650 600)" fill="${C.teal}"/>` + dot(c, 36, C.ink);
  const hs = [];
  hands.forEach((t, i) => { if (!t) return; const root = i ? shR : shL; const [e, h] = ik(root, t, L.ua, L.fa, opts.hints?.[i]); hs[i] = h; svg += seg(root, e, C.ink, 18) + seg(e, h, C.ink, 16) + dot(e, 7, C.bg) + dot(h, 10); });
  return { svg, hands: hs, c };
}

// ---------- shared posture builders ----------
const STAND_HIP = [612, 617];
const standLegs = (hip, opt = {}) => [
  { to: opt.farFoot || [hip[0] + 22, G], hint: [hip[0] + 140, (hip[1] + G) / 2] },
  { to: opt.nearFoot || [hip[0] - 4, G], hint: [hip[0] + 140, (hip[1] + G) / 2] },
];
const seatLegs = (hip, foot = [hip[0] + 170, G]) => [{ to: add(foot, [20, 0]), hint: [foot[0] + 10, hip[1] - 20] }, { to: foot, hint: [foot[0], hip[1] - 20] }];
const seatBox = (hip, back = true, lean0 = 0) => EQ.bench(hip[0] - 90, hip[0] + 90, hip[1] + 22) + (back ? EQ.pad([hip[0] - 50, hip[1] + 10], lean([hip[0] - 50, hip[1]], lean0, 260)) : '');
function seated(hip, a = 0) { return { hip, sh: lean(hip, a) }; }

// ================= FAMILIES =================
// each: (p, v) => svg. v = variant object from classifier
const F = {};

F.squat = (p, v) => {
  if (v.stance === 'wide') return F.squatFront(p, v);
  const ankleY = G - (v.jump ? Math.max(0, (p - .75) / .25) * 55 : 0);
  const q = v.jump ? 1 - Math.min(1, p / .75) : p; // jump: bottom -> stand -> air
  const ends = { back: [[500, 760], .62], front: [[525, 775], .3], goblet: [[520, 775], .35], bw: [[505, 765], .5], hack: [[470, 735], -.3], belt: [[520, 770], .2], overhead: [[528, 778], .18], pistol: [[540, 790], .5], zercher: [[520, 772], .38] };
  const [hipEnd, leanEnd] = ends[v.load] || ends.bw;
  const depth = v.box ? .82 : 1;
  const foot = v.load === 'hack' ? [700, ankleY - 30] : [618, ankleY];
  const hip0 = v.load === 'hack' ? [575, 640] : [612, ankleY - 298];
  const hip = lerp(hip0, add(hipEnd, [0, ankleY - G]), q * depth);
  let a = mix(v.load === 'hack' ? -.3 : .04, leanEnd, q * depth);
  if (v.equip === 'smith') a = Math.asin(clamp((600 - hip[0]) / L.to));
  const sh = lean(hip, a);
  const kneeHint = [foot[0] + 140, (hip[1] + foot[1]) / 2 - 20];
  let legs = [{ to: add(foot, [22, 0]), hint: kneeHint }, { to: foot, hint: kneeHint }];
  if (v.load === 'pistol') legs = [{ to: foot, hint: kneeHint }, { to: polar(hip, 296, -.05 + .3 * (1 - q)), hint: add(hip, [150, -30]), noFloor: true }];
  let arms, front = () => '', back = '';
  const barBack = add(sh, [-16 * Math.cos(a), -6]), barFront = polar(sh, 34, a - .2);
  switch (v.load) {
    case 'back': arms = [{ to: barBack, hint: add(sh, [-40, 80]) }, { to: barBack, hint: add(sh, [-30, 90]) }]; front = () => (v.equip === 'smith' ? '' : load('barbell', barBack)) + (v.extra === 'band' ? EQ.band(barBack, [barBack[0], G]) : v.extra === 'chain' ? EQ.chain(barBack) : ''); break;
    case 'front': arms = [{ to: barFront, hint: add(sh, [90, 40]) }, { to: barFront, hint: add(sh, [100, 30]) }]; front = () => load('barbell', barFront); break;
    case 'zercher': { const h = add(sh, [70, 95]); arms = [{ to: h, hint: add(sh, [30, 120]) }, { to: h, hint: add(sh, [30, 120]) }]; front = () => load('barbell', add(h, [0, -18])); break; }
    case 'goblet': { const h = add(sh, [58, 70]); arms = [{ to: h, hint: add(sh, [30, 130]) }, { to: h, hint: add(sh, [30, 130]) }]; front = () => load(v.equip === 'kettlebell' ? 'kettlebell' : 'dumbbell', add(h, [0, -12]), { rot: 90 }); break; }
    case 'overhead': { const h = add(sh, [-8, -232]); arms = [{ to: h }, { to: h }]; front = () => v.equip === 'kettlebell' ? EQ.kb(h) : load('barbell', h); break; }
    case 'hack': arms = [{ to: add(sh, [10, 30]), hint: add(sh, [-30, 80]) }, { to: add(sh, [10, 30]), hint: add(sh, [-30, 80]) }]; back = EQ.pad(lerp(hip, sh, -.1), lerp(hip, sh, 1.05)) + seg([480, 900], [380, 260], C.grey, 10) + EQ.pad([650, G - 25], [780, G - 40]); break;
    case 'belt': { const h = add(sh, [150, 110]); arms = [{ to: h }, { to: h }]; back = box(580, G - 40, 160, 40, C.light) + seg([840, 400], [840, G], C.grey, 18); front = () => seg(hip, [hip[0] + 10, hip[1] + 120], C.coral, 8) + EQ.lever([950, G - 30], [hip[0] + 10, hip[1] + 120]); break; }
    default: { const h = polar(sh, 232, a + Math.PI / 2 - 1.62); arms = [{ to: h }, { to: h }]; }
  }
  if (v.box) back += box(hipEnd[0] - 120, hipEnd[1] + 35, 150, G - hipEnd[1] - 35, C.light);
  if (v.equip === 'smith') back += EQ.rails(600);
  return floor + back + scene('', { hip, sh, legs, arms, focus: ['leg'] }, front);
};
F.squatFront = (p, v) => {
  const hipY = mix(617, 760, p), shY = hipY - mix(215, 190, p);
  const fx = v.load === 'plie' ? 230 : 190;
  const legs = [{ to: [650 - fx, G], hint: [650 - fx - 120, hipY + 60] }, { to: [650 + fx, G], hint: [650 + fx + 120, hipY + 60] }];
  let arms, extra = '';
  if (v.load === 'back') { arms = [{ to: [560, shY - 5], hint: [520, shY + 80] }, { to: [740, shY - 5], hint: [780, shY + 80] }]; extra = seg([430, shY - 8], [870, shY - 8], C.ink, 12) + EQ.plate([430, shY - 8], 40) + EQ.plate([870, shY - 8], 40); }
  else { const h = [650, hipY + 40]; arms = [{ to: h, hint: [560, shY + 110] }, { to: h, hint: [740, shY + 110] }]; extra = v.equip === 'kettlebell' ? EQ.kb(h) : EQ.db(add(h, [0, 22]), 90); }
  const J = ffig({ hipY, shY, legs, arms, focus: 'hip' });
  return floor + (v.equip === 'smith' ? EQ.rails(650) : '') + J.svg + extra;
};
F.lunge = (p, v) => {
  let Fr = [770, G], B = [470, G], h0 = [615, 655], h1 = [615, 770], back = '';
  if (v.kind === 'bulgarian') { B = [430, 770]; h0 = [640, 645]; h1 = [625, 762]; back = EQ.bench(330, 480, 790); }
  if (v.kind === 'elevated') { Fr = [770, 860]; back = box(700, 860, 170, 55); h0 = [620, 610]; h1 = [615, 735]; }
  // reverse: back foot steps back from a standing start; walking: front foot steps forward; split: feet stay planted
  const step = v.kind === 'reverse' || v.kind === 'walking';
  const q = step ? Math.max(0, (p - .4) / .6) : p, st = step ? Math.min(1, p / .4) : 1;
  if (v.kind === 'reverse') B = add(lerp([700, G], B, st), [0, -Math.sin(st * Math.PI) * 60]);
  if (v.kind === 'walking') Fr = add(lerp([500, G], Fr, st), [0, -Math.sin(st * Math.PI) * 60]);
  const stand = v.kind === 'reverse' ? [690, 625] : v.kind === 'walking' ? [505, 625] : h0;
  const hip = step ? (p < .4 ? lerp(stand, h0, st) : lerp(h0, h1, q)) : lerp(h0, h1, p), sh = lean(hip, .04);
  const legs = [{ to: B, hint: [hip[0] - 10, G], toe: add(B, [36, 8]) }, { to: Fr, hint: [Fr[0] + 40, hip[1] - 20] }];
  return floor + (v.equip === 'smith' ? EQ.rails(612) : '') + back + scene('', { hip, sh, legs, arms: loadArms(sh, 0, v), focus: ['leg'] }, J => loadDraw(J, sh, v));
};
F.stepUp = (p, v) => {
  const Fr = [800, 795], hip = lerp([610, 640], [795, 497], p), sh = lean(hip, mix(.25, .03, p));
  const backFoot = v.kneeRaise && p > .6 ? lerp([700, 795], add(hip, [90, 240]), (p - .6) / .4) : add(lerp([590, G], [760, 795], p), [0, -Math.sin(p * Math.PI) * 80]);
  const legs = [{ to: backFoot, hint: add(hip, [120, 120]) }, { to: Fr, hint: add(hip, [150, 60]) }];
  return floor + box(700, 795, 210, 120) + scene('', { hip, sh, legs, arms: loadArms(sh, 0, v), focus: ['leg'] }, J => loadDraw(J, sh, v));
};
F.lateralLunge = (p, v) => {
  const hipY = mix(617, 735, p), cx = mix(650, 560, p), shY = hipY - 212;
  const legs = [{ to: [430, G], hint: [380, hipY + 60] }, { to: [870, G], hint: [cx + 260, hipY - 40] }];
  const h = [cx, hipY + 20];
  const J = ffig({ cx, hipY, shY, legs, arms: [{ to: h, hint: [cx - 100, shY + 100] }, { to: h, hint: [cx + 100, shY + 100] }], focus: 'hip' });
  return floor + J.svg + (v.equip === 'kettlebell' ? EQ.kb(h) : v.equip === 'dumbbell' ? EQ.db(h, 90) : v.equip === 'barbell' ? seg([cx - 230, shY], [cx + 230, shY], C.ink, 12) : '');
};
function loadArms(sh, a, v) {
  if (v.load === 'back' || v.equip === 'barbell' || v.equip === 'smith') { const b = add(sh, [-14, -6]); return [{ to: b, hint: add(sh, [-40, 80]) }, { to: b, hint: add(sh, [-30, 90]) }]; }
  if (v.equip === 'kettlebell' && v.rack) { const h = add(sh, [50, 40]); return [{ to: h, hint: add(sh, [40, 120]) }, { to: h, hint: add(sh, [40, 120]) }]; }
  if (v.load === 'goblet') { const h = add(sh, [58, 70]); return [{ to: h, hint: add(sh, [30, 130]) }, { to: h, hint: add(sh, [30, 130]) }]; }
  const h = add(sh, [8, 232]); return [{ to: add(h, [16, 0]) }, { to: h }];
}
function loadDraw(J, sh, v) {
  if (v.load === 'back' || v.equip === 'barbell') return load('barbell', add(sh, [-14, -6]));
  if (v.equip === 'smith') return '';
  if (v.load === 'goblet' || (v.equip === 'kettlebell' && v.rack)) return load(v.equip === 'kettlebell' ? 'kettlebell' : 'dumbbell', J.hands[1], { rot: 90 });
  if (v.equip === 'dumbbell' || v.equip === 'kettlebell') return load(v.equip, J.hands[0]) + load(v.equip, J.hands[1]);
  return '';
}

F.hinge = (p, v) => {
  const T = {
    rdl: [[612, 617], [520, 642], .05, 1.22], deadlift: [[490, 722], [612, 617], 1.12, .05], sumo: [[530, 740], [612, 617], .75, .05],
    goodMorning: [[612, 617], [545, 630], .05, 1.3], single: [[612, 617], [560, 630], .05, 1.35], rack: [[560, 660], [612, 617], .65, .05],
    seated: [[600, 700], [600, 700], .05, 1.05], pullThrough: [[530, 650], [612, 617], 1.05, .05],
  }[v.kind] || null;
  const [h0, h1, a0, a1] = T;
  const hip = lerp(h0, h1, p), a = mix(a0, a1, p), sh = lean(hip, a);
  let legs, back = '';
  if (v.kind === 'seated') { legs = seatLegs(hip); back = EQ.bench(500, 700, hip[1] + 22); }
  else if (v.kind === 'single') legs = [{ to: polar(hip, 297, Math.PI / 2 + a * 1.0 + .03), hint: add(hip, [-60, 100]), noFloor: true }, { to: [620, G], hint: [700, 760] }];
  else legs = standLegs(hip, { nearFoot: [620, G], farFoot: [645, G] });
  const onBack = v.kind === 'goodMorning' || v.kind === 'seated';
  let hand = add(sh, [0, ARM - 3]);
  if (v.kind === 'pullThrough') hand = add(hip, [-10, 150]);
  const arms = onBack ? [{ to: add(sh, [-14, -6]), hint: add(sh, [-40, 80]) }, { to: add(sh, [-14, -6]), hint: add(sh, [-30, 90]) }] : [{ to: add(hand, [14, 0]) }, { to: hand, hint: add(sh, [10, 120]) }];
  if (v.equip === 'smith') back += EQ.rails(onBack ? sh[0] : 690);
  if (v.equip === 'cable' && v.kind !== 'pullThrough') back += EQ.tower(980);
  if (v.kind === 'pullThrough') back += EQ.tower(260);
  const body = scene('', { hip, sh, legs, arms, focus: ['torso', 'leg'] }, J => {
    const h = J.hands[1];
    if (onBack) return v.equip === 'band' ? EQ.band(add(sh, [-14, -6]), [612, G]) : (v.equip === 'smith' ? '' : load('barbell', add(sh, [-14, -6])));
    if (v.kind === 'pullThrough') return v.equip === 'band' ? EQ.band([260, 860], h) : EQ.cable([260, 860], h) + EQ.handle(h);
    if (v.equip === 'cable') return EQ.cable([980, 870], h) + EQ.handle(h);
    if (v.equip === 'band') return EQ.band([620, G], h) + EQ.handle(h, false);
    if (v.equip === 'machine') return EQ.lever([850, G - 30], h);
    if (v.equip === 'trap') return seg(add(h, [-70, 0]), add(h, [70, 0]), C.ink, 10) + EQ.plate(add(h, [0, 0]), 44);
    if (v.equip === 'barbell' || v.equip === 'smith') return load('barbell', h, { r: Math.min(46, G - h[1]) });
    return load(v.equip, h) + (v.equip === 'dumbbell' && v.kind !== 'single' ? load('dumbbell', J.hands[0]) : '') + (v.extra === 'band' ? EQ.band(h, [h[0], G]) : v.extra === 'chain' ? EQ.chain(h) : '');
  });
  // deficit: feet stand on a 30px platform, so the whole lifter is raised by its height
  if (v.deficit) return floor + box(520, G - 22, 260, 30, C.grey, 3) + back + `<g transform="translate(0,-30)">${body}</g>`;
  return floor + back + body;
};
F.kbSwing = (p, v) => {
  const hip = lerp([540, 650], [612, 617], p), a = mix(1.05, 0, p), sh = lean(hip, a);
  const hand = p < .5 ? add(hip, [-10 + 140 * p, 150 - 120 * p]) : polar(sh, 232, Math.PI / 2 - (p - .5) * 2 * 1.55);
  return floor + scene('', { hip, sh, legs: standLegs(hip, { nearFoot: [620, G], farFoot: [645, G] }), arms: [{ to: hand }, { to: hand }], focus: ['torso'] }, J => load(v.equip === 'dumbbell' ? 'dumbbell' : 'kettlebell', J.hands[1], { rot: 90 }));
};
F.backExtension = (p, v) => {
  if (v.kind === 'machine') {
    const hip = [600, 700], a = mix(.65, -.12, p), sh = lean(hip, a);
    return floor + seatBox(hip, false) + scene('', { hip, sh, legs: seatLegs(hip), arms: [{ to: add(sh, [30, 60]) }, { to: add(sh, [30, 60]), hint: add(sh, [60, 20]) }], focus: ['torso'] }, () => EQ.pad(add(sh, [-40, 0]), add(sh, [-40, 80])));
  }
  const ankle = [420, 880], hip = polar(ankle, LEG, -Math.PI / 4), ang = mix(1.4, -Math.PI / 4, p), sh = polar(hip, L.to, ang);
  const back = v.kind === 'ball' ? dot([hip[0] - 20, hip[1] + 75], 80, C.light) : EQ.pad(add(hip, [-30, 40]), add(hip, [40, -30])) + seg([380, G], [520, 760], C.grey, 18) + EQ.pad([390, 905], [450, 860]);
  const h = add(sh, mul(unit(sub(hip, sh)), 40));
  return floor + back + scene('', { hip, sh, legs: [{ to: add(ankle, [10, 6]), hint: lerp(hip, ankle, .5), noShoe: true }, { to: ankle, hint: lerp(hip, ankle, .5), noShoe: true }], arms: [{ to: h, hint: add(sh, [40, 0]) }, { to: h, hint: add(sh, [40, 0]) }], focus: ['torso'] }, J => v.equip === 'plate' ? load('plate', J.hands[1]) : '');
};
F.reverseHyper = (p) => {
  const sh = [460, 640], hip = [675, 640], b = mix(Math.PI / 2, .08, p);
  return floor + box(380, 662, 360, 28, C.grey) + seg([420, 690], [420, G], C.grey, 14) + seg([700, 690], [700, G], C.grey, 14) +
    scene('', { hip, sh, legs: [{ to: polar(hip, 296, b + .02), noShoe: true }, { to: polar(hip, 296, b), noShoe: true }], arms: [{ to: [420, 700] }, { to: [430, 700] }], focus: ['leg'] });
};
F.hipThrust = (p, v) => {
  const bench = v.kind !== 'bridge';
  const sh = bench ? [440, 745] : [400, 890], a = bench ? mix(.72, -.02, p) : mix(0, -.44, p);
  const hip = polar(sh, L.to, a), foot = [760, G];
  let near = { to: foot, hint: [hip[0] + 60, hip[1] - 120] };
  if (v.single) near = { to: add(hip, mul(unit(sub(hip, sh)), 290)), hint: add(hip, [150, -40]), noFloor: true };
  const back = bench ? EQ.bench(300, 470, 770) : '';
  const arms = bench ? [{ to: add(hip, [-6, -40]) }, { to: add(hip, [0, -40]), hint: add(sh, [60, -60]) }] : [{ to: [sh[0] + 180, 905] }, { to: [sh[0] + 190, 905] }];
  return floor + back + scene('', { hip, sh, legs: [{ to: add(foot, [20, 0]), hint: [hip[0] + 60, hip[1] - 120] }, near], arms, focus: ['leg'] }, () =>
    v.equip === 'barbell' ? EQ.plate(add(hip, [0, -55]), 52) : v.equip === 'machine' ? EQ.pad(add(hip, [-40, -30]), add(hip, [40, -30])) + EQ.lever([980, 820], add(hip, [40, -30])) : v.equip === 'band' ? EQ.band(add(hip, [-60, -30]), add(hip, [60, -30])) : v.equip === 'smith' ? EQ.rails(hip[0]) : v.equip === 'dumbbell' ? EQ.db(add(hip, [0, -30])) : v.ball ? '' : '');
};
F.calfRaise = (p, v) => {
  const lift = 48 * p;
  if (v.kind === 'seated') {
    const hip = [520, 700], ankle = [690, 868 - lift];
    return floor + seatBox(hip, false) + box(650, 880, 110, 35) + scene('', { hip, sh: lean(hip, .05), legs: [{ to: v.single ? [706, 868] : add(ankle, [16, 0]), hint: [690, 690], toe: v.single ? [756, 890] : [745, 885] }, { to: ankle, hint: [690, 690], toe: [740, 888] }], arms: [{ to: [660, 690] }, { to: [670, 690] }], focus: ['leg'] }, J => EQ.pad(add(J.knees[1], [-40, -20]), add(J.knees[1], [50, -20])) + (v.equip === 'dumbbell' || v.equip === 'barbell' ? load(v.equip, add(J.knees[1], [0, -40])) : v.equip === 'smith' ? EQ.rails(J.knees[1][0]) : ''));
  }
  if (v.kind === 'legPress') {
    const hip = [520, 800], dir = unit([300, -235]), ankle = add(hip, mul(dir, 294)), toe = add(ankle, polar([0, 0], 52, -2.4 + .9 * p));
    return floor + EQ.pad([420, 800], [300, 640]) + seg([560, 900], [960, 520], C.grey, 12) + scene('', { hip, sh: polar(hip, L.to, Math.PI + .6), legs: [{ to: ankle, toe }, { to: ankle, toe }], arms: [{ to: [540, 790] }, { to: [550, 790] }], focus: ['leg'] }, () => EQ.pad(add(toe, [-50, -40]), add(toe, [40, 60])));
  }
  const donkey = v.kind === 'donkey';
  const ankle = [620, 900 - lift], hip = [612, ankle[1] - 298], sh = donkey ? polar(hip, L.to, -.1) : lean(hip, 0);
  const step = box(600, 902, 140, 13, C.grey);
  let arms, front = () => '';
  if (donkey) arms = [{ to: [830, 690] }, { to: [840, 690] }];
  else if (v.equip === 'dumbbell' || v.equip === 'kettlebell') arms = [{ to: add(sh, [12, 232]) }, { to: add(sh, [6, 232]) }], front = J => load(v.equip, J.hands[1]) + (v.single ? '' : load(v.equip, J.hands[0]));
  else if (v.equip === 'barbell' || v.equip === 'smith') arms = loadArms(sh, 0, { equip: 'barbell' }), front = () => v.equip === 'smith' ? '' : load('barbell', add(sh, [-14, -6]));
  else if (v.equip === 'machine') arms = [{ to: add(sh, [10, -20]), hint: add(sh, [60, 60]) }, { to: add(sh, [10, -20]), hint: add(sh, [60, 60]) }], front = () => EQ.pad(add(sh, [-40, -18]), add(sh, [40, -18]));
  else if (v.equip === 'band') arms = [{ to: add(sh, [40, 30]), hint: add(sh, [40, 120]) }, { to: add(sh, [40, 30]), hint: add(sh, [40, 120]) }], front = J => EQ.band([660, 912], J.hands[1]);
  else arms = [{ to: [830, 560], hint: [720, 520] }, { to: [830, 580], hint: [720, 540] }];
  const back = (donkey ? box(820, 700, 40, 215, C.grey) : '') + (v.equip === 'smith' ? EQ.rails(600) : '') + (!v.equip || v.equip === 'bodyweight' ? seg([850, 420], [850, G], C.grey, 18) : '');
  const legs = v.single ? [{ to: add(ankle, [-40, -90]), hint: add(hip, [40, 150]), noFloor: true }, { to: ankle, toe: [672, 905] }] : [{ to: add(ankle, [16, 0]), toe: [688, 905] }, { to: ankle, toe: [672, 905] }];
  if (v.platform === 'dumbbell') {
    // forefoot stands on a dumbbell seen end-on (plate circle); whole body raised to the plate top, hand on a post
    const db = dot([668, 893], 22, C.ink) + dot([668, 893], 7, C.grey);
    return floor + back + db + `<g transform="translate(0,-32)">${scene('', { hip, sh, legs, arms, focus: ['leg'] }, front)}</g>`;
  }
  return floor + back + step + scene('', { hip, sh, legs, arms, focus: ['leg'] }, front);
};
F.tibRaise = (p) => {
  const hip = [520, 700], ankle = [690, 868];
  const toe = polar(ankle, 60, mix(.15, -.55, p));
  return floor + seatBox(hip, false) + scene('', { hip, sh: lean(hip, .05), legs: [{ to: ankle, hint: [690, 690], toe }, { to: ankle, hint: [690, 690], toe }], arms: [{ to: [640, 700] }, { to: [650, 700] }], focus: ['leg'] }, () => EQ.pad(add(toe, [-20, -12]), add(toe, [25, -12])));
};
F.legPress = (p, v) => {
  if (v.kind === 'vertical' || v.kind === 'smith') {
    const hip = [560, 860], foot = lerp([600, 700], [585, 566], p);
    return floor + box(300, 875, 330, 30) + (v.kind === 'smith' ? EQ.rails(585) : seg([500, 200], [700, 200], C.grey, 12) + seg([585, 210], [585, 520], C.grey, 10)) +
      scene('', { hip, sh: [345, 860], legs: [{ to: add(foot, [10, 0]), hint: [700, 760], face: 0 }, v.single ? { to: [650, 760], hint: [640, 700] } : { to: foot, hint: [700, 760] }], arms: [{ to: [450, 890] }, { to: [460, 890] }], focus: ['leg'] }, () => seg(add(foot, [-80, -4]), add(foot, [80, -4]), C.grey, 20));
  }
  const hip = [520, 800], dir = unit([300, -235]), foot = add(hip, mul(dir, mix(170, 292, p) * (v.narrow ? .98 : 1)));
  const legs = [{ to: add(foot, [8, -6]), hint: add(hip, [60, -170]) }, v.single ? { to: [690, 860], hint: [620, 700] } : { to: foot, hint: add(hip, [60, -170]) }];
  return floor + EQ.pad([420, 800], [300, 640]) + seg([440, 840], [640, 840], C.grey, 26) + seg([560, 900], [1000, 480], C.grey, 12) +
    scene('', { hip, sh: polar(hip, L.to, Math.PI + .62), legs, arms: [{ to: [560, 805] }, { to: [570, 805] }], focus: ['leg'] }, () => seg(add(foot, mul([dir[1], -dir[0]], -80)), add(foot, mul([dir[1], -dir[0]], 80)), C.grey, 24));
};
F.legExtension = (p, v) => {
  const hip = [520, 690], knee = [668, 690], a = mix(Math.PI / 2 + .05, .1, p), ankle = polar(knee, L.sh, a);
  const near = { to: ankle, hint: knee, noShoe: false, toe: polar(ankle, 40, a - Math.PI / 2) };
  const far = v.single ? { to: [690, 838], hint: knee } : { to: add(ankle, [6, 4]), hint: add(knee, [6, 0]), toe: polar(add(ankle, [6, 4]), 40, a - Math.PI / 2) };
  return floor + seatBox(hip, true, -.18) + scene('', { hip, sh: lean(hip, -.12), legs: [far, near], arms: [{ to: [560, 712] }, { to: [570, 712] }], focus: ['leg'] }, J =>
    (v.equip === 'band' ? EQ.band([700, G], add(J.feet[1], [-10, 10])) : EQ.pad(add(J.feet[1], [-18, 10]), add(J.feet[1], [18, 10])) + EQ.lever(knee, add(J.feet[1], [0, 10]))));
};
F.legCurl = (p, v) => {
  if (v.kind === 'lying') {
    const sh = [420, 700], hip = [635, 700], knee = [785, 700], a = mix(.03, -1.95, p), ankle = polar(knee, L.sh, a);
    return floor + box(380, 722, 520, 26, C.grey) + seg([450, 748], [450, G], C.grey, 14) + seg([820, 748], [820, G], C.grey, 14) +
      scene('', { hip, sh, legs: [{ to: add(ankle, [4, 4]), hint: knee, noShoe: true }, { to: ankle, hint: knee, noShoe: true }], arms: [{ to: [390, 740] }, { to: [400, 740] }], focus: ['leg'] }, J => EQ.pad(add(J.feet[1], [-24, -16]), add(J.feet[1], [24, -16])));
  }
  if (v.kind === 'standing' || v.kind === 'kneeling') {
    const kneel = v.kind === 'kneeling';
    const hip = kneel ? [612, 690] : STAND_HIP, sh = kneel ? polar(hip, L.to, -.45) : lean(hip, .15);
    const knee = add(hip, [8, 150]), a = mix(Math.PI / 2, Math.PI + .7, p), ankle = polar(knee, L.sh, a);
    const support = kneel ? { to: [460, 850], hint: [650, 850], noShoe: true } : { to: [620, G], hint: [700, 770] };
    return floor + (kneel ? box(560, 845, 140, 70, C.grey) + EQ.pad([760, 520], [780, 700]) : (v.equip === 'band' ? '' : EQ.pad([740, 420], [740, 660]))) +
      scene('', { hip, sh, legs: [support, { to: ankle, hint: knee, noShoe: true }], arms: [{ to: add(sh, [140, 120]) }, { to: add(sh, [150, 120]) }], focus: ['leg'] }, J => v.equip === 'band' ? EQ.band([900, 900], J.feet[1]) : EQ.pad(add(J.feet[1], [-8, -22]), add(J.feet[1], [-8, 22])));
  }
  const hip = [520, 690], knee = [668, 690], a = mix(.18, 2.05, p), ankle = polar(knee, L.sh, a);
  return floor + seatBox(hip, true, -.15) + scene('', { hip, sh: lean(hip, -.1), legs: [{ to: add(ankle, [4, 2]), hint: knee }, { to: ankle, hint: knee }], arms: [{ to: [600, 670] }, { to: [610, 670] }], focus: ['leg'] }, J =>
    EQ.pad([580, 660], [690, 660]) + (v.equip === 'band' ? EQ.band([960, 820], J.feet[1]) : EQ.pad(add(J.feet[1], [12, -18]), add(J.feet[1], [12, 18]))));
};
F.nordic = (p, v) => {
  const knee = [560, 895], ankle = [410, 900], t = mix(-Math.PI / 2, -.62, p), hip = polar(knee, L.th, t), sh = polar(hip, L.to, t);
  return floor + box(380, 895, 280, 20, C.grey) + (v.kind === 'ghr' ? EQ.pad([300, 880], [420, 860]) : '') + EQ.pad([380, 870], [440, 870]) +
    scene('', { hip, sh, head: polar(sh, L.neck, t), legs: [{ to: ankle, hint: knee, noShoe: true }, { to: ankle, hint: knee, noShoe: true }], arms: [{ to: add(sh, [100, 90]) }, { to: add(sh, [110, 90]), hint: add(sh, [40, 120]) }], focus: ['leg'] });
};
F.abduction = (p, v) => {
  const out = v.adduct ? 1 - p : p;
  if (v.kind === 'machine') {
    const kx = mix(80, 230, out), legs = [{ to: [650 - kx + 10, G], hint: [650 - kx, 780] }, { to: [650 + kx - 10, G], hint: [650 + kx, 780] }];
    const J = ffig({ hipY: 720, shY: 500, legs, arms: [{ to: [520, 730] }, { to: [780, 730] }], focus: 'hip' });
    const padX = v.adduct ? 30 : -30;
    return floor + box(470, 735, 360, 40, C.grey) + J.svg + EQ.pad([650 - kx + 35 - padX, 760], [650 - kx + 35 - padX, 830]) + EQ.pad([650 + kx - 35 + padX, 760], [650 + kx - 35 + padX, 830]);
  }
  if (v.kind === 'sideLying') {
    const sh = [420, 860], hip = [635, 860], b = mix(0, -.6, out);
    return floor + scene('', { hip, sh, legs: [{ to: [935, 880], noShoe: true }, { to: polar(hip, 297, b), noShoe: true }], arms: [{ to: [380, 905], hint: [430, 900] }, { to: [600, 830] }], focus: ['leg'] });
  }
  const a = mix(0, .5, out) * (v.adduct ? -1 : 1);
  const foot = polar([684, 617], 297, Math.PI / 2 - (v.adduct ? -.25 + .5 * (1 - p) : a));
  const J = ffig({ hipY: 617, shY: 402, legs: [{ to: [610, G] }, { to: foot, noShoe: false }], arms: [{ to: [470, 470], hint: [520, 420] }, { to: [700, 620] }], focus: 'hip' });
  const anchor = v.adduct ? [1020, 880] : [300, 880];
  return floor + (v.equip === 'band' ? '' : EQ.tower(v.adduct ? 1020 : 300)) + seg([440, 300], [440, G], C.grey, 16) + J.svg + (v.equip === 'band' ? EQ.band([610, 890], J.feet[1]) : EQ.cable(anchor, J.feet[1]));
};
F.monsterWalk = (p) => {
  const lf = mix(540, 430, p), rf = mix(760, 660 + 0 * p, p * .0) + mix(0, -0, p);
  const J = ffig({ cx: mix(650, 590, p), hipY: 670, shY: 465, legs: [{ to: [lf, G], hint: [lf - 60, 790] }, { to: [rf - 60 * p, G], hint: [rf + 40, 790] }], arms: [{ to: [520, 640] }, { to: [700, 640] }], focus: 'hip' });
  return floor + J.svg + EQ.band([lf + 20, 860], [rf - 60 * p - 20, 860]);
};
F.gluteKickback = (p, v) => {
  if (v.kind === 'quadruped') {
    const sh = [450, 700], hip = [665, 700], foot = lerp([790, 870], polar(hip, 296, -.22), p);
    return floor + (v.equip === 'machine' ? EQ.lever([700, 880], foot) : '') + scene('', { hip, sh, legs: [{ to: [815, 885], hint: [665, 860], noShoe: true }, { to: foot, hint: lerp(hip, foot, .5).map((x, i) => i ? x + 60 : x), noShoe: true }], arms: [{ to: [460, G - 5] }, { to: [450, G - 5] }], focus: ['leg'] });
  }
  const hip = STAND_HIP, sh = lean(hip, .35), b = mix(Math.PI / 2, Math.PI / 2 + .62, p), foot = polar(hip, 297, b);
  return floor + (v.equip === 'band' ? '' : EQ.tower(980)) + scene('', { hip, sh, legs: [{ to: [625, G], hint: [700, 770] }, { to: foot, hint: lerp(hip, foot, .5).map((x, i) => i ? x : x + 30) }], arms: [{ to: [900, 520] }, { to: [910, 540] }], focus: ['leg'] }, J =>
    v.equip === 'machine' ? EQ.pad(add(J.feet[1], [-10, -50]), add(J.feet[1], [-10, -110])) + EQ.lever([700, 560], add(J.feet[1], [-10, -80])) : v.equip === 'band' ? EQ.band([700, 900], J.feet[1]) : EQ.cable([980, 880], J.feet[1]));
};
F.hipFlexion = (p, v) => {
  const hip = STAND_HIP, sh = lean(hip, 0), t = mix(Math.PI / 2, .05, p), knee = polar(hip, 150, t), ankle = polar(knee, 150, Math.PI / 2);
  return floor + (v.equip === 'band' ? '' : EQ.tower(330)) + scene('', { hip, sh, legs: [{ to: [625, G], hint: [700, 770] }, { to: ankle, hint: knee }], arms: [{ to: [470, 520] }, { to: [480, 540] }], focus: ['leg'] }, J =>
    v.equip === 'machine' ? EQ.pad(add(J.knees[1], [-10, -30]), add(J.knees[1], [-10, 30])) + EQ.lever([612, 640], J.knees[1]) : v.equip === 'band' ? EQ.band([360, 900], J.feet[1]) : EQ.cable([330, 880], J.feet[1]));
};

// ---- presses / chest ----
function lyingBase(v) {
  const ang = v.angle || 0; // + incline, - decline
  if (v.kind === 'floor') return { hip: [685, 885], sh: [470, 885], legs: [{ to: [820, G], hint: [760, 760] }, { to: [800, G], hint: [760, 760] }], back: '' };
  const hip = ang < 0 ? [650, 700] : [690, 748], sh = polar(hip, L.to, Math.PI + ang);
  const back = EQ.pad(add(hip, [40, 25]), polar(add(hip, [40, 25]), 300, Math.PI + ang)) + seg([hip[0], hip[1] + 30], [hip[0], G], C.grey, 14) + seg([hip[0] - 160, hip[1] + 30], [hip[0] - 160, G], C.grey, 14);
  const legs = ang < 0 ? [{ to: [800, 790], hint: [760, 640], noShoe: true }, { to: [810, 790], hint: [760, 640], noShoe: true }] : [{ to: [835, G], hint: [800, 740] }, { to: [815, G], hint: [800, 740] }];
  return { hip, sh, legs, back: back + (ang < 0 ? EQ.pad([780, 770], [830, 770]) : '') };
}
F.benchPress = (p, v) => {
  if (v.kind === 'machine' || v.kind === 'standingCable' || v.kind === 'band') {
    const standing = v.kind !== 'machine';
    const hip = standing ? STAND_HIP : [530, 690], sh = lean(hip, standing ? .12 : -.05);
    const dirEnd = v.angle > 0 ? [175, -150] : v.angle < 0 ? [200, 110] : [228, 30];
    const hand = lerp(add(sh, [70, 40]), add(sh, dirEnd), p);
    const legs = standing ? [{ to: [700, G], hint: [760, 760] }, { to: [520, G], hint: [600, 760] }] : seatLegs(hip);
    const back = standing ? (v.kind === 'band' ? '' : EQ.tower(320)) : seatBox(hip, true, -.05);
    return floor + back + scene('', { hip, sh, legs, arms: [{ to: add(hand, [10, 0]), hint: add(sh, [40, 120]) }, { to: hand, hint: add(sh, [30, 110]) }], focus: ['arm'] }, J =>
      v.kind === 'machine' ? EQ.lever([780, 230], J.hands[1]) + EQ.handle(J.hands[1]) : v.kind === 'band' ? EQ.band([300, sh[1] + 20], J.hands[1]) + EQ.handle(J.hands[1]) : EQ.cable([320, sh[1] + 10], J.hands[1]) + EQ.handle(J.hands[1]));
  }
  const B = lyingBase(v), sh = B.sh;
  const bottom = v.kind === 'floor' ? add(sh, [45, -110]) : add(sh, [42, -48]);
  const hand = lerp(bottom, add(sh, [18, -232]), p);
  const one = v.single;
  const arms = [one ? { to: add(sh, [60, -40]), hint: add(sh, [20, 60]) } : { to: add(hand, [4, 0]), hint: add(sh, [-20, 50]) }, { to: hand, hint: add(sh, [-10, 50]) }];
  let back = B.back;
  if (v.equip === 'barbell' && v.kind !== 'floor') back += seg([sh[0] - 30, sh[1]], [sh[0] - 30, sh[1] - 260], C.grey, 12) + seg([sh[0] - 30, sh[1] - 230], [sh[0] - 5, sh[1] - 230], C.grey, 10);
  if (v.equip === 'smith') back += EQ.rails(sh[0] + 18);
  if (v.equip === 'cable') back += EQ.tower(300) ;
  return floor + back + scene('', { hip: B.hip, sh, legs: B.legs, arms, focus: ['arm'] }, J => {
    const h = J.hands[1];
    if (v.equip === 'cable') return EQ.cable([300, 880], h) + EQ.handle(h);
    if (v.equip === 'dumbbell' || v.equip === 'kettlebell') return load(v.equip, h);
    return load('barbell', h) + (v.extra === 'band' ? EQ.band(h, [h[0], G]) : v.extra === 'chain' ? EQ.chain(h) : v.extra === 'board' ? box(sh[0] + 10, sh[1] - 70, 60, 30, C.coral) : '');
  });
};
F.pushUp = (p, v) => {
  let Fp = [1000, 905], len = 515, hand, ph0, ph1, back = '', kneel = v.kind === 'knee';
  const sets = {
    std: [[545, 915], .452, .2], knee: [[535, 915], .63, .25], incline: [[686, 735], .89, .62], decline: [[495, 915], .107, -.107], ball: [[495, 915], .2, 0],
  };
  const key = kneel ? 'knee' : v.kind || 'std';
  [hand, ph0, ph1] = sets[key];
  if (kneel) { Fp = [820, 905]; len = 365; }
  if (key === 'decline') { Fp = [1000, 735]; back = EQ.bench(930, 1120, 750); }
  if (key === 'ball') { Fp = [1000, 795]; back = dot([1010, 845], 70, C.light); }
  if (key === 'incline') back = EQ.bench(600, 780, 750);
  const wide = v.grip === 'wide' ? -25 : v.grip === 'close' ? 15 : 0;
  hand = add(hand, [wide, 0]);
  const phi = mix(ph0, ph1, p), sh = add(Fp, mul([-Math.cos(phi), -Math.sin(phi)], len));
  const hip = add(sh, mul(unit(sub(Fp, sh)), L.to));
  const legs = kneel ? [{ to: Fp, hint: lerp(hip, Fp, .5), noShoe: true }, { to: Fp, hint: lerp(hip, Fp, .5), noShoe: true }] : [{ to: Fp, hint: lerp(hip, Fp, .5), toe: add(Fp, [0, 12]) }, { to: Fp, hint: lerp(hip, Fp, .5), toe: add(Fp, [0, 12]) }];
  const hint = add(lerp(sh, hand, .5), [70, -40]);
  return floor + back + scene('', { hip, sh, legs, arms: [{ to: add(hand, [8, 0]), hint }, { to: hand, hint }], focus: ['arm'] }, () =>
    (kneel ? seg(Fp, [970, 880], C.ink, 20) : '') + (v.equip === 'dumbbell' ? EQ.db(add(hand, [0, -6])) : ''));
};
F.dip = (p, v) => {
  if (v.kind === 'bench') {
    const H = [430, 735], sh = lerp([445, 505], [470, 610], p), hip = add(sh, [20, 213]), foot = [v.feetUp ? 850 : 830, v.feetUp ? 735 : G];
    return floor + EQ.bench(330, 470, 750) + (v.feetUp ? EQ.bench(780, 940, 750) : '') + scene('', { hip, sh, legs: [{ to: add(foot, [10, 0]), hint: [700, 660] }, { to: foot, hint: [700, 660] }], arms: [{ to: add(H, [6, 0]), hint: [370, 640] }, { to: H, hint: [370, 640] }], focus: ['arm'] }, () => v.equip === 'plate' ? load('plate', add(hip, [80, -40])) : '');
  }
  if (v.kind === 'machine') {
    const hip = [560, 690], sh = lean(hip, 0), hand = lerp(add(sh, [40, 60]), add(sh, [30, 225]), p);
    return floor + seatBox(hip, true) + scene('', { hip, sh, legs: seatLegs(hip), arms: [{ to: hand, hint: add(sh, [-50, 90]) }, { to: hand, hint: add(sh, [-50, 90]) }], focus: ['arm'] }, J => EQ.lever([820, 600], J.hands[1]) + EQ.handle(J.hands[1], false));
  }
  const a = v.kind === 'chest' ? .35 : .06, H = [620, 560];
  const sh = lerp([612, 330], [580, 445], p), hip = polar(sh, L.to, Math.PI / 2 + a), knee = add(hip, [-70, 130]);
  return floor + seg([480, H[1] + 12], [800, H[1] + 12], C.grey, 14) + seg([520, H[1] + 12], [520, G], C.grey, 12) + seg([760, H[1] + 12], [760, G], C.grey, 12) +
    scene('', { hip, sh, legs: [{ to: add(knee, [-60, 110]), hint: knee, noShoe: true }, { to: add(knee, [-50, 115]), hint: knee, noShoe: true }], arms: [{ to: add(H, [6, 0]), hint: add(sh, [-80, 40]) }, { to: H, hint: add(sh, [-80, 40]) }], focus: ['arm'] });
};
// Machine pec deck / reverse pec deck, TOP VIEW (looking down; the chest faces +y / bottom of the image).
// Arms move in the horizontal plane, so true segment lengths and converging hands are both preserved.
function flyTop(p, reverse) {
  const shY = 520, hw = 70, shL = [650 - hw, shY], shR = [650 + hw, shY], d2r = Math.PI / 180;
  const ua = mix(2, 80, p) * d2r, fa = mix(12, 140, p) * d2r; // angle from straight-sideways toward the front
  let s = '';
  s += reverse ? box(560, shY + 70, 180, 40, C.grey, 12) /* chest pad in front */ : box(545, shY - 92, 210, 44, C.grey, 12) /* backrest */;
  s += `<ellipse cx="650" cy="${shY}" rx="${hw + 30}" ry="46" fill="${C.teal}"/>` + dot([650, shY + 6], 36, C.ink) + seg([650, shY + 30], [650, shY + 54], C.ink, 12);
  for (const sd of [-1, 1]) {
    const sh = sd < 0 ? shL : shR;
    const e = add(sh, [sd * Math.cos(ua) * L.ua, Math.sin(ua) * L.ua]), h = add(e, [sd * Math.cos(fa) * L.fa, Math.sin(fa) * L.fa]);
    const piv = add(sh, [sd * 6, -34]);
    s += seg(piv, h, C.grey, 14) + dot(piv, 12, C.ink);
    s += seg(sh, e, C.ink, 18) + seg(e, h, C.ink, 16) + seg(lerp(sh, e, .2), lerp(sh, e, .8), C.coral, 8) + dot(e, 7, C.bg) + dot(h, 10, C.ink) + seg(add(h, [-16, 0]), add(h, [16, 0]), C.coral, 14);
  }
  return `<g transform="translate(650,560) scale(1.7) translate(-650,-560)">${s + dot(shL, 16, C.coral) + dot(shR, 16, C.coral)}</g>`;
}
F.fly = (p, v) => {
  const k = v.kind;
  if (k === 'machine') return flyTop(p, false);
  if (k === 'lying' || k === 'lyingCable') {
    const shL = [560, 725], shR = [740, 725];
    const lh = lerp([345, 760], [628, 505], p), rh = lerp([955, 760], [672, 505], p);
    let s = floor + box(560, 770, 180, 30, C.grey) + seg([600, 800], [600, G], C.grey, 14) + seg([700, 800], [700, G], C.grey, 14);
    if (v.angle) s += box(575, v.angle > 0 ? 620 : 700, 150, v.angle > 0 ? 150 : 70, C.light);
    s += `<ellipse cx="650" cy="740" rx="118" ry="38" fill="${C.teal}"/>` + dot([650, 690], 30, C.far);
    const arm = (sh, h, side) => { const [e, hh] = ik(sh, h, L.ua, L.fa, add(lerp(sh, h, .5), [side * 40, 40])); return seg(sh, e, C.ink, 18) + seg(e, hh, C.ink, 16) + dot(e, 7, C.bg) + dot(hh, 10) + (k === 'lyingCable' ? EQ.cable([side < 0 ? 250 : 1050, 900], hh) + EQ.handle(hh) : EQ.db(hh, 90)); };
    return s + (v.single ? arm(shR, rh, 1) + seg(shL, [520, 800], C.ink, 18) : arm(shL, lh, -1) + arm(shR, rh, 1));
  }
  const seatedM = k === 'machine';
  const hipY = seatedM ? 700 : 640, shY = hipY - 212;
  const paths = { high: [[410, 310], [632, 640]], low: [[430, 760], [632, 360]], mid: [[365, 450], [636, 480]], machine: [[380, 450], [632, 450]] };
  const [s0, s1] = paths[v.path || (seatedM ? 'machine' : 'mid')];
  const l = lerp(s0, s1, p), r = [1300 - l[0], l[1]];
  const legs = seatedM ? [{ to: [560, G], hint: [520, 760] }, { to: [740, G], hint: [780, 760] }] : [{ to: [600, G] }, { to: [700, G] }];
  const hints = [add(lerp([592, shY], l, .5), [0, 50]), add(lerp([708, shY], r, .5), [0, 50])];
  const J = ffig({ hipY, shY, legs, arms: [v.single ? { to: [600, hipY], hint: [560, shY + 100] } : { to: l, hint: hints[0] }, { to: r, hint: hints[1] }], focus: 'torso' });
  const py = v.path === 'high' ? 260 : v.path === 'low' ? 880 : shY;
  let s = floor + (seatedM ? box(560, hipY + 20, 180, 30, C.grey) + box(600, shY - 40, 100, 270, C.light) : (v.equip === 'band' ? '' : EQ.tower(250) + EQ.tower(1050))) + J.svg;
  J.hands.forEach((h, i) => { if (!h || (v.single && !i)) return; const anc = [i ? 1050 : 250, py];
    s += seatedM ? EQ.lever([i ? 720 : 580, 260], h) + EQ.handle(h) : v.equip === 'band' ? EQ.band(anc, h) : EQ.cable(anc, h) + EQ.handle(h); });
  return s;
};
F.overheadPress = (p, v) => {
  const seated = v.seated, hip = seated ? [580, 700] : STAND_HIP;
  const dip = v.push ? (p < .35 ? Math.sin(p / .35 * Math.PI) * 40 : 0) : 0;
  const hip2 = add(hip, [0, dip]), sh = lean(hip2, -.03);
  const bottom = v.equip === 'machine' ? add(sh, [40, -20]) : add(sh, [36, -22]);
  const hand = lerp(bottom, add(sh, [8, -231]), v.push ? Math.max(0, (p - .2) / .8) : p);
  const legs = seated ? seatLegs(hip) : standLegs(hip2);
  const hint = add(sh, [50, 90]);
  const other = v.single ? { to: add(sh, [20, 180]), hint: add(sh, [60, 110]) } : { to: add(hand, [6, 0]), hint };
  const alt = v.alternate ? { to: lerp(bottom, add(sh, [8, -231]), 1 - p), hint } : other;
  let back = seated ? seatBox(hip, true, -.03) : '';
  if (v.equip === 'smith') back += EQ.rails(hand[0]);
  if (v.equip === 'cable') back += EQ.tower(330);
  return floor + back + scene('', { hip: hip2, sh, legs, arms: [alt, { to: hand, hint }], focus: ['arm'] }, J => {
    const h = J.hands[1];
    if (v.equip === 'machine') return EQ.lever([860, 760], h) + EQ.handle(h, false);
    if (v.equip === 'cable') return EQ.cable([330, 880], h) + EQ.handle(h, false) + (v.single ? '' : EQ.cable([330, 880], J.hands[0]));
    if (v.equip === 'band') return EQ.band([612, G], h) + EQ.handle(h, false);
    if (v.equip === 'kettlebell') return EQ.kb(add(h, [-20, -10])) + (v.single ? '' : '');
    if (v.equip === 'dumbbell') return EQ.db(h, v.arnold ? 90 * (1 - p) : 0) + (v.single ? '' : EQ.db(J.hands[0], v.arnold ? 90 * (1 - p) : 0));
    if (v.equip === 'smith') return '';
    return load('barbell', h);
  });
};
F.lateralRaise = (p, v) => {
  const seated = v.seated, hipY = seated ? 700 : 617, shY = hipY - 212;
  const a = mix(.12, 1.45, p), shL = [592, shY], shR = [708, shY];
  const hl = add(shL, [-232 * Math.sin(a) * (v.scaption ? .85 : 1), 232 * Math.cos(a)]), hr = add(shR, [232 * Math.sin(a) * (v.scaption ? .85 : 1), 232 * Math.cos(a)]);
  const legs = seated ? [{ to: [580, G], hint: [560, 760] }, { to: [720, G], hint: [740, 760] }] : [{ to: [600, G] }, { to: [700, G] }];
  const J = ffig({ hipY, shY, legs, arms: [v.single ? { to: [520, shY + 150], hint: [540, shY + 60] } : { to: hl, hint: add(lerp(shL, hl, .5), [0, -30]) }, { to: hr, hint: add(lerp(shR, hr, .5), [0, -30]) }], focus: 'shoulder' });
  let s = floor + (seated ? box(560, hipY + 20, 180, 30, C.grey) : '') + (v.single && !seated ? seg([440, 330], [440, G], C.grey, 16) : '') + J.svg;
  J.hands.forEach((h, i) => { if (!h || (v.single && !i)) return;
    s += v.equip === 'cable' ? EQ.cable([i ? 560 : 740, 890], h) + EQ.handle(h) : v.equip === 'band' ? EQ.band([i ? 680 : 620, 905], h) : v.equip === 'machine' ? EQ.pad(lerp(i ? shR : shL, h, .3), lerp(i ? shR : shL, h, .55)) : v.equip === 'kettlebell' ? EQ.kb(h) : EQ.db(h, 90); });
  if (v.equip === 'cable') s = EQ.tower(v.single ? 470 : 470) + s;
  return s;
};
F.frontRaise = (p, v) => {
  const hip = v.seated ? [580, 700] : STAND_HIP, sh = lean(hip, 0);
  const top = v.overhead ? -Math.PI / 2 + .15 : -.05, t = mix(Math.PI / 2 - .08, top, p), hand = polar(sh, 230, t);
  const other = v.alternate ? { to: polar(sh, 230, mix(Math.PI / 2 - .08, top, 1 - p)) } : v.single ? { to: add(sh, [-5, 230]) } : { to: add(hand, [6, 0]) };
  return floor + (v.seated ? seatBox(hip, true) : '') + (v.equip === 'cable' ? EQ.tower(330) : '') + scene('', { hip, sh, legs: v.seated ? seatLegs(hip) : standLegs(hip), arms: [other, { to: hand, hint: add(lerp(sh, hand, .5), [0, -20]) }], focus: ['arm'] }, J => {
    const h = J.hands[1];
    if (v.equip === 'cable') return EQ.cable([330, 885], h) + EQ.handle(h, false);
    if (v.equip === 'band') return EQ.band([600, G], h) + EQ.handle(h, false);
    if (v.equip === 'plate') return load('plate', h);
    if (v.equip === 'machine') return EQ.lever(sh, h) + EQ.handle(h, false);
    return load(v.equip || 'dumbbell', h) + (v.alternate ? load(v.equip || 'dumbbell', J.hands[0]) : '');
  });
};
F.rearDelt = (p, v) => {
  if (v.kind === 'machine') return flyTop(1 - p, true);
  // bent-over / prone, front view of torso hinged: arms open laterally
  const prone = v.kind === 'prone';
  const shY = prone ? 640 : 560, a = mix(0, 1.35, p);
  const shL = [592, shY], shR = [708, shY];
  const hl = add(shL, [-230 * Math.sin(a), 230 * Math.cos(a)]), hr = add(shR, [230 * Math.sin(a), 230 * Math.cos(a)]);
  let s = floor + (prone ? box(520, 660, 260, 40, C.grey) + seg([650, 700], [650, G], C.grey, 14) : '');
  s += box(560, shY - 30, 180, 90, C.teal, 30) + dot([650, shY - 20], 30, C.ink);
  if (!prone) s += seg([610, shY + 40], [600, G], C.ink, 22) + seg([690, shY + 40], [700, G], C.ink, 22);
  [[shL, hl, -1], [shR, hr, 1]].forEach(([sh, h, sd], i) => { if (v.single && !i) return; const [e, hh] = ik(sh, h, L.ua, L.fa, add(lerp(sh, h, .5), [0, -30]));
    s += seg(sh, e, C.ink, 18) + seg(e, hh, C.ink, 16) + dot(e, 7, C.bg) + (v.equip === 'cable' ? EQ.cable([sd < 0 ? 790 : 510, 890], hh) + EQ.handle(hh) : v.equip === 'band' ? EQ.band(hh, i ? hl : hr) : EQ.db(hh, 90)); });
  return s + dot(shL, 16, C.coral) + dot(shR, 16, C.coral);
};
F.uprightRow = (p, v) => {
  const hip = STAND_HIP, sh = lean(hip, 0), hand = lerp(add(sh, [22, 222]), add(sh, [30, 40]), p);
  const hint = add(sh, [-10, mix(110, -40, p)]);
  return floor + (v.equip === 'smith' ? EQ.rails(hand[0]) : '') + (v.equip === 'cable' ? EQ.tower(900) : '') + scene('', { hip, sh, legs: standLegs(hip), arms: [v.single ? { to: add(sh, [5, 230]) } : { to: add(hand, [6, 0]), hint }, { to: hand, hint }], focus: ['arm'] }, J => {
    const h = J.hands[1];
    return v.equip === 'cable' ? EQ.cable([900, 885], h) + EQ.handle(h, false) : v.equip === 'band' ? EQ.band([612, G], h) : v.equip === 'smith' ? '' : load(v.equip || 'barbell', h);
  });
};
F.shrug = (p, v) => {
  const up = 30 * p, shY = 405 - up;
  const shL = [592, shY], shR = [708, shY];
  const J = ffig({ hipY: 617, shY: 405, shPts: [shL, shR], head: [650, 333], legs: [{ to: [600, G] }, { to: [700, G] }], arms: [{ to: add(shL, [-12, 231]) }, { to: add(shR, [12, 231]) }], focus: 'shoulder' });
  let s = floor + (v.equip === 'smith' ? EQ.rails(650) : '') + J.svg;
  if (v.equip === 'dumbbell' || v.equip === 'kettlebell') s += load(v.equip, J.hands[0], { rot: 90 }) + load(v.equip, J.hands[1], { rot: 90 });
  else if (v.equip === 'cable') s = EQ.tower(330) + EQ.tower(970) + s + EQ.cable([330, 890], J.hands[0]) + EQ.cable([970, 890], J.hands[1]);
  else if (v.equip === 'machine') s += EQ.pad(add(shL, [-30, -20]), add(shR, [30, -20]));
  else s += seg([J.hands[0][0] - 120, J.hands[0][1]], [J.hands[1][0] + 120, J.hands[1][1]], C.ink, 12) + EQ.plate([J.hands[0][0] - 120, J.hands[0][1]], 40) + EQ.plate([J.hands[1][0] + 120, J.hands[1][1]], 40);
  return s;
};

// ---- pulls ----
F.pulldown = (p, v) => {
  const gw = { wide: 190, close: 55, neutral: 60, std: 140 }[v.grip || 'std'];
  const shY = 450, y = mix(255, 455, p);
  const l = [650 - gw, y], r = [650 + gw, y];
  const hint = i => [i ? 650 + gw + 70 : 650 - gw - 70, mix(260, 560, p)];
  const J = ffig({ hipY: 660, shY, legs: [{ to: [560, G], hint: [520, 760] }, { to: [740, G], hint: [780, 760] }], arms: [v.single ? { to: [600, 640] } : { to: l, hint: hint(0) }, { to: r, hint: hint(1) }], focus: 'shoulder' });
  const hs = J.hands, bar = v.single ? EQ.handle(hs[1]) : seg(add(hs[0], [-30, 0]), add(hs[1], [30, 0]), C.ink, 12);
  return floor + box(560, 680, 180, 30, C.grey) + EQ.pad([570, 640], [730, 640]) + (v.equip === 'band' ? EQ.band([650, 190], v.single ? hs[1] : lerp(hs[0], hs[1], .5)) : EQ.cable([650, 190], v.single ? hs[1] : lerp(hs[0], hs[1], .5))) + J.svg + bar;
};
F.pullUp = (p, v) => {
  const gw = v.grip === 'close' ? 70 : v.grip === 'wide' ? 185 : 130;
  const range = v.kind === 'scapular' ? 28 : 150, shY = 445 - range * p, hipY = shY + 212;
  const legs = [{ to: [610, hipY + 290], hint: [560, hipY + 160], noShoe: true }, { to: [690, hipY + 290], hint: [740, hipY + 160], noShoe: true }];
  const J = ffig({ hipY, shY, legs, arms: [{ to: [650 - gw, 212], hint: [650 - gw - 80, shY - 40] }, { to: [650 + gw, 212], hint: [650 + gw + 80, shY - 40] }], focus: 'shoulder' });
  let s = floor + seg([380, 210], [920, 210], C.ink, 12) + seg([400, 200], [400, G], C.grey, 14) + seg([900, 200], [900, G], C.grey, 14);
  if (v.kind === 'assisted') s += EQ.pad([560, hipY + 160], [740, hipY + 160]) + EQ.lever([980, 860], [740, hipY + 160]);
  s += J.svg;
  if (v.kind === 'band') s += EQ.band([650, 212], [650, hipY + 280]);
  if (v.weighted) s += EQ.bigPlate([650, hipY + 70]);
  return s;
};
F.invertedRow = (p, v) => {
  const Fp = [1000, 905], phi = mix(.064, .41, p), sh = add(Fp, mul([-Math.cos(phi), -Math.sin(phi)], 515)), hip = add(sh, mul(unit(sub(Fp, sh)), L.to));
  const H = v.straps ? [500, mix(680, 700, p)] : [490, 640];
  const back = v.straps ? EQ.band([520, 180], H) : seg([380, 640], [600, 640], C.ink, 12) + seg([400, 640], [400, G], C.grey, 14);
  return floor + back + scene('', { hip, sh, legs: [{ to: Fp, hint: lerp(hip, Fp, .5) }, { to: Fp, hint: lerp(hip, Fp, .5) }], arms: [{ to: H, hint: add(sh, [80, -20]) }, { to: H, hint: add(sh, [80, -20]) }], focus: ['arm'] });
};
F.row = (p, v) => {
  const k = v.kind;
  if (k === 'seated' || k === 'high' || k === 'machineChest') {
    const hip = [560, 770], sh = lean(hip, k === 'machineChest' ? .12 : 0);
    const start = k === 'high' ? add(sh, [165, -150]) : add(sh, [226, 50]), end = k === 'high' ? add(sh, [40, 60]) : add(sh, [40, 150]);
    const hand = lerp(start, end, p), hint = add(sh, [mix(100, -70, p), mix(60, 120, p)]);
    let back = EQ.bench(470, 650, 792) + box(820, 820, 30, 95, C.grey);
    if (k === 'machineChest') back += EQ.pad(add(sh, [55, 10]), add(sh, [55, 150]));
    if (v.equip === 'cable') back += EQ.tower(1000);
    return floor + back + scene('', { hip, sh, legs: [{ to: [840, 850], hint: [720, 720] }, { to: [830, 860], hint: [720, 720] }], arms: [v.single ? { to: add(sh, [40, 200]) } : { to: add(hand, [6, 0]), hint }, { to: hand, hint }], focus: ['arm'] }, J => {
      const h = J.hands[1];
      return v.equip === 'cable' ? EQ.cable(k === 'high' ? [1000, 250] : [1000, 770], h) + EQ.handle(h) : v.equip === 'band' ? EQ.band([1050, k === 'high' ? 250 : 780], h) + EQ.handle(h) : EQ.lever(k === 'high' ? [900, 230] : [900, 880], h) + EQ.handle(h);
    });
  }
  if (k === 'chestSupported') {
    const hip = [520, 690], sh = lean(hip, .95), hand = lerp(add(sh, [5, 230]), add(sh, [-60, 70]), p), hint = add(sh, [-60, mix(110, -10, p)]);
    return floor + EQ.pad(add(hip, [40, 20]), add(lean(add(hip, [40, 20]), .95, 300), [0, 30])) + seg([600, 720], [600, G], C.grey, 14) +
      scene('', { hip, sh, legs: [{ to: [440, G], hint: [560, 820] }, { to: [450, G], hint: [560, 820] }], arms: [{ to: add(hand, [6, 0]), hint }, { to: hand, hint }], focus: ['arm'] }, J => load(v.equip === 'barbell' ? 'barbell' : v.equip === 'kettlebell' ? 'kettlebell' : 'dumbbell', J.hands[1]));
  }
  if (k === 'oneArm') {
    const hip = [560, 615], sh = [775, 600];
    const hand = lerp(add(sh, [5, 230]), add(sh, [-90, 60]), p), hint = add(sh, [-60, mix(110, -30, p)]);
    return floor + EQ.bench(400, 880, 772) + scene('', { hip, sh, legs: [{ to: [430, 758], hint: [580, 758], noShoe: true }, { to: [520, 912], hint: [600, 760] }], arms: [{ to: [835, 755], hint: [820, 650] }, { to: hand, hint }], focus: ['arm'] }, J => load(v.equip === 'kettlebell' ? 'kettlebell' : 'dumbbell', J.hands[1]));
  }
  // bent-over
  const hip = [540, 655], sh = lean(hip, 1.15), T = add(lerp(sh, hip, .55), [0, 40]);
  const hand = lerp(add(sh, [4, 230]), T, p), hint = add(T, [0, -60]);
  let back = '';
  if (v.equip === 'smith') back += EQ.rails(hand[0]);
  return floor + back + scene('', { hip, sh, legs: standLegs(hip, { nearFoot: [612, G], farFoot: [635, G] }), arms: [v.single ? { to: [600, 790], hint: [720, 700] } : { to: add(hand, [6, 0]), hint }, { to: hand, hint }], focus: ['arm'] }, J => {
    const h = J.hands[1];
    if (v.tbar) return seg([230, 905], h, C.ink, 12) + EQ.plate(add(h, [30, 10]), 44) + dot([230, 905], 14, C.grey);
    if (v.equip === 'dumbbell' || v.equip === 'kettlebell') return load(v.equip, h) + (v.single ? '' : load(v.equip, J.hands[0]));
    if (v.equip === 'smith') return '';
    if (v.equip === 'cable') return EQ.cable([960, 880], h) + EQ.handle(h);
    return load('barbell', h, { r: Math.min(46, G - h[1]) });
  });
};
F.pullover = (p, v) => {
  if (v.kind === 'machine') {
    const hip = [560, 700], sh = lean(hip, -.05), t = mix(-Math.PI / 2 - .5, .9, p), el = polar(sh, L.ua, t), hand = polar(el, L.fa, t - 1.2);
    return floor + seatBox(hip, true, -.05) + scene('', { hip, sh, legs: seatLegs(hip), arms: [{ to: hand, hint: el }, { to: hand, hint: el }], focus: ['arm'] }, J => EQ.pad(lerp(sh, J.elbows[1], .6), add(J.elbows[1], [0, 0])) + EQ.lever(add(sh, [0, 0]), J.elbows[1]));
  }
  const B = lyingBase({}), sh = B.sh;
  const t = mix(Math.PI + .25, 3 * Math.PI / 2 + .1, p), r = v.bent ? 170 : 230, hand = polar(sh, r, t);
  return floor + B.back + scene('', { hip: B.hip, sh, legs: B.legs, arms: [{ to: hand, hint: polar(sh, 130, t + .5) }, { to: hand, hint: polar(sh, 130, t + .5) }], focus: ['torso', 'arm'] }, J => v.equip === 'barbell' ? load('barbell', J.hands[1]) : EQ.db(J.hands[1], 90));
};
F.straightArm = (p, v) => {
  const hip = [590, 620], sh = lean(hip, .3), t = mix(-.55, 1.35, p), hand = polar(sh, 230, t);
  return floor + (v.equip === 'band' ? '' : EQ.tower(1000)) + scene('', { hip, sh, legs: standLegs(hip), arms: [{ to: add(hand, [4, 0]) }, { to: hand, hint: add(lerp(sh, hand, .5), [0, -20]) }], focus: ['arm'] }, J => (v.equip === 'band' ? EQ.band([1000, 260], J.hands[1]) : EQ.cable([1000, 240], J.hands[1])) + (v.rope ? seg(J.hands[1], add(J.hands[1], [0, 30]), C.coral, 10) : EQ.handle(J.hands[1])));
};
F.facePull = (p, v) => {
  const hip = STAND_HIP, sh = lean(hip, -.04), hand = lerp(add(sh, [225, -20]), add(sh, [20, -70]), p), hint = add(sh, [mix(110, 40, p), mix(0, -10, p) + 10]);
  return floor + (v.equip === 'band' ? '' : EQ.tower(1000)) + scene('', { hip, sh, legs: standLegs(hip), arms: [{ to: add(hand, [5, 0]), hint }, { to: hand, hint }], focus: ['arm'] }, J => (v.equip === 'band' ? EQ.band([1000, 330], J.hands[1]) : EQ.cable([1000, 330], J.hands[1])) + seg(J.hands[1], add(J.hands[1], [0, 28]), C.coral, 10));
};
F.pullApart = (p) => {
  const J = ffig({ hipY: 617, shY: 405, legs: [{ to: [600, G] }, { to: [700, G] }], arms: [{ to: [mix(600, 430, p), 420] }, { to: [mix(700, 870, p), 420] }], focus: 'shoulder' });
  return floor + J.svg + EQ.band(J.hands[0], J.hands[1]);
};
F.rotation = (p, v) => {
  // top view: elbow at side, forearm rotates
  const internal = v.internal, a0 = internal ? -1.4 : -.05, a1 = internal ? -.05 : -1.4;
  const c = [650, 600], shR = [745, 600], el = [770, 640];
  const fa = mix(a0, a1, p) - Math.PI / 2 + .1, hand = polar(el, L.fa, fa + Math.PI);
  let s = `<ellipse cx="650" cy="600" rx="107" ry="44" fill="${C.teal}"/>` + dot(c, 36, C.ink) + seg(shR, el, C.ink, 18) + seg(el, hand, C.ink, 16) + dot(hand, 10) + dot(el, 14, C.coral);
  s += seg([500, 625], [560, 640], C.ink, 18);
  s += v.equip === 'band' ? EQ.band(internal ? [1100, hand[1]] : [300, hand[1]], hand) : v.equip === 'cable' ? EQ.cable(internal ? [1100, 430] : [300, 430], hand) + EQ.handle(hand) : EQ.db(hand);
  return box(200, 300, 1000, 600, '#EEE8DC', 30) + s + seg([960, 330], [960, 380], C.grey, 6) + `<path d="M945 345 L960 325 L975 345" fill="none" stroke="${C.grey}" stroke-width="6"/>`;
};

// ---- arms ----
F.curl = (p, v) => {
  const k = v.kind || 'standing';
  let hip, sh, el, a0 = 1.45, a1 = -1.2, back = '', legs, other;
  if (k === 'preacher') { hip = [560, 700]; sh = lean(hip, .25); el = add(sh, [95, 72]); a0 = .55; a1 = -1.55; back = seatBox(hip, false) + EQ.pad(add(sh, [20, 40]), add(el, [30, 20])); legs = seatLegs(hip); }
  else if (k === 'incline') { hip = [600, 700]; sh = lean(hip, -.45); el = add(sh, [0, 120]); a0 = Math.PI / 2; a1 = -.85; back = EQ.bench(520, 700, 722) + EQ.pad([600, 710], lean([600, 710], -.45, 280)); legs = seatLegs(hip); }
  else if (k === 'concentration') { hip = [560, 720]; sh = lean(hip, .7); el = add(sh, [40, 112]); a0 = 1.4; a1 = -1.3; back = EQ.bench(470, 640, 742); legs = seatLegs(hip, [760, G]); }
  else if (k === 'spider') { hip = [520, 690]; sh = lean(hip, .95); el = add(sh, [0, 120]); a0 = Math.PI / 2; a1 = -.55; back = EQ.pad(add(hip, [40, 20]), add(lean(add(hip, [40, 20]), .95, 300), [0, 30])); legs = [{ to: [440, G], hint: [560, 820] }, { to: [450, G], hint: [560, 820] }]; }
  else if (k === 'drag') { hip = STAND_HIP; sh = lean(hip, 0); legs = standLegs(hip); }
  else { hip = v.seated ? [600, 700] : STAND_HIP; sh = lean(hip, 0); el = add(sh, [6, 120]); legs = v.seated ? seatLegs(hip) : standLegs(hip); if (v.seated) back = seatBox(hip, true); }
  let hand, nearArm;
  if (k === 'drag') { hand = lerp(add(sh, [14, 230]), add(sh, [30, 70]), p); nearArm = { to: hand, hint: add(sh, [-60, mix(120, 70, p)]) }; }
  else { const a = mix(a0, a1, p); hand = polar(el, L.fa, a); nearArm = { to: hand, hint: el }; }
  const alt = v.alternate ? (k === 'drag' ? null : polar(el, L.fa, mix(a0, a1, 1 - p))) : null;
  other = v.single || k === 'concentration' ? (k === 'concentration' ? { to: add(hip, [110, -10]) } : { to: add(sh, [-4, 230]) }) : alt ? { to: alt, hint: el } : { to: add(hand, [8, 0]), hint: el ? add(el, [8, 0]) : undefined };
  if (v.equip === 'cable') back += EQ.tower(k === 'overhead' ? 1000 : 960);
  return floor + back + scene('', { hip, sh, legs, arms: [other, nearArm], focus: ['arm'] }, J => {
    const h = J.hands[1], rot = v.grip === 'hammer' ? 90 : v.grip === 'zottman' ? 90 * (1 - p) : 0;
    if (v.equip === 'cable') return EQ.cable([960, 885], h) + (v.grip === 'hammer' ? seg(h, add(h, [0, 30]), C.coral, 10) : EQ.handle(h));
    if (v.equip === 'band') return EQ.band([612, G], h) + EQ.handle(h);
    if (v.equip === 'machine') return EQ.lever(J.elbows[1], h) + EQ.handle(h);
    if (v.equip === 'barbell' || v.equip === 'ez') return load('barbell', h);
    if (v.equip === 'plate') return load('plate', h);
    return load(v.equip === 'kettlebell' ? 'kettlebell' : 'dumbbell', h, { rot }) + (v.alternate && J.hands[0] ? load('dumbbell', J.hands[0], { rot }) : '');
  });
};
F.curlHighCable = (p) => {
  const shL = [592, 420], shR = [708, 420], elL = [472, 420], elR = [828, 420], a = mix(0, 1.9, p);
  const hl = polar(elL, L.fa, Math.PI + a), hr = polar(elR, L.fa, -a);
  const J = ffig({ hipY: 632, shY: 420, legs: [{ to: [600, G] }, { to: [700, G] }], arms: [{ to: hl, hint: elL }, { to: hr, hint: elR }], focus: 'shoulder' });
  return floor + EQ.tower(250) + EQ.tower(1050) + J.svg + EQ.cable([250, 300], J.hands[0]) + EQ.cable([1050, 300], J.hands[1]);
};
F.wristCurl = (p, v) => {
  const hip = [540, 720], sh = lean(hip, .75), wrist = [760, 700], el = [650, 700];
  const r = v.palmsDown ? mix(.9, -.6, p) : mix(.9, -.8, p) * 1, hand = polar(wrist, 46, r * (v.palmsDown ? -1 : 1) + (v.palmsDown ? 0 : 0));
  const hh = polar(wrist, 46, v.palmsDown ? mix(.9, -.55, p) : mix(.9, -.75, p));
  return floor + EQ.bench(470, 800, 742) + scene('', { hip, sh, legs: seatLegs(hip, [800, G]), arms: [null, { to: el, hint: add(sh, [0, 100]) }], focus: [] }, () =>
    seg(el, wrist, C.ink, 16) + seg(wrist, hh, C.coral, 14) + dot(wrist, 8, C.bg) + (v.equip === 'cable' ? EQ.cable([980, 890], hh) + EQ.handle(hh) : v.equip === 'barbell' ? load('barbell', hh, { r: 34 }) : EQ.db(hh, 90)) + (void hand, ''));
};
F.pushdown = (p, v) => {
  const hip = STAND_HIP, sh = lean(hip, .1), el = add(sh, [8, 120]), a = mix(-1.25, Math.PI / 2 - .05, p), hand = polar(el, L.fa, a);
  return floor + (v.equip === 'band' ? '' : EQ.tower(900)) + scene('', { hip, sh, legs: standLegs(hip), arms: [v.single ? { to: add(sh, [-10, 230]) } : { to: add(hand, [6, 0]), hint: el }, { to: hand, hint: el }], focus: ['arm'] }, J => {
    const h = J.hands[1], top = [900, 230];
    const att = v.attach === 'rope' ? seg(h, add(h, [0, 34]), C.coral, 10) : v.attach === 'v' ? seg(add(h, [-12, -20]), add(h, [12, 10]), C.coral, 12) : EQ.handle(h, false);
    return (v.equip === 'band' ? EQ.band(top, h) : EQ.cable(top, h)) + att;
  });
};
F.overheadExt = (p, v) => {
  const kneel = v.kneeling, seated = v.seated;
  const hip = kneel ? [612, 690] : seated ? [600, 700] : STAND_HIP, sh = lean(hip, v.equip === 'cable' ? .3 : 0);
  const ua = v.equip === 'cable' ? -1.25 : -1.42, el = polar(sh, L.ua, ua), a = mix(ua + 2.85, ua + .05, p), hand = polar(el, L.fa, a);
  const legs = kneel ? [{ to: [460, 905], hint: [620, 850], noShoe: true }, { to: [460, 905], hint: [620, 850], noShoe: true }] : seated ? seatLegs(hip) : v.equip === 'cable' ? [{ to: [480, G], hint: [560, 770] }, { to: [720, G], hint: [800, 760] }] : standLegs(hip);
  return floor + (seated ? seatBox(hip, true) : '') + (v.equip === 'cable' ? EQ.tower(330) : '') + scene('', { hip, sh, legs, arms: [v.single ? { to: add(sh, [-4, 230]) } : { to: add(hand, [6, 0]), hint: el }, { to: hand, hint: el }], focus: ['arm'] }, J => {
    const h = J.hands[1];
    if (v.equip === 'cable') return EQ.cable([330, kneel ? 860 : 880], h) + seg(h, add(h, [0, 26]), C.coral, 10);
    if (v.equip === 'band') return EQ.band([480, G], h);
    if (v.equip === 'barbell' || v.equip === 'ez') return load('barbell', h);
    if (v.equip === 'kettlebell') return EQ.kb(h);
    if (v.equip === 'towel') return seg(h, [460, 905], C.band, 8);
    return EQ.db(h, 90);
  });
};
F.lyingExt = (p, v) => {
  const B = lyingBase({ angle: v.angle || 0 }), sh = B.sh, ua = -Math.PI / 2 - .25 + (v.angle || 0) * .5, el = polar(sh, L.ua, ua);
  const a = mix(ua + Math.PI - .7, ua + 2 * Math.PI - .05, p), hand = polar(el, L.fa, a);
  return floor + B.back + (v.equip === 'cable' ? EQ.tower(250) : '') + scene('', { hip: B.hip, sh, legs: B.legs, arms: [v.single ? { to: add(sh, [40, 30]) } : { to: add(hand, [5, 0]), hint: el }, { to: hand, hint: el }], focus: ['arm'] }, J => {
    const h = J.hands[1];
    return v.equip === 'cable' ? EQ.cable([250, 880], h) + EQ.handle(h) : v.equip === 'band' ? EQ.band([250, 880], h) : v.equip === 'dumbbell' ? EQ.db(h, 90) : load('barbell', h);
  });
};
F.tricepsKickback = (p, v) => {
  const seated = v.seated, hip = seated ? [560, 720] : [550, 640], sh = lean(hip, seated ? .9 : 1.2);
  const ub = unit(sub(hip, sh)), el = add(sh, mul(ub, L.ua)), a0 = Math.PI / 2, a1 = Math.atan2(ub[1], ub[0]) + .05;
  const hand = polar(el, L.fa, mix(a0, a1, p));
  const legs = seated ? seatLegs(hip, [740, G]) : standLegs(hip, { nearFoot: [600, G], farFoot: [630, G] });
  return floor + (seated ? EQ.bench(470, 650, 742) : '') + scene('', { hip, sh, legs, arms: [v.two ? { to: add(hand, [5, 0]), hint: el } : { to: add(sh, [120, 120]), hint: add(sh, [80, 60]) }, { to: hand, hint: el }], focus: ['arm'] }, J => v.equip === 'cable' ? EQ.cable([1000, 880], J.hands[1]) + EQ.handle(J.hands[1]) : EQ.db(J.hands[1], 90));
};
F.padTricepsExt = (p) => {
  const hip = [560, 700], sh = lean(hip, .05), el = add(sh, [100, 75]), a = mix(-1.3, .55, p), hand = polar(el, L.fa, a);
  return floor + seatBox(hip, true) + scene('', { hip, sh, legs: seatLegs(hip), arms: [{ to: add(hand, [5, 0]), hint: el }, { to: hand, hint: el }], focus: ['arm'] }, J => EQ.pad(add(sh, [20, 40]), add(el, [10, 25])) + EQ.lever(el, J.hands[1]) + EQ.handle(J.hands[1]));
};

// ---- core ----
const supine = (hip, a, len = L.to) => polar(hip, len, a);
F.crunch = (p, v) => {
  const dec = v.decline, hip = dec ? [700, 760] : [700, 890], base = dec ? Math.PI - .35 : Math.PI;
  const lift = v.situp ? 1.25 : .55, a = base + mix(0, lift, p), sh = supine(hip, a);
  const legs = dec ? [{ to: [860, 680], hint: [820, 800], noShoe: true }, { to: [870, 680], hint: [820, 800], noShoe: true }] : [{ to: [880, G], hint: [800, 760] }, { to: [870, G], hint: [800, 760] }];
  const head = add(sh, mul(unit(sub(sh, hip)), L.neck));
  const hand = v.reach ? polar(sh, 230, a - Math.PI + .3) : add(head, [10, 14]);
  let back = dec ? EQ.pad([380, 870], [800, 720]) + seg([780, 740], [780, G], C.grey, 14) + EQ.pad([840, 700], [880, 700]) : '';
  if (v.ball) back += dot([600, 850], 75, C.light);
  return floor + back + scene('', { hip, sh, legs, arms: [{ to: hand, hint: add(sh, [40, -60]) }, { to: hand, hint: add(sh, [40, -60]) }], focus: ['torso'] }, J => v.equip === 'plate' ? load('plate', add(sh, [40, -10])) : '');
};
F.jackknife = (p) => {
  const hip = [700, 890], a = Math.PI + mix(0, .85, p), sh = supine(hip, a), b = mix(0, .85, p), foot = polar(hip, 297, -b);
  return floor + scene('', { hip, sh, legs: [{ to: foot, noShoe: true }, { to: foot, noShoe: true }], arms: [{ to: polar(sh, 230, a + Math.PI * 0 - Math.PI + .2 + p * .6) }, { to: polar(sh, 230, a - Math.PI + .2 + p * .6) }], focus: ['torso'] });
};
F.reverseCrunch = (p, v) => {
  if (v.kind === 'seated') {
    const hip = [600, 740], sh = polar(hip, L.to, -Math.PI / 2 - .55), foot = lerp([890, 720], [720, 610], p);
    return floor + EQ.bench(450, 660, 762) + scene('', { hip, sh, legs: [{ to: foot, hint: add(hip, [100, -100]), noShoe: true }, { to: foot, hint: add(hip, [100, -100]), noShoe: true }], arms: [{ to: [470, 745] }, { to: [480, 745] }], focus: ['torso'] });
  }
  const sh = [470, 890], hip = add([685, 890], [0, -22 * p]), k = mix(-1.0, -2.2, p), knee = polar(hip, 150, k), ankle = polar(knee, 150, k + 1.5);
  return floor + (v.equip === 'cable' ? EQ.tower(1100) : '') + scene('', { hip, sh, legs: [{ to: ankle, hint: knee, noShoe: true }, { to: ankle, hint: knee, noShoe: true }], arms: [{ to: [520, 750], hint: [430, 800] }, { to: [530, 750], hint: [430, 800] }], focus: ['torso'] }, J => v.equip === 'cable' ? EQ.cable([1100, 880], J.feet[1]) : '');
};
F.legRaiseLying = (p, v) => {
  const bench = v.bench, y = bench ? 740 : 890, sh = [440, y], hip = [655, y], b = mix(bench ? -.2 : .04, 1.45, p);
  return floor + (bench ? EQ.bench(320, 680, 762) : '') + scene('', { hip, sh, legs: [{ to: polar(hip, 297, -b + .02), noShoe: true }, { to: polar(hip, 297, -b), noShoe: true }], arms: [{ to: [400, y - 30], hint: [380, y + 40] }, { to: [410, y - 30], hint: [380, y + 40] }], focus: ['torso'] });
};
F.flutterKick = (p) => {
  const sh = [440, 890], hip = [655, 890], a = mix(.12, .5, p), b = mix(.5, .12, p);
  return floor + scene('', { hip, sh, legs: [{ to: polar(hip, 297, -b), noShoe: true }, { to: polar(hip, 297, -a), noShoe: true }], arms: [{ to: [640, 905] }, { to: [650, 905] }], focus: ['torso'] });
};
F.hangingRaise = (p, v) => {
  const sh = [600, 445], hip = [600, 660], chair = v.kind === 'chair';
  const t = mix(Math.PI / 2, v.knees ? -.15 : (v.pike ? -1.1 : .05), p);
  const legT = v.knees ? [polar(polar(hip, 150, t), 150, Math.PI / 2), polar(hip, 150, t)] : [polar(hip, 297, t), null];
  const arms = chair ? [{ to: [690, 440], hint: [620, 560] }, { to: [700, 440], hint: [620, 560] }] : [{ to: [600, 212] }, { to: [600, 212] }];
  return floor + (chair ? EQ.pad([520, 300], [520, 720]) + EQ.pad([620, 465], [720, 465]) + seg([480, 720], [480, G], C.grey, 14) : seg([420, 210], [780, 210], C.ink, 12) + seg([440, 200], [440, G], C.grey, 14)) +
    scene('', { hip, sh, legs: [{ to: legT[0], hint: legT[1] || undefined, noShoe: true }, { to: legT[0], hint: legT[1] || undefined, noShoe: true }], arms, focus: ['torso'] });
};
F.cableCrunch = (p, v) => {
  const standing = v.kind === 'standing', seated = v.kind === 'seated';
  const hip = standing ? STAND_HIP : seated ? [560, 720] : [620, 755];
  const a = mix(standing ? .15 : .3, standing ? 1.1 : 1.3, p), sh = lean(hip, a), head = add(sh, mul(unit(sub(sh, hip)), L.neck)), hand = add(head, [-6, 22]);
  const legs = standing ? standLegs(hip) : seated ? seatLegs(hip) : [{ to: [470, 905], hint: [620, 905], noShoe: true }, { to: [470, 905], hint: [620, 905], noShoe: true }];
  const anchor = seated ? [960, 600] : [960, 220];
  return floor + EQ.tower(960) + (seated ? EQ.bench(470, 650, 742) : '') + scene('', { hip, sh, legs, arms: [{ to: hand, hint: add(sh, [60, 90]) }, { to: hand, hint: add(sh, [60, 90]) }], focus: ['torso'] }, J => EQ.cable(anchor, J.hands[1]) + seg(J.hands[1], add(J.hands[1], [0, 26]), C.coral, 10));
};
F.machineCrunch = (p, v) => {
  const hip = [560, 700], a = mix(-.05, .8, p), sh = lean(hip, a), h = add(sh, [40, -10]);
  return floor + seatBox(hip, false) + scene('', { hip, sh, legs: seatLegs(hip), arms: [{ to: h, hint: add(sh, [80, 80]) }, { to: h, hint: add(sh, [80, 80]) }], focus: ['torso'] }, J => EQ.pad(add(sh, [35, -10]), add(sh, [35, 60])) + EQ.lever([560, 300], J.hands[1]) + (v.oblique ? ring(sh, 30, C.coral, 4) : ''));
};
F.plank = (p, v) => {
  // entry: knees + forearms down -> lift knees into a straight plank hold
  const Fp = [1015, 900], elbow = [520, 880], hand = [635, 900];
  const kneeH = [800, 900], q = p;
  const sh = [520, 760];
  const hip = lerp([700, 840], add(sh, mul(unit(sub(Fp, sh)), L.to)), q);
  const foot = Fp;
  const kneeHint = lerp([790, 905], lerp(hip, foot, .5), q);
  return floor + scene('', { hip, sh, legs: [{ to: foot, hint: kneeHint, toe: add(foot, [0, 12]) }, { to: foot, hint: kneeHint, toe: add(foot, [0, 12]) }], arms: [{ to: hand, hint: elbow }, { to: add(hand, [10, 0]), hint: elbow }], focus: ['torso'] }, () => q < .99 ? '' : '') + (void kneeH, '');
};
F.sidePlank = (p) => {
  // Frontal view of a side plank (camera faces the chest): bottom upper arm vertical with the forearm
  // pointing at the camera (drawn foreshortened), feet stacked, hips rise from the floor into one straight line,
  // top arm reaches to the ceiling. Distinct from the prone forearm plank silhouette.
  const elbow = [480, 893], sh = [480, 773], feet = [1010, 893];
  const line = unit(sub(feet, sh)), hipHold = add(sh, mul(line, L.to)), hip = lerp([690, 885], hipHold, p);
  const legDir = unit(sub(feet, hip)), top = add(hip, mul(legDir, 296)), bottom = add(top, [0, 0]);
  const head = add(sh, mul(unit(sub(sh, hip)), L.neck));
  const support = seg(sh, elbow, C.far, 18) + `<ellipse cx="${r1(elbow[0])}" cy="${r1(elbow[1] + 4)}" rx="22" ry="12" fill="${C.far}"/>`;
  return floor + support + scene('', { hip, sh, head, legs: [{ to: add(bottom, [0, 4]), hint: lerp(hip, bottom, .5), toe: add(bottom, [10, 20]) }, { to: add(top, [0, -22]), hint: lerp(hip, top, .5), toe: add(top, [10, -2]) }], arms: [null, { to: polar(sh, 233, mix(-.3, -Math.PI / 2, p)), hint: add(sh, [40, -110]) }], focus: ['torso'] });
};
F.deadBug = (p) => {
  const sh = [470, 890], hip = [685, 890];
  const nearHand = lerp([470, 658], [250, 845], p), farFoot = lerp([835, 740], [980, 860], p);
  return floor + scene('', { hip, sh, legs: [{ to: farFoot, hint: [700, 740], noShoe: true }, { to: [835, 740], hint: [690, 740], noShoe: true }], arms: [{ to: [475, 658] }, { to: nearHand, hint: lerp(sh, nearHand, .5) }], focus: ['torso'] });
};
F.birdDog = (p) => {
  const sh = [450, 700], hip = [665, 700];
  return floor + scene('', { hip, sh, legs: [{ to: [815, 885], hint: [665, 860], noShoe: true }, { to: lerp([815, 880], polar(hip, 297, -.02), p), hint: lerp([665, 860], polar(hip, 150, -.02), p), noShoe: true }], arms: [{ to: [455, G - 5] }, { to: lerp([445, G - 5], polar(sh, 232, Math.PI + .03), p), hint: lerp(sh, polar(sh, 120, Math.PI / 2 + .3), 1) }], focus: ['torso'] });
};
F.mountainClimber = (p) => {
  const sh = [540, 680], hand = [545, 915], Fp = [1000, 905], hip = add(sh, mul(unit(sub(Fp, sh)), L.to));
  const near = lerp(Fp, [700, 870], p), far = lerp([700, 870], Fp, p);
  return floor + scene('', { hip, sh, legs: [{ to: far, hint: [mix(700, 870, p), 800] }, { to: near, hint: [mix(870, 700, p), 800] }], arms: [{ to: add(hand, [6, 0]) }, { to: hand }], focus: ['torso'] });
};
F.rollout = (p, v) => {
  const knee = v.standing ? null : [760, 905];
  const t = mix(-1.65, -2.6, p), hip = v.standing ? lerp([612, 617], [600, 700], p) : polar(knee, L.th, t), wheel = [mix(600, 210, p), 880];
  const [sh, hand] = ik(hip, wheel, L.to, ARM, add(hip, [-100, -150]));
  const legs = v.standing ? [{ to: [620, G], hint: [690, 760] }, { to: [610, G], hint: [690, 760] }] : [{ to: [910, 900], hint: knee, noShoe: true }, { to: [910, 905], hint: knee, noShoe: true }];
  return floor + scene('', { hip, sh, legs, arms: [{ to: hand, hint: add(sh, [0, -40]) }, { to: hand, hint: add(sh, [0, -40]) }], focus: ['torso'] }, () => v.equip === 'barbell' ? EQ.plate([wheel[0], 870], 42) : ring(wheel, 32, C.ink, 10));
};
F.topRotation = (p, v) => {
  const k = v.kind;
  if (k === 'pallof') {
    const out = mix(30, 220, p), rot = v.rotate ? mix(0, -.5, p) : 0, h = add([650, 560], polar([0, 0], out, -Math.PI / 2 + rot));
    const T = topFig(0, [h, h]);
    return box(200, 280, 1000, 640, '#EEE8DC', 30) + EQ.tower(1120).replace(/height="[^"]+"/, 'height="80"') + T.svg + EQ.cable([1120, 420], T.hands[1]) + EQ.handle(T.hands[1], false);
  }
  const rot = mix(-.6, .6, p);
  const h = add([650, 600], polar([0, 0], 150, -Math.PI / 2 + rot));
  const T = topFig(rot, [h, h], { seat: k === 'russian' || k === 'machine' });
  return box(200, 280, 1000, 640, '#EEE8DC', 30) + T.svg + (k === 'machine' ? EQ.pad(T.hands[0], T.hands[1]) : v.equip === 'plate' ? load('plate', h) : v.equip === 'cable' ? EQ.cable([1120, 600], h) : v.equip === 'barbell' ? seg(polar([650, 600], 260, Math.PI + rot), polar([650, 600], 260, rot), C.ink, 12) : v.equip === 'dumbbell' || v.equip === 'kettlebell' ? load(v.equip, T.hands[1], { rot: 90 }) : '');
};
F.woodchop = (p, v) => {
  const lift = v.lift, q = lift ? 1 - p : p;
  const h = lerp([880, 300], [440, 820], q), tilt = mix(.18, -.18, q);
  const J = ffig({ hipY: 640, shY: 430, tilt, legs: [{ to: [520, G], hint: [480, 780] }, { to: [780, G], hint: [820, 780] }], arms: [{ to: h, hint: add(h, [0, 80]) }, { to: h, hint: add(h, [40, 60]) }], focus: 'torso' });
  return floor + EQ.tower(1050) + J.svg + (v.equip === 'band' ? EQ.band(lift ? [1050, 880] : [1050, 240], J.hands[1]) : EQ.cable(lift ? [1050, 880] : [1050, 240], J.hands[1])) + EQ.handle(J.hands[1]);
};
F.sideBend = (p, v) => {
  const tilt = mix(0, -.35, p);
  const J = ffig({ hipY: 617, shY: 405, tilt, legs: [{ to: [600, G] }, { to: [700, G] }], arms: [null, null], focus: 'torso' });
  const hand = add(J.shL, [0, 230]), [e, hh] = ik(J.shL, hand, L.ua, L.fa);
  const [e2] = ik(J.shR, add(J.head, [30, -10]), L.ua, L.fa, add(J.shR, [80, -60]));
  return floor + (v.equip === 'cable' ? EQ.tower(300) : '') + J.svg + seg(J.shL, e, C.ink, 18) + seg(e, hh, C.ink, 16) + seg(J.shR, e2, C.ink, 18) + seg(e2, add(J.head, [30, -10]), C.ink, 16) +
    (v.equip === 'cable' ? EQ.cable([300, 880], hh) + EQ.handle(hh) : v.equip === 'barbell' ? '' : load(v.equip || 'dumbbell', hh, { rot: 90 }));
};
F.superman = (p) => {
  const sh = [440, mix(890, 862, p)], hip = [655, 892];
  return floor + scene('', { hip, sh, legs: [{ to: polar(hip, 297, mix(.02, -.15, p)), noShoe: true }, { to: polar(hip, 297, mix(.04, -.17, p)), noShoe: true }], arms: [{ to: polar(sh, 230, Math.PI + mix(-.02, .2, p)) }, { to: polar(sh, 230, Math.PI + mix(-.04, .18, p)) }], focus: ['torso'] });
};

// ---- cardio / conditioning (phase = half stride/cycle; caller's 0→1→0 reads as alternating) ----
function gait(p, o) {
  const amp = o.run ? .55 : .35, s = amp * Math.cos(Math.PI * p);
  const base = o.baseY ?? G, hipY = base - (o.run ? 285 : 296) - (o.run ? 14 * Math.abs(Math.sin(Math.PI * p)) : 4 * Math.sin(2 * Math.PI * p));
  const hip = [o.x ?? 640, hipY], sh = lean(hip, o.run ? .14 : .04);
  const leg = (th, swing) => { const knee = polar(hip, L.th, Math.PI / 2 - th); const flex = swing ? (o.run ? 1.3 : .55) : .05; return polar(knee, L.sh, Math.PI / 2 - th + flex); };
  const footN = leg(s, s < 0), footF = leg(-s, -s < 0);
  const armSw = (th) => o.run ? [{ to: polar(polar(sh, L.ua, Math.PI / 2 + th), L.fa, -.2 + th), hint: polar(sh, L.ua, Math.PI / 2 + th) }] : [{ to: polar(sh, 232, Math.PI / 2 + th * .8), hint: polar(sh, L.ua, Math.PI / 2 + th * .8) }];
  return { hip, sh, legs: [{ to: footF, hint: polar(hip, L.th, Math.PI / 2 + s) }, { to: footN, hint: polar(hip, L.th, Math.PI / 2 - s) }], arms: [armSw(-s * .9)[0], armSw(s * .9)[0]], focus: ['leg'] };
}
F.treadmill = (p, v) => {
  if (v.outdoor) return floor + seg([150, 905], [1330, 860], C.grey, 6) + scene('', gait(p, { run: v.run }));
  const deckY = 880, back = (v.incline ? `<g transform="rotate(-6 640 ${deckY})">` : '<g>') + box(360, deckY + 8, 600, 26, C.grey, 12) + (v.curved ? `<path d="M360 ${deckY + 4} Q660 ${deckY + 40} 960 ${deckY + 4}" stroke="${C.ink}" stroke-width="8" fill="none"/>` : seg([370, deckY + 6], [950, deckY + 6], C.ink, 8)) + seg([940, deckY], [990, 520], C.grey, 18) + box(950, 480, 110, 50, C.light) + '</g>';
  return floor + back + scene('', gait(p, { run: v.run, baseY: deckY + 2 }));
};
F.carry = (p, v) => {
  const g = gait(p, {}), sh = g.sh;
  if (v.kind === 'rack') { const h = add(sh, [50, 40]); g.arms = [{ to: h, hint: add(sh, [40, 120]) }, { to: h, hint: add(sh, [40, 120]) }]; }
  else if (v.kind === 'suitcase') g.arms = [{ to: add(sh, [-60, 150]), hint: add(sh, [-80, 60]) }, { to: add(sh, [6, 232]) }];
  else g.arms = [{ to: add(sh, [14, 232]) }, { to: add(sh, [6, 232]) }];
  return floor + scene('', g, J => load(v.equip === 'kettlebell' ? 'kettlebell' : 'dumbbell', J.hands[1], { rot: v.kind === 'rack' ? 90 : 0 }) + (v.kind === 'farmer' ? load(v.equip === 'kettlebell' ? 'kettlebell' : 'dumbbell', J.hands[0]) : ''));
};
F.bike = (p, v) => {
  const rec = v.kind === 'recumbent', air = v.kind === 'air';
  const crank = rec ? [880, 760] : [700, 820], hip = rec ? [580, 690] : [610, 580], sh = rec ? polar(hip, L.to, -Math.PI / 2 - .35) : lean(hip, .55);
  const c = Math.PI * p, fN = polar(crank, 70, c), fF = polar(crank, 70, c + Math.PI);
  const pu = (1 - Math.cos(Math.PI * p)) / 2;
  const bars = air ? lerp([800, 470], [740, 520], pu) : rec ? [570, 720] : [800, 540];
  const barsF = air ? lerp([740, 520], [800, 470], pu) : bars;
  let back = ring(crank, 70, C.grey, 6) + dot(crank, 12, C.ink) + seg(crank, rec ? [560, 820] : [610, 610], C.grey, 18) + (rec ? EQ.pad([520, 700], [440, 500]) : seg([560, 590], [660, 590], C.grey, 20)) + seg(crank, [crank[0] + 80, G], C.grey, 16) + seg([crank[0] - 120, G], crank, C.grey, 16);
  if (air) back += ring([920, 760], 110, C.grey, 10) + seg([820, 700], bars, C.grey, 10);
  else if (!rec) back += seg([780, 830], [800, 540], C.grey, 18);
  return floor + back + scene('', { hip, sh, legs: [{ to: fF, hint: add(hip, [150, -60]) }, { to: fN, hint: add(hip, [150, -60]) }], arms: [{ to: barsF, hint: add(sh, [60, 60]) }, { to: bars, hint: add(sh, [60, 60]) }], focus: ['leg'] });
};
F.rowErg = (p) => {
  const hip = [mix(720, 500, p), 820], a = mix(.4, -.32, p), sh = lean(hip, a);
  const hand = lerp(add(sh, [228, 40]), add(sh, [40, 120]), Math.min(1, p * 1.25));
  return floor + seg([300, 860], [1000, 860], C.grey, 14) + box(hip[0] - 50, 838, 100, 18, C.ink) + ring([1050, 790], 60, C.grey, 14) + EQ.pad([900, 860], [880, 790]) +
    scene('', { hip, sh, legs: [{ to: [890, 830], hint: add(hip, [100, -150]) }, { to: [880, 835], hint: add(hip, [100, -150]) }], arms: [{ to: hand, hint: add(sh, [40, 120]) }, { to: hand, hint: add(sh, [40, 120]) }], focus: ['leg', 'arm'] }, J => EQ.cable([1050, 790], J.hands[1]) + EQ.handle(J.hands[1]));
};
F.elliptical = (p) => {
  const c = Math.PI * p, cen = [660, 860], fN = add(cen, [110 * Math.cos(c), 30 * Math.sin(c) - 10]), fF = add(cen, [-110 * Math.cos(c), -30 * Math.sin(c) - 10]);
  const hip = [640, 565], sh = lean(hip, .08);
  const pu = (1 - Math.cos(Math.PI * p)) / 2, hN = lerp([830, 470], [720, 520], pu), hF = lerp([720, 520], [830, 470], pu);
  return floor + `<ellipse cx="660" cy="855" rx="125" ry="40" fill="none" stroke="${C.light}" stroke-width="10"/>` + seg([900, G], [900, 430], C.grey, 18) +
    scene('', { hip, sh, legs: [{ to: fF, hint: add(hip, [120, 140]) }, { to: fN, hint: add(hip, [120, 140]) }], arms: [{ to: hF, hint: add(sh, [40, 100]) }, { to: hN, hint: add(sh, [40, 100]) }], focus: ['leg'] }, J => seg([900, 900], J.feet[1], C.grey, 6) + seg(J.hands[1], [900, 760], C.grey, 8));
};
F.stair = (p) => {
  const nY = mix(790, 880, p), fY = mix(880, 790, p), hip = [620, (nY + fY) / 2 - 250], sh = lean(hip, .12);
  return floor + box(560, 880, 260, 35, C.grey) + box(600, 790, 220, 20, C.light) + seg([860, G], [860, 470], C.grey, 18) +
    scene('', { hip, sh, legs: [{ to: [650, fY], hint: add(hip, [150, 100]) }, { to: [680, nY], hint: add(hip, [150, 100]) }], arms: [{ to: [850, 580] }, { to: [855, 590] }], focus: ['leg'] });
};
F.jumpRope = (c) => {
  // one full rope turn per cycle: rope passes under the feet at c=0 (feet off the floor), overhead at c=.5
  const k = Math.cos(2 * Math.PI * c), lift = 26 * Math.max(0, k) ** 2, hipY = 617 - lift;
  const J = ffig({ hipY, shY: hipY - 212, legs: [{ to: [625, G - lift] }, { to: [675, G - lift] }], arms: [{ to: [500, hipY - 20], hint: [540, hipY - 120] }, { to: [800, hipY - 20], hint: [760, hipY - 120] }] });
  const hy = (J.hands[0][1] + J.hands[1][1]) / 2, mid = hy + 324 * k + (G + 6 - hy - 324), ctrl = 2 * mid - hy;
  return floor + J.svg + `<path d="M${P(J.hands[0])} Q650 ${r1(ctrl)} ${P(J.hands[1])}" stroke="${C.coral}" stroke-width="6" fill="none"/>`;
};
F.skiErg = (p) => {
  const hip = lerp([612, 617], [560, 650], p), sh = lean(hip, mix(.05, .75, p)), hand = lerp(add(sh, [60, -205]), add(hip, [40, 40]), p);
  return floor + box(860, 180, 60, 735, C.grey) + scene('', { hip, sh, legs: standLegs(hip), arms: [{ to: add(hand, [5, 0]), hint: add(sh, [80, 40]) }, { to: hand, hint: add(sh, [80, 40]) }], focus: ['arm', 'torso'] }, J => EQ.cable([890, 220], J.hands[1]) + EQ.handle(J.hands[1]));
};
F.armErg = (p) => {
  const hip = [560, 700], sh = lean(hip, .1), crank = [820, 480], c = Math.PI * p;
  const hN = polar(crank, 55, c), hF = polar(crank, 55, c + Math.PI);
  return floor + seatBox(hip, true) + seg([840, G], crank, C.grey, 18) + ring(crank, 55, C.grey, 6) + scene('', { hip, sh, legs: seatLegs(hip), arms: [{ to: hF, hint: add(sh, [60, 80]) }, { to: hN, hint: add(sh, [60, 80]) }], focus: ['arm'] });
};
F.battleRopes = (c) => {
  // alternating waves: one full up/down cycle of each arm per phase cycle
  const p = c, s2 = Math.sin(2 * Math.PI * c), hip = [560, 690], sh = lean(hip, .3), hN = add(sh, [180, 50 - 70 * s2]), hF = add(sh, [180, 50 + 70 * s2]);
  const wave = (h, ph) => { let d = `M${P(h)}`; for (let i = 1; i <= 8; i++) { const x = h[0] + i * 60, y = mix(h[1], 880, i / 8) + 40 * Math.sin(i * 1.2 + ph) * (1 - i / 9); d += ` L${r1(x)},${r1(y)}`; } return `<path d="${d}" stroke="${C.ink}" stroke-width="8" fill="none"/>`; };
  return floor + scene('', { hip, sh, legs: standLegs(hip, { nearFoot: [700, G], farFoot: [500, G] }), arms: [{ to: hF, hint: add(sh, [60, 120]) }, { to: hN, hint: add(sh, [60, 120]) }], focus: ['arm'] }, J => wave(J.hands[1], p * Math.PI * 2) + wave(J.hands[0], p * Math.PI * 2 + Math.PI));
};
F.jumpingJack = (p) => {
  const lift = 30 * Math.sin(Math.PI * p), hipY = 617 - lift, spread = mix(30, 150, p), a = mix(.15, 2.7, p);
  const J = ffig({ hipY, shY: hipY - 212, legs: [{ to: [650 - spread, G - lift] }, { to: [650 + spread, G - lift] }], arms: [{ to: add([592, hipY - 212], [-232 * Math.sin(a), 232 * Math.cos(a)]) }, { to: add([708, hipY - 212], [232 * Math.sin(a), 232 * Math.cos(a)]) }] });
  return floor + J.svg;
};

// ---- stretches & mobility (p: move from neutral into the stretch; p=1 is the held position) ----
F.quadStretch = (p) => {
  const hip = STAND_HIP, sh = lean(hip, 0), knee = add(hip, [8, 150]), ankle = polar(knee, L.sh, mix(Math.PI / 2, Math.PI + 1.35, p));
  return floor + seg([860, 380], [860, G], C.grey, 18) + scene('', { hip, sh, legs: [{ to: [625, G], hint: [700, 770] }, { to: ankle, hint: knee, noShoe: true }], arms: [{ to: [855, 520] }, { to: ankle, hint: add(sh, [-60, 120]) }], focus: ['leg'] });
};
F.wallCalfStretch = (p) => {
  const hip = lerp([700, 620], [740, 640], p), sh = lean(hip, mix(.15, .35, p));
  return floor + box(960, 250, 30, 665, C.grey) + scene('', { hip, sh, legs: [{ to: [470, G], hint: [560, 760] }, { to: [850, G], hint: [870, 740] }], arms: [{ to: [960, 430] }, { to: [960, 440] }], focus: ['leg'] });
};
F.childPose = (p) => {
  const knee = [700, 905], hip = lerp([700, 755], [790, 830], p), a = mix(-.1, -1.45, p), sh = polar(hip, L.to, -Math.PI / 2 - (a < 0 ? -a : 0) * 0 + mix(0, -1.3, p) * 1);
  return floor + scene('', { hip, sh, legs: [{ to: [860, 905], hint: knee, noShoe: true }, { to: [860, 908], hint: knee, noShoe: true }], arms: [{ to: lerp(add(sh, [10, 200]), [230, 900], p) }, { to: lerp(add(sh, [10, 200]), [240, 900], p) }], focus: ['torso'] });
};
F.catCow = (p) => {
  const sh = [450, 700], hip = [665, 700], mid = [557, 700 + mix(55, -55, p)];
  const J = fig({ hip, sh, legs: [{ to: [815, 885], hint: [665, 860], noShoe: true }, { to: [815, 888], hint: [665, 860], noShoe: true }], arms: [{ to: [455, G - 5] }, { to: [450, G - 5] }], head: add(sh, [-50, mix(-40, 40, p)]) });
  return floor + J.svg.replace(/<path d="M[^"]*" fill="none" stroke="#16847A"[^>]*\/>/, `<path d="M${P(hip)} Q${P(mid)} ${P(sh)}" fill="none" stroke="${C.teal}" stroke-width="60" stroke-linecap="round"/>`);
};
F.seatedHamstringStretch = (p) => {
  const hip = [520, 890], a = mix(-.05, 1.0, p), sh = lean(hip, a);
  return floor + scene('', { hip, sh, legs: [{ to: [820, 900], hint: [670, 880] }, { to: [815, 902], hint: [668, 880] }], arms: [{ to: lerp(add(sh, [60, 150]), [790, 880], p) }, { to: lerp(add(sh, [60, 150]), [800, 880], p) }], focus: ['leg'] });
};
F.kneelingHipFlexor = (p) => {
  const hip = lerp([590, 725], [650, 740], p), sh = lean(hip, -.05);
  return floor + scene('', { hip, sh, legs: [{ to: [430, 905], hint: [560, 900], noShoe: true }, { to: [830, G], hint: [800, 750] }], arms: [{ to: add(hip, [60, 0]) }, { to: add(hip, [70, 0]) }], focus: ['leg'] });
};
F.toeTouch = (p) => {
  const hip = lerp([612, 617], [560, 625], p), a = mix(.02, 1.55, p), sh = lean(hip, a);
  return floor + scene('', { hip, sh, legs: standLegs(hip, { nearFoot: [612, G], farFoot: [630, G] }), arms: [{ to: polar(sh, 232, Math.PI / 2 + a * .05 - .02) }, { to: polar(sh, 232, Math.PI / 2 - .02) }], focus: ['leg', 'torso'] });
};
F.armCircles = (p) => {
  const c = Math.PI * p, rad = 40;
  const hl = add([360, 420], [rad * Math.cos(c), rad * Math.sin(c)]), hr = add([940, 420], [-rad * Math.cos(c), rad * Math.sin(c)]);
  const J = ffig({ hipY: 617, shY: 405, legs: [{ to: [600, G] }, { to: [700, G] }], arms: [{ to: hl }, { to: hr }], focus: 'shoulder' });
  return floor + ring([360, 420], rad, C.light, 4) + ring([940, 420], rad, C.light, 4) + J.svg;
};
F.neckFlexion = (p) => {
  const hip = STAND_HIP, sh = lean(hip, 0), head = polar(sh, L.neck, -Math.PI / 2 + mix(0, .95, p));
  return floor + scene('', { hip, sh, head, legs: standLegs(hip), arms: [{ to: add(sh, [10, 230]) }, { to: add(sh, [4, 230]) }], focus: [] });
};
F.tricepsStretch = (p) => {
  const hip = STAND_HIP, sh = lean(hip, 0), el = polar(sh, L.ua, mix(Math.PI / 2, -Math.PI / 2 - .1, p)), hand = polar(el, L.fa, mix(Math.PI / 2, Math.PI / 2 + .3, p));
  return floor + scene('', { hip, sh, legs: standLegs(hip), arms: [{ to: lerp(add(sh, [10, 230]), add(el, [10, -6]), p), hint: add(sh, [80, -40]) }, { to: hand, hint: el }], focus: ['arm'] });
};
F.kneeToChest = (p, v) => {
  const sh = [440, 890], hip = [655, 890], knee = polar(hip, 150, mix(-.9, -2.05, p)), ankle = polar(knee, 150, mix(.35, -.45, p));
  const farFoot = v.single ? [950, 900] : ankle;
  return floor + scene('', { hip, sh, legs: [{ to: farFoot, hint: v.single ? [800, 900] : knee, noShoe: true }, { to: ankle, hint: knee, noShoe: true }], arms: [{ to: add(knee, [0, 20]), hint: add(sh, [60, -60]) }, { to: add(knee, [8, 20]), hint: add(sh, [60, -60]) }], focus: ['leg'] });
};
F.sideStretch = (p) => {
  const tilt = mix(0, -.38, p);
  const J = ffig({ hipY: 617, shY: 405, tilt, legs: [{ to: [600, G] }, { to: [700, G] }], arms: [{ to: [520, 640] }, null] });
  const top = add(J.shR, [mix(40, -60, p), -225]), [e, hh] = ik(J.shR, top, L.ua, L.fa, add(J.shR, [60, -100]));
  return floor + J.svg + seg(J.shR, e, C.ink, 18) + seg(e, hh, C.ink, 16) + dot(hh, 10);
};

// ================= CLASSIFICATION =================
const VIEW = {
  sidePlank: 'front', squatFront: 'front', lateralLunge: 'front', abduction: 'front', monsterWalk: 'front', fly: 'front', lateralRaise: 'front', rearDelt: 'front', shrug: 'front', pulldown: 'front', pullUp: 'front', pullApart: 'front', curlHighCable: 'front', woodchop: 'front', sideBend: 'front', jumpRope: 'front', jumpingJack: 'front', armCircles: 'front', sideStretch: 'front',
  rotation: 'top', topRotation: 'top',
};
const STATIC = new Set(['plank', 'sidePlank', 'quadStretch', 'wallCalfStretch', 'childPose', 'seatedHamstringStretch', 'kneelingHipFlexor', 'tricepsStretch', 'kneeToChest', 'sideStretch']);
const CYCLIC = new Set(['treadmill', 'carry', 'bike', 'rowErg', 'elliptical', 'stair', 'jumpRope', 'skiErg', 'armErg', 'battleRopes', 'jumpingJack', 'mountainClimber', 'flutterKick', 'armCircles']);
const DESC = {
  squat: 'Side-view squat: hips travel down/back with knees tracking forward, torso angle set by load position, then stand back up.',
  squatFront: 'Front-view wide/sumo squat: hips descend between wide feet with knees pushed outward.',
  lunge: 'Split-stance lunge: hips drop vertically until the back knee nears the floor, then rise.',
  stepUp: 'Step-up: drive through the front foot onto the box and bring the trailing leg up.',
  lateralLunge: 'Front-view lateral lunge: shift hips to one side over a bending knee while the other leg stays long.',
  hinge: 'Hip hinge: hips move back/forward with a long spine while the load travels close to the legs.',
  kbSwing: 'Hip-hinge swing: load swings back between legs then hips snap forward to float it to chest height.',
  backExtension: 'Back extension: torso pivots at the hip pad from hanging down up to a straight line with the legs.',
  reverseHyper: 'Reverse hyperextension: torso fixed prone on a high pad, straight legs swing up to hip level.',
  hipThrust: 'Hip thrust/bridge: upper back (bench) or shoulders (floor) anchored, hips rise until the torso lines up with the thighs.',
  calfRaise: 'Calf raise: heels rise on the balls of the feet and lower under control.',
  tibRaise: 'Tibialis raise: heels stay down while the toes lift toward the shins.',
  legPress: 'Leg press: back on the pad, knees bend toward the chest and press the platform away along the sled.',
  legExtension: 'Leg extension: thigh fixed on the seat, the shin swings from bent to straight under the ankle pad.',
  legCurl: 'Leg curl: thigh fixed, the heel swings toward the glutes against the pad.',
  nordic: 'Nordic / glute-ham: ankles anchored, a straight knee-to-head line lowers forward under control.',
  abduction: 'Hip abduction/adduction: leg(s) move out to the side or back toward the midline against resistance.',
  monsterWalk: 'Banded lateral walk: stay in a half squat and step sideways keeping band tension.',
  gluteKickback: 'Glute kickback / hip extension: one leg extends backward from the hip while the torso stays still.',
  hipFlexion: 'Standing hip flexion: knee drives up to hip height against resistance.',
  benchPress: 'Horizontal press: hands travel from chest level to arms-extended along the bench/handle path.',
  pushUp: 'Push-up: rigid body line pivots from the feet (or knees) as elbows bend and extend.',
  dip: 'Dip: body lowers by bending the elbows on bars/bench/handles and presses back up.',
  fly: 'Fly: arms move in a wide arc with a fixed slight elbow bend, hands meeting in front of the chest.',
  overheadPress: 'Overhead press: hands travel from shoulder height to straight overhead.',
  lateralRaise: 'Front-view lateral raise: arms lift out to the sides to about shoulder height.',
  frontRaise: 'Front raise: straight arm lifts forward to shoulder height (or overhead variant).',
  rearDelt: 'Rear-delt fly: torso supported/hinged, arms open outward in an arc.',
  uprightRow: 'Upright row: hands rise close to the body with elbows leading up.',
  shrug: 'Shrug: arms stay straight while the shoulders elevate and lower.',
  pulldown: 'Front-view pulldown: bar travels from overhead to upper chest as the elbows drive down.',
  pullUp: 'Front-view pull-up: hands fixed on the bar while the body rises toward it.',
  invertedRow: 'Inverted row: straight body under a bar pulls the chest up to the hands.',
  row: 'Row: hands travel from arms-extended toward the torso with elbows driving back.',
  pullover: 'Pullover: arms arc from behind the head to above the chest.',
  straightArm: 'Straight-arm pulldown: nearly straight arms sweep from overhead/forward down to the thighs.',
  facePull: 'Face pull: rope travels from arms-extended toward the face with elbows high.',
  pullApart: 'Band pull-apart: straight arms open horizontally stretching the band across the chest.',
  rotation: 'Top-view shoulder rotation: elbow pinned at the side while the forearm swings out or in.',
  curl: 'Curl: upper arm stays put while the forearm flexes the load toward the shoulder.',
  curlHighCable: 'Front-view high cable curl: elbows fixed at shoulder height, hands curl toward the head.',
  wristCurl: 'Wrist curl: forearm rests on the thigh/bench and only the wrist moves.',
  pushdown: 'Triceps pushdown: elbows pinned at the sides while the forearms extend downward.',
  overheadExt: 'Overhead triceps extension: upper arms stay overhead while the forearms extend from behind the head.',
  lyingExt: 'Lying triceps extension: upper arm angled over the shoulder, forearm lowers toward the head and extends.',
  tricepsKickback: 'Triceps kickback: hinged torso, upper arm parallel to the body, forearm extends back.',
  padTricepsExt: 'Machine triceps extension: upper arm on the pad, forearm extends downward.',
  crunch: 'Crunch / sit-up: lower body stays down while the torso curls up from the floor/bench.',
  jackknife: 'Jackknife: straight legs and torso rise together to meet above the hips.',
  reverseCrunch: 'Reverse crunch / leg tuck: knees travel toward the chest with a slight pelvic curl.',
  legRaiseLying: 'Lying leg raise: straight legs lift toward vertical with the back down.',
  flutterKick: 'Flutter/scissor kicks: straight legs alternate small up/down movements.',
  hangingRaise: 'Hanging/supported raise: from a hang, knees or straight legs lift toward hip height.',
  cableCrunch: 'Cable crunch: hips fixed, the spine curls forward pulling the rope down.',
  machineCrunch: 'Machine crunch: seated, the torso curls forward against the chest pad.',
  plank: 'Forearm plank hold: entry from knees to a straight body line, then hold — no repetitions.',
  sidePlank: 'Side plank hold: hips lift from the floor into a straight line on one forearm, then hold — no repetitions.',
  deadBug: 'Dead bug: back flat, opposite arm and leg extend away and return.',
  birdDog: 'Bird dog: on all fours, opposite arm and leg extend into a line and return.',
  mountainClimber: 'Mountain climber: high plank while knees alternately drive toward the chest.',
  rollout: 'Rollout: wheel/bar rolls forward as hips and shoulders extend, then pulls back.',
  topRotation: 'Top-view trunk rotation / anti-rotation: shoulders turn (or resist turning) while the hands move.',
  woodchop: 'Front-view wood chop/lift: hands travel diagonally across the body with trunk rotation.',
  sideBend: 'Front-view side bend: torso tilts sideways and returns with the load at the side.',
  superman: 'Superman: prone, chest, arms and legs lift slightly off the floor.',
  treadmill: 'Walking/running gait (half stride shown, alternates when looped).',
  carry: 'Loaded carry: upright walking gait holding the load.',
  bike: 'Cycling: pedals rotate half a revolution per phase (alternating legs).',
  rowErg: 'Rowing machine: legs drive, torso swings back, arms finish to the ribs.',
  elliptical: 'Elliptical: feet follow an elliptical path while handles push/pull opposite.',
  stair: 'Stair climber: feet alternately step down and up.',
  jumpRope: 'Jump rope: small hop as the rope travels under the feet.',
  skiErg: 'SkiErg: arms pull handles down from overhead with a hip hinge.',
  armErg: 'Arm ergometer: hands crank in opposite positions.',
  battleRopes: 'Battle ropes: half-squat, arms alternate making waves.',
  jumpingJack: 'Star/jumping jack: arms and legs open together with a small hop.',
  quadStretch: 'Standing quad stretch: move into heel-to-glute and hold — static stretch, no reps.',
  wallCalfStretch: 'Wall calf stretch: lean into the wall with the back heel down and hold — static stretch.',
  childPose: "Child's pose: sit back toward the heels and reach forward, then hold — static stretch.",
  catCow: 'Cat-cow: on all fours, spine moves between rounded and arched.',
  seatedHamstringStretch: 'Seated hamstring stretch: hinge forward over straight legs and hold — static stretch.',
  kneelingHipFlexor: 'Half-kneeling hip flexor stretch: shift hips forward and hold — static stretch.',
  toeTouch: 'Standing toe touch: hinge/fold forward reaching toward the toes and return.',
  armCircles: 'Arm circles: arms out to the sides tracing small circles.',
  neckFlexion: 'Chin-to-chest: head slowly flexes forward and returns.',
  tricepsStretch: 'Overhead triceps stretch: raise the elbow overhead with the hand behind the head and hold.',
  kneeToChest: 'Knee(s)-to-chest stretch: lying, pull knee(s) toward the chest and hold.',
  sideStretch: 'Standing side stretch: reach one arm overhead and lean to the side, then hold.',
};

// Unsupported, checked FIRST. Ordered [regex, reason]
const EXCLUDE = [
  [/smr\b/, 'foam-roller self-myofascial release: roller placement varies by body part; no validated articulated model'],
  [/\b(clean|snatch|jerk)\b(?!.*deadlift)/, 'olympic/ballistic lift: multi-phase catch cannot be shown faithfully by this schematic'],
  [/atlas|log lift|keg|tire flip|yoke|^car |conan|circus|rickshaw|sandbag|sled|prowler|heavy bag|backward drag|forward drag|bear crawl|sledgehammer/, 'strongman/sled implement not modelled'],
  [/throw|medicine ball|slam|chest pass|chest push|return push/, 'throw / medicine-ball drill not modelled'],
  [/bound|\bhops?\b|sprint|depth jump|box jump|bench jump|leap|cone|shuffle|carioca|skating|stride jump|scissors jump|split jump|box skip|rocket jump|frog hops|push-off|butt kick|3-part|acceleration|power stairs|skipping|jump squat|tuck jump|lateral bound|long jump|kneeling jump/, 'plyometric/agility drill: ground contacts & flight not validated'],
  [/^weighted squat$|barbell hack squat|physioball|pin presses|oblique twists|guillotine|turkish|windmill|halo|figure 8|pirate|around the worlds|spell caster|kipping|muscle up|rope climb|handstand|single-arm push-up|clock push|plyo|drop push|spider crawl|moving claw|isometric wipers|otis|gorilla|cocoons|pyramid|bottoms up|butt-ups|body-up|anti-gravity|bradford|rocky|cuban|see-saw|seesaw|bent press|jm press|tate press|svend|landmine 180|jammer|chain handle|power partials|crucifix|iron cross|judo|front raise and pullover|kneeling arm drill|balance board|downward facing|hug a ball|london|side wrist pull|finger curl|plate pinch|wrist roller|vacuum|hand squeeze|frankenstein|jefferson|plate movers|pass between|lunge pass|renegade|push up to side plank|suspended (?!row)|side to side|gironda|one arm chin|rear pull-up|elbows back|looking at ceiling|car drivers|upper back-leg|groiners|inchworm|world's greatest|alternating deltoid|^dumbbell raise$|single dumbbell raise|^shoulder raise$|incline shoulder raise|lying machine squat|kneeling squat|sit squats|one leg barbell squat|dynamic|middle back shrug|scapular? (?!pull)|lying one-arm lateral|one-arm incline lateral|side laterals to front|pronation|supination|wrist rotations|behind the back wrist|lying cable curl|lying supine dumbbell curl|lying close-grip bar curl|curls lying against|^seated biceps|biceps stretch|cable incline|decline close-grip bench to skull|bench sprint|body tricep press|bodyweight flyes|lying crossover|heel touch|heel tap|toe touchers|leg-up|terminal knee|ankle (dorsi|plantar)|front leg raises|side leg raises|rear leg raises|lying bent leg|elevated cable rows|shotgun|speed band|low cable triceps|low-pulley one-arm triceps|low-pulley deltoid|band hip adductions|ball leg curl|crossover reverse lunge|press sit-up|frog sit|janda|cross-body crunch|bent-knee hip raise|isometric chest|step mill|jacob/, 'ambiguous or specialised setup; no validated diagram — shown as unsupported rather than approximated'],
  [/stretch|circles|^adductor|groin|^lying |^seated (glute|hamstring$|front deltoid|calf)|^overhead (lat|triceps)$|^one arm against wall|^upward|^the straddle|piriformis|peroneals|posterior tibialis|^lying (glute|hamstring)|^prone manual|platform hamstring|^knee across|^ankle on the knee|^90\/90|^iron crosses|^standing (hip flexors|pelvic tilt)|^chair (leg|lower|upper)|^cat |child|quad|hug knees|knee to chest|spinal|round the world|^shoulder stretch|^triceps stretch|torso rotation|^seated overhead|chin to chest|arm circles|toe touches|standing hip circles/, '__STRETCH_CHECK__'],
];

const has = (n, re) => re.test(n);
// ---------- extra (staged / plyometric / med-ball / sled / foam roll / stretch) families ----------
const EXT = createExtraFamilies({ C, L, G, lerp, mix, add, sub, mul, polar, lean, unit, dist, clamp, seg, dot, ring, box, floor, EQ, load, scene, fig, r1, P });
Object.assign(F, EXT.families);
Object.assign(DESC, EXT.desc);
const REG = createRegistry({ C, G, seg, dot, ring, box, add, lerp, mix, P, r1 });
Object.assign(F, REG.families);
Object.assign(DESC, REG.desc);
const EXT_RULES = new Map(EXT.rules.map(([n, family, variant, extra]) => [n, { family, variant, extra }]));
// Full-cycle adapter for cyclic families written as half cycles (legs swap at p=1):
//  'angle' families use cos/sin(pi*p) so p=2c is a full cycle; 'pp' families are smoothly ping-ponged.
const CYCLE_MODE = { treadmill: 'angle', carry: 'angle', bike: 'angle', elliptical: 'angle', armErg: 'angle', armCircles: 'angle', mountainClimber: 'pp', stair: 'pp', jumpingJack: 'pp', flutterKick: 'pp', rowErg: 'pp', skiErg: 'pp', jumpRope: 'native', battleRopes: 'native', sled: 'native', foamRoll: 'native', jump: 'native' };

function eqOf(n, e) {
  if (/smith/.test(n)) return 'smith';
  if (/kettlebell/.test(n)) return 'kettlebell';
  if (/\bband|bands\b/.test(n)) return 'band';
  if (/cable|pulley|rope (?!jump)|crossover/.test(n)) return 'cable';
  if (/dumbbell|\bdb\b/.test(n)) return 'dumbbell';
  if (/plate/.test(n)) return 'plate';
  if (/ez[- ]bar|ez bar/.test(n)) return 'ez';
  if (/barbell|t-bar|trap bar|long bar|\bbar\b/.test(n)) return 'barbell';
  if (/machine|leverage|selectorized|hack squat|pec deck|butterfly|captain|lever/.test(n)) return 'machine';
  return { dumbbell: 'dumbbell', barbell: 'barbell', kettlebell: 'kettlebell', cable: 'cable', band: 'band', smith: 'smith', machine: 'machine' }[e] || (e === 'bodyweight' ? 'bodyweight' : 'unspecified');
}
const grip = n => /wide/.test(n) ? 'wide' : /close|narrow/.test(n) ? 'close' : /neutral|v-bar|palms in|hammer/.test(n) ? 'neutral' : 'std';
const angle = n => /incline/.test(n) ? .5 : /decline/.test(n) ? -.3 : 0;
const extra = n => /chains?\b/.test(n) ? 'chain' : /bands?\b/.test(n) ? 'band' : /board/.test(n) ? 'board' : undefined;

// [label, regex, family, variant(n, eq, ex)]
const RULES = [
  // cardio & carries
  ['treadmill/gait', /treadmill|trail running|^walking|^jogging|^running/, 'treadmill', n => ({ run: /run|jog/.test(n), incline: /incline/.test(n), curved: /curved/.test(n), outdoor: /trail/.test(n) })],
  ['bike', /bicycling|air bike|recumbent bike/, 'bike', n => ({ kind: /recumbent/.test(n) ? 'recumbent' : /air/.test(n) ? 'air' : 'upright' })],
  ['rower', /rowing, stationary/, 'rowErg'], ['elliptical', /elliptical/, 'elliptical'], ['stair', /stairmaster/, 'stair'],
  ['jump rope', /rope jumping/, 'jumpRope'], ['skierg', /skierg/, 'skiErg'], ['arm ergometer', /arm ergometer/, 'armErg'],
  ['battle ropes', /battling ropes/, 'battleRopes'], ['star jump', /star jump/, 'jumpingJack'],
  ['carry', /farmer's walk|suitcase carry|front rack carry/, 'carry', n => ({ kind: /suitcase/.test(n) ? 'suitcase' : /rack/.test(n) ? 'rack' : 'farmer' })],
  // stretches & mobility (explicit only)
  ['standing quad stretch', /^quad stretch$|^standing elevated quad stretch$/, 'quadStretch'],
  ['wall calf stretch', /calf stretch (elbows|hands) against wall|standing gastrocnemius calf stretch|standing soleus and achilles/, 'wallCalfStretch'],
  ["child's pose", /child's pose/, 'childPose'], ['cat-cow', /^cat stretch$/, 'catCow'],
  ['seated hamstring stretch', /^seated floor hamstring stretch$|^seated hamstring and calf stretch$|^hamstring stretch$/, 'seatedHamstringStretch'],
  ['kneeling hip flexor', /^kneeling hip flexor$|intermediate hip flexor and quad/, 'kneelingHipFlexor'],
  ['toe touch', /standing toe touches/, 'toeTouch'], ['arm circles', /^arm circles$/, 'armCircles'],
  ['chin to chest', /chin to chest stretch/, 'neckFlexion'], ['triceps stretch', /^triceps stretch$/, 'tricepsStretch'],
  ['knee to chest', /hug knees to chest|one knee to chest/, 'kneeToChest', n => ({ single: /one knee/.test(n) })],
  ['side stretch', /standing lateral stretch/, 'sideStretch'],
  // core
  ['plank', /^(forearm )?plank$/, 'plank'], ['side plank', /^side plank$|^side bridge$/, 'sidePlank'],
  ['dead bug', /dead bug/, 'deadBug'], ['bird dog', /bird dog/, 'birdDog'], ['mountain climber', /mountain climber/, 'mountainClimber'],
  ['rollout', /ab roller|ab rollout|barbell rollout/, 'rollout', (n, eq) => ({ equip: /barbell/.test(n) ? 'barbell' : 'wheel' })],
  ['pallof', /pallof press/, 'topRotation', n => ({ kind: 'pallof', rotate: /rotation/.test(n) })],
  ['russian twist', /russian twist|seated barbell twist|plate twist/, 'topRotation', (n, eq) => ({ kind: 'russian', equip: /cable/.test(n) ? 'cable' : eq })],
  ['rotary torso', /rotary torso machine/, 'topRotation', () => ({ kind: 'machine' })],
  ['woodchop', /wood chop|standing cable lift/, 'woodchop', (n, eq) => ({ lift: /lift/.test(n), equip: eq })],
  ['side bend', /side bend/, 'sideBend', (n, eq) => ({ equip: eq })],
  ['hanging raise', /hanging leg raise|hanging pike|captain chair|knee\/hip raise on parallel/, 'hangingRaise', n => ({ knees: /knee/.test(n), pike: /pike/.test(n), kind: /captain|parallel/.test(n) ? 'chair' : 'hang' })],
  ['lying leg raise', /flat bench lying leg raise|^leg lift$/, 'legRaiseLying', n => ({ bench: /bench/.test(n) })],
  ['flutter', /flutter kicks|scissor kick/, 'flutterKick'],
  ['reverse crunch', /reverse crunch|leg pull-in|seated leg tucks|tuck crunch/, 'reverseCrunch', (n, eq) => ({ kind: /seated|bench leg pull/.test(n) ? 'seated' : 'lying', equip: /cable/.test(n) ? 'cable' : 'none' })],
  ['cable crunch', /cable crunch|rope crunch|cable seated crunch/, 'cableCrunch', n => ({ kind: /standing/.test(n) ? 'standing' : /seated/.test(n) ? 'seated' : 'kneeling' })],
  ['machine crunch', /ab crunch machine|oblique crunch machine/, 'machineCrunch', n => ({ oblique: /oblique/.test(n) })],
  ['jackknife', /jackknife sit-up/, 'jackknife'],
  ['sit-up', /sit-up|sit-ups/, 'crunch', n => ({ situp: true, decline: /decline/.test(n), equip: /weighted/.test(n) ? 'plate' : 'none' })],
  ['crunch', /crunch/, 'crunch', n => ({ decline: /decline/.test(n), ball: /ball/.test(n), reach: /hands overhead/.test(n), equip: /weighted/.test(n) ? 'plate' : 'none' })],
  ['superman', /superman|hyperextensions with no hyperextension bench/, 'superman'],
  ['reverse hyper', /reverse hyperextension/, 'reverseHyper'],
  ['back extension', /back extension|hyperextension/, 'backExtension', n => ({ kind: /seated|machine/.test(n) ? 'machine' : /ball/.test(n) ? 'ball' : 'bench', equip: /weighted/.test(n) ? 'plate' : 'none' })],
  // lower
  ['tibialis raise', /tibialis raise/, 'tibRaise'],
  ['calf raise', /calf raise|calf press|rocking standing calf/, 'calfRaise', (n, eq) => ({ kind: /seated/.test(n) ? 'seated' : /leg press|calf press/.test(n) ? 'legPress' : /donkey/.test(n) ? 'donkey' : 'standing', single: /single|one-leg/.test(n), equip: /on a dumbbell/.test(n) ? 'bodyweight' : eq, platform: /on a dumbbell/.test(n) ? 'dumbbell' : 'step' })],
  ['leg press', /leg press/, 'legPress', n => ({ kind: /vertical/.test(n) ? 'vertical' : /smith/.test(n) ? 'smith' : 'sled', single: /single/.test(n), narrow: /narrow/.test(n) })],
  ['leg extension', /leg extension/, 'legExtension', (n, eq) => ({ single: /single/.test(n), equip: eq })],
  ['leg curl', /leg curl|hamstring curl/, 'legCurl', (n, eq) => ({ kind: /lying/.test(n) ? 'lying' : /standing/.test(n) ? 'standing' : /kneeling/.test(n) ? 'kneeling' : 'seated', equip: eq })],
  ['nordic/GHR', /nordic|glute ham raise|glute-ham/, 'nordic', n => ({ kind: /glute/.test(n) && !/floor|natural/.test(n) ? 'ghr' : 'floor' })],
  ['hip thrust/bridge', /hip thrust|glute bridge|hip raise|butt lift|pelvic tilt into bridge|physioball hip bridge|hip lift with band/, 'hipThrust', (n, eq) => ({ kind: /thrust/.test(n) ? 'thrust' : 'bridge', single: /single/.test(n), equip: /physioball|butt lift|pelvic|^glute bridge|single leg glute/.test(n) ? 'none' : eq })],
  ['adduction', /adduction|thigh adductor/, 'abduction', (n, eq) => ({ adduct: true, kind: /machine|thigh adductor/.test(n) ? 'machine' : 'standing', equip: eq })],
  ['abduction', /abduction|thigh abductor/, 'abduction', (n, eq) => ({ kind: /machine|thigh abductor/.test(n) ? 'machine' : /side lying/.test(n) ? 'sideLying' : 'standing', equip: eq })],
  ['monster walk', /monster walk/, 'monsterWalk'],
  ['glute kickback', /glute kickback|one-legged cable kickback|cable glute kickback|hip extension/, 'gluteKickback', (n, eq) => ({ kind: /^glute kickback$|machine glute/.test(n) ? 'quadruped' : 'standing', equip: /^glute kickback$/.test(n) ? 'bodyweight' : eq })],
  ['hip flexion', /hip flexion/, 'hipFlexion', (n, eq) => ({ equip: eq })],
  ['kettlebell swing', /swings?$|vertical swing/, 'kbSwing', (n, eq) => ({ equip: eq })],
  ['hinge', /deadlift|good morning|stiff[- ]leg|rack pull|pull through|wide stance stiff/, 'hinge', (n, eq) => ({
    kind: /pull through/.test(n) ? 'pullThrough' : /seated good/.test(n) ? 'seated' : /good morning/.test(n) ? 'goodMorning' : /one-legged|single/.test(n) ? 'single' : /romanian|stiff|rdl/.test(n) ? 'rdl' : /sumo/.test(n) ? 'sumo' : /rack pull/.test(n) ? 'rack' : 'deadlift',
    deficit: /deficit/.test(n), equip: /trap bar/.test(n) ? 'trap' : /one-arm side/.test(n) ? 'dumbbell' : eq, extra: extra(n) })],
  ['step-up', /step ?-?ups?\b/, 'stepUp', (n, eq) => ({ equip: eq, kneeRaise: /knee raise/.test(n) })],
  ['lateral lunge', /lateral lunge|side split squat/, 'lateralLunge', (n, eq) => ({ equip: eq })],
  ['lunge/split squat', /lunge|split squat/, 'lunge', (n, eq) => ({ kind: /bulgarian/.test(n) ? 'bulgarian' : /elevated back/.test(n) ? 'elevated' : /reverse|rear lunge|back lunge/.test(n) ? 'reverse' : /walking|^dumbbell lunges$|^barbell lunge$/.test(n) ? 'walking' : 'split', equip: eq, rack: /rack/.test(n), load: /barbell/.test(n) ? 'back' : undefined })],
  ['sissy-free pistol', /pistol|single-leg high box squat/, 'squat', (n, eq) => ({ load: 'pistol', equip: eq, box: /box/.test(n) })],
  ['squat', /squat/, 'squat', (n, eq) => {
    if (/sissy/.test(n)) return null;
    const wide = /sumo|plie|wide stance/.test(n);
    const load = wide ? (/barbell/.test(n) ? 'back' : 'plie') : /hack|pendulum|v-squat/.test(n) ? 'hack' : /belt/.test(n) ? 'belt' : /overhead/.test(n) ? 'overhead' : /zercher/.test(n) ? 'zercher' : /front/.test(n) && !/two kettlebells/.test(n) ? 'front' : /goblet|dumbbell|kettlebell|plie/.test(n) ? 'goblet' : /bodyweight|chair|^weighted squat$/.test(n) ? 'bw' : 'back';
    return { stance: wide ? 'wide' : 'normal', load, equip: /hack squat machine|pendulum|v-squat/.test(n) ? 'machine' : eq, box: /box|bench|chair/.test(n), extra: extra(n) };
  }],
  // upper push
  ['dip', /\bdips?\b|dip machine/, 'dip', n => ({ kind: /bench/.test(n) ? 'bench' : /machine/.test(n) ? 'machine' : /chest/.test(n) ? 'chest' : 'triceps', equip: /weighted/.test(n) ? 'plate' : 'none' })],
  ['push-up', /push[- ]?ups?\b|pushups/, 'pushUp', (n, eq) => ({ kind: /knee/.test(n) ? 'knee' : /incline/.test(n) ? 'incline' : /feet elevated|decline/.test(n) ? 'decline' : /exercise ball/.test(n) ? 'ball' : 'std', grip: /wide/.test(n) ? 'wide' : /close|triceps position/.test(n) ? 'close' : 'std', equip: /dumbbell/.test(n) ? 'dumbbell' : 'none' })],
  ['fly', /fly|flye|crossover|butterfly|pec deck/, 'fly', (n, eq) => {
    if (/with a twist|external rotation/.test(n)) return null;
    if (/reverse|rear|back flyes/.test(n)) return { _family: 'rearDelt', kind: /machine|pec deck/.test(n) ? 'machine' : /lying|head on bench/.test(n) ? 'prone' : 'bent', single: /one-arm/.test(n), equip: eq };
    const lying = /dumbbell|flat bench cable|incline cable flye/.test(n);
    return { kind: /pec deck|butterfly/.test(n) ? 'machine' : lying ? (/cable/.test(n) ? 'lyingCable' : 'lying') : 'cable', path: /high to low/.test(n) ? 'high' : /low to high|low cable/.test(n) ? 'low' : 'mid', angle: angle(n), single: /single|one-arm/.test(n), equip: eq };
  }],
  ['horizontal press', /bench press|chest press|floor press|machine bench|smith (machine )?(bench|decline|incline|close)|decline smith press|board press|pin presses|close-grip (dumbbell|ez-bar) press|incline dumbbell (press|bench)|hammer grip incline|decline dumbbell bench|leg-over floor|chain press|reverse triceps bench/, 'benchPress', (n, eq) => ({
    kind: /floor press/.test(n) ? 'floor' : /standing cable|^cable chest press/.test(n) ? 'standingCable' : /resistance band chest/.test(n) ? 'band' : /machine|leverage/.test(n) && !/smith/.test(n) ? 'machine' : 'lying',
    angle: angle(n), equip: /cable/.test(n) ? 'cable' : eq === 'ez' ? 'barbell' : eq, extra: extra(n), single: /one arm|one-arm/.test(n) })],
  ['overhead press', /shoulder press|military press|\(military\) press|arnold|push press|seated dumbbell press|standing (alternating |palms?-in |palm-in one-arm )?dumbbell press|kettlebell (seated|arnold) press|kettlebell military|alternating kettlebell press|kettlebell para press/, 'overheadPress', (n, eq) => ({
    seated: /seated|machine|leverage/.test(n), push: /push press/.test(n), single: /one-arm|one arm|single/.test(n), alternate: /alternat/.test(n), arnold: /arnold/.test(n), equip: eq })],
  ['lateral raise', /lateral raise|side lateral|side laterals|lateral - with bands|lateral raise - with bands|low-pulley side lateral|^scaption|dumbbell scaption/, 'lateralRaise', (n, eq) => {
    if (/bent over|rear/.test(n)) return { _family: 'rearDelt', kind: /lying/.test(n) ? 'prone' : 'bent', single: /one-arm/.test(n), equip: eq };
    return { seated: /seated/.test(n), single: /one-arm|single/.test(n), scaption: /scaption/.test(n), equip: eq };
  }],
  ['front raise', /front .*raise|front raise|front plate raise|front cable raise|straight raises on incline|front delt raise above head|front barbell raise over head/, 'frontRaise', (n, eq) => {
    if (/incline/.test(n)) return null;
    return { overhead: /above head|over head/.test(n), alternate: /two-dumbbell/.test(n) ? false : false, single: false, seated: /seated/.test(n), equip: eq };
  }],
  ['rear delt', /rear delt (fly|raise)|reverse fly|reverse flyes|back flyes|reverse machine flyes|reverse pec deck|rear lateral raise|rear delt raise|bent over rear delt|seated bent-over rear delt/, 'rearDelt', (n, eq) => ({ kind: /machine|pec deck/.test(n) ? 'machine' : /lying|head on bench/.test(n) ? 'prone' : 'bent', single: /one-arm/.test(n), equip: eq })],
  ['face pull', /face pull|rope rear-delt rows/, 'facePull', (n, eq) => ({ equip: eq })],
  ['band pull apart', /band pull apart/, 'pullApart'],
  ['shoulder rotation', /external rotation|internal rotation/, 'rotation', (n, eq) => ({ internal: /internal/.test(n), equip: /band/.test(n) ? 'band' : /cable/.test(n) ? 'cable' : eq === 'cable' ? 'cable' : eq === 'band' ? 'band' : /^external rotation$/.test(n) ? 'dumbbell' : eq })],
  ['upright row / high pull', /upright (barbell |cable )?row|upright row|high pull/, 'uprightRow', (n, eq) => ({ single: /one-arm/.test(n), equip: eq })],
  ['shrug', /shrug/, 'shrug', (n, eq) => ({ equip: /calf-machine|leverage/.test(n) ? 'machine' : eq })],
  // pulls
  ['straight-arm pulldown', /straight[- ]arm pulldown/, 'straightArm', (n, eq) => ({ rope: /rope/.test(n), equip: eq })],
  ['pulldown', /pulldown|pull-down/, 'pulldown', (n, eq) => ({ grip: /wide/.test(n) ? 'wide' : /close|v-bar/.test(n) ? 'close' : /neutral/.test(n) ? 'neutral' : 'std', single: /one arm|single/.test(n), equip: eq })],
  ['pull-up', /pull[- ]?ups?\b|pullups|chin-?up|mixed grip chin|v-bar pullup/, 'pullUp', n => ({ kind: /scapular/.test(n) ? 'scapular' : /band assisted/.test(n) ? 'band' : /assisted/.test(n) ? 'assisted' : 'free', grip: /chin|v-bar/.test(n) ? 'close' : /wide/.test(n) ? 'wide' : 'std', weighted: /weighted/.test(n) })],
  ['inverted row', /inverted row|bodyweight mid row|suspended row/, 'invertedRow', n => ({ straps: /straps|suspended/.test(n) })],
  ['row', /\brows?\b|bench pull/, 'row', (n, eq) => {
    const kind = /seated cable|seated one-arm cable|low row|iso row|resistance band row|^seated cable rows$/.test(n) ? 'seated'
      : /chest supported machine/.test(n) ? 'machineChest' : /high row|high pulley row/.test(n) ? 'high'
      : /chest supported dumbbell|dumbbell incline row|lying t-bar|lying cambered|incline bench pull|bench mid rows/.test(n) ? 'chestSupported'
      : /one arm dumbbell row|one-arm kettlebell row|alternating kettlebell row|single arm cable row/.test(n) ? (/cable/.test(n) ? 'seated' : 'oneArm')
      : /bent over|t-bar|long bar|reverse grip bent|smith machine bent|two-arm kettlebell row|rear delt row/.test(n) ? 'bent' : null;
    if (!kind) return null;
    return { kind, single: /one-arm|one arm|single/.test(n) && kind !== 'oneArm', tbar: /t-bar|long bar/.test(n) && kind === 'bent', equip: /iso row|high row|low row|machine/.test(n) && !/smith/.test(n) ? 'machine' : /kneeling.*pulley/.test(n) ? 'cable' : eq };
  }],
  ['pullover', /pullover/, 'pullover', (n, eq) => ({ kind: /machine/.test(n) ? 'machine' : 'lying', bent: /bent-arm/.test(n), equip: eq })],
  // arms
  ['wrist curl', /wrist curl/, 'wristCurl', (n, eq) => /behind the back/.test(n) ? null : ({ palmsDown: /palms-down|palms down/.test(n), equip: eq })],
  ['high cable curl', /high cable curls|overhead cable curl/, 'curlHighCable'],
  ['curl', /curl/, 'curl', (n, eq) => {
    if (/leg|hamstring|wrist|finger|lower back/.test(n)) return null;
    const kind = /preacher|machine bicep|over incline bench/.test(n) ? 'preacher' : /spider|prone incline|lying high bench/.test(n) ? 'spider' : /incline|flexor incline/.test(n) ? 'incline' : /concentration/.test(n) ? 'concentration' : /drag/.test(n) ? 'drag' : 'standing';
    return { kind, seated: /seated/.test(n), single: /one-arm|one arm|single|cross body/.test(n), alternate: /alternate|alternating/.test(n), grip: /hammer|cross body/.test(n) ? 'hammer' : /zottman/.test(n) ? 'zottman' : /reverse/.test(n) ? 'reverse' : 'supinated', equip: /rope/.test(n) ? 'cable' : eq === 'ez' ? 'barbell' : eq };
  }],
  ['triceps pushdown', /pushdown/, 'pushdown', (n, eq) => ({ attach: /rope/.test(n) ? 'rope' : /v-bar/.test(n) ? 'v' : 'bar', single: /single|one arm/.test(n), equip: eq })],
  ['triceps kickback', /tricep.*kickback|bent-over (one|two)-arm dumbbell triceps extension/, 'tricepsKickback', n => ({ two: /two-arm/.test(n), seated: /seated/.test(n), equip: 'dumbbell' })],
  ['lying triceps extension', /skull ?crusher|lying (ez|dumbbell|close-grip barbell|triceps)|lying ez bar|decline (ez bar|dumbbell) triceps|incline barbell triceps|cable lying triceps|one arm (pronated|supinated) dumbbell triceps|tricep extension -pronated/, 'lyingExt', (n, eq) => ({ angle: angle(n), single: /one arm/.test(n), equip: eq === 'ez' ? 'barbell' : eq })],
  ['machine triceps extension', /machine triceps extension/, 'padTricepsExt'],
  ['overhead triceps extension', /overhead (cable |barbell )?triceps? extension|triceps overhead extension|kneeling cable triceps|standing dumbbell triceps extension|standing one-arm dumbbell triceps|dumbbell one-arm triceps extension|seated triceps press|towel triceps|cable rope overhead|kettlebell overhead triceps|cable one arm tricep extension/, 'overheadExt', (n, eq) => ({ kneeling: /kneeling/.test(n), seated: /seated/.test(n), single: /one-arm|one arm/.test(n), equip: /towel/.test(n) ? 'towel' : /rope|cable/.test(n) ? 'cable' : eq })],
];

function classify(ex) {
  const r = classifyBase(ex);
  if (r.supported) return r;
  const special = EXT.reasonFor(String(ex.englishName || ex.name || '').toLowerCase().trim());
  return special ? { supported: false, reason: special, rule: 'special' } : r;
}
function classifyBase(ex) {
  const n = String(ex.englishName || ex.name || '').toLowerCase().trim();
  const e = ex.equipment;
  const reg = REG.lookup(n);
  if (reg) return { supported: true, family: reg.family, variant: { entry: reg.entry, equip: 'per-entry' }, rule: `entry:${n}`, extra: { motion: REG.motionOf(reg.entry), flags: reg.entry.fl || [] }, reg: true };
  const x = EXT_RULES.get(n);
  if (x) return { supported: true, family: x.family, variant: { ...x.variant }, rule: `exact:${n}`, extra: x.extra };
  for (const [re, reason] of EXCLUDE) {
    if (reason === '__STRETCH_CHECK__') continue;
    if (re.test(n) && !/clean deadlift|snatch deadlift|front squat \(clean grip\)/.test(n)) return { supported: false, reason, rule: re.source.slice(0, 60) };
  }
  for (const [label, re, fam, vf] of RULES) {
    if (!re.test(n)) continue;
    const eq = eqOf(n, e);
    const v = vf ? vf(n, eq, ex) : {};
    if (v === null) return { supported: false, reason: `name matched "${label}" but the specific variant is not modelled`, rule: label };
    const family = v._family || fam;
    if (v.equip === undefined) v.equip = eq;
    return { supported: true, family, variant: v, rule: label };
  }
  const stretch = EXCLUDE.find(([, r]) => r === '__STRETCH_CHECK__')[0];
  if (stretch.test(n)) return { supported: false, reason: 'stretch/mobility drill without a validated pose model', rule: 'stretch' };
  return { supported: false, reason: 'no exercise-specific movement family matched; not approximated', rule: null };
}

function describe(family, v) {
  const bits = [];
  if (v.equip && !['bodyweight', 'unspecified', 'none', 'wheel'].includes(v.equip)) bits.push(`equipment: ${v.equip}`);
  for (const k of ['kind', 'load', 'stance', 'path', 'grip', 'attach']) if (v[k] && v[k] !== 'std') bits.push(`${k}: ${v[k]}`);
  if (v.angle) bits.push(v.angle > 0 ? 'incline' : 'decline');
  for (const k of ['seated', 'single', 'alternate', 'push', 'box', 'jump', 'kneeling', 'internal', 'adduct', 'decline', 'situp', 'rotate', 'lift', 'run', 'incline', 'weighted']) if (v[k] === true) bits.push(k);
  if (v.extra) bits.push(`accommodating: ${v.extra}`);
  return DESC[family] + (bits.length ? ` Variant — ${bits.join(', ')}.` : '');
}

/** @returns {null | {id, family, view, motion, description, variant, rule, rationale, flags}} */
export function motionSpec(ex) {
  const c = classify(ex);
  if (!c.supported) return null;
  const { family, variant } = c;
  if (!F[family]) return null;
  const flags = ['schematic-not-trainer-certified', 'imagery-not-human-reviewed'];
  if (variant.equip === 'unspecified') flags.push('equipment-unspecified-in-metadata');
  if (variant.single || /one-arm|one arm|single/.test(String(ex.englishName).toLowerCase())) flags.push('one-side-shown-switch-sides');
  if (['fly', 'lateralRaise', 'rearDelt'].includes(family) && variant.kind !== 'machine' && variant.kind !== 'cable') flags.push('arc-shown-in-frontal-view');
  if (GRIP_FAMILIES.has(family) && gripOf(String(ex.englishName).toLowerCase())) flags.push('grip-shown-as-inset-glyph');
  const motion = EXT.motionFor(family, variant, c.extra || {}) || (STATIC.has(family) ? 'static-hold' : CYCLIC.has(family) ? 'cyclic' : 'dynamic');
  if (c.extra?.flags) flags.push(...c.extra.flags);
  if (family === 'olympic' && /snatch/.test(variant.lift)) flags.push('wide-grip-foreshortening-not-shown');
  if (family === 'sled' || family === 'foamRoll') flags.push('travel-shown-by-scrolling-floor-or-rolling-body');
  if (['rowErg', 'skiErg'].includes(family)) flags.push('recovery-shown-as-reversed-drive');
  if (['fly', 'rearDelt'].includes(family) && variant.kind === 'machine') flags.push('top-view-looking-down-chest-faces-bottom');
  const stages = c.reg ? REG.stages(variant.entry) : EXT.stagesFor(family, variant);
  return {
    id: ex.id, family, view: c.reg ? (variant.entry.v || 'side') : (['fly', 'rearDelt'].includes(family) && variant.kind === 'machine') ? 'top' : VIEW[family] || 'side', motion,
    playback: PLAYBACK[motion],
    ...(stages && motion === 'sequence' ? { stages } : {}),
    description: (c.reg ? `${DESC[family]} ${variant.entry.d}` : describe(family, variant)) + (motion === 'static-hold' ? ' Phase 0→1 shows entry into the hold; do not loop as repetitions.' : ''),
    variant: c.reg ? { entry: variant.entry.n } : variant, rule: c.rule,
    rationale: `englishName "${ex.englishName}" matched rule "${c.rule}" (metadata equipment: ${ex.equipment}); family "${family}" chosen from the named movement pattern, not from muscle group.`,
    flags,
  };
}
/** How a caller should drive `phase` for each motion type. */
export const PLAYBACK = Object.freeze({
  dynamic: { mode: 'rep', phase: '0 = start posture, 1 = end of the working movement', drive: 'ease 0→1→0 per repetition' },
  'static-hold': { mode: 'enter-hold', phase: '0 = neutral start, 1 = settled hold', drive: 'ease 0→1 once, then hold at 1 (no repetitions)' },
  cyclic: { mode: 'loop', phase: 'fraction of ONE FULL cycle; phase 1 renders exactly like phase 0', drive: 'advance linearly and wrap (phase % 1); never ping-pong' },
  sequence: { mode: 'sequence', phase: 'progress through the named stages (spec.stages[].at)', drive: 'play 0→1 linearly once per repetition, then cut back to 0; do not play backwards' },
});
export function unsupportedReason(ex) { const c = classify(ex); return c.supported && F[c.family] ? null : c.reason; }

// Grip inset (top-right, no text): bar with hand marks at the named width; palm ticks up = supinated, down = pronated, side = neutral.
function gripOf(n) {
  const w = /wide/.test(n) ? 'wide' : /close|narrow/.test(n) ? 'close' : /medium/.test(n) ? 'medium' : null;
  const o = /reverse|pronated|palms-down|overhand/.test(n) ? 'pronated' : /underhand|supinated|palms-up|chin/.test(n) ? 'supinated' : /neutral|hammer|palms? ?-?in|v-bar|rope/.test(n) ? 'neutral' : null;
  return w || o ? { width: w, orient: o } : null;
}
function gripGlyph(g) {
  const half = { wide: 95, close: 35, medium: 62 }[g.width] || 62, cx = 1240, cy = 215;
  const tick = x => g.orient === 'neutral' ? seg([x, cy - 22], [x, cy + 22], C.coral, 10) : seg([x, cy], [x, cy + (g.orient === 'supinated' ? -26 : 26)], C.coral, 10);
  return box(1120, 180, 240, 70, '#EEE8DC', 14) + seg([cx - 105, cy], [cx + 105, cy], C.grey, 8) + dot([cx - half, cy], 13, C.ink) + dot([cx + half, cy], 13, C.ink) + (g.orient ? tick(cx - half) + tick(cx + half) : '');
}
const GRIP_FAMILIES = new Set(['benchPress', 'row', 'curl', 'pulldown', 'pullUp', 'pushdown', 'uprightRow', 'lyingExt', 'pushUp', 'overheadPress', 'shrug', 'invertedRow', 'wristCurl']);

/** phase in [0,1]: 0 = start position, 1 = end of movement / settled hold. */
export function renderMotionDiagram(ex, phase) {
  const spec = motionSpec(ex);
  if (!spec) return null;
  let p = clamp(Number(phase) || 0, 0, 1);
  if (spec.motion === 'cyclic') {
    const c = p >= 1 ? 0 : p, mode = REG.families[spec.family] ? 'native' : CYCLE_MODE[spec.family];
    if (!mode) throw new Error(`cyclic family ${spec.family} has no cycle mode`);
    p = mode === 'angle' ? 2 * c : mode === 'pp' ? (1 - Math.cos(2 * Math.PI * c)) / 2 : c;
  }
  const g = GRIP_FAMILIES.has(spec.family) ? gripOf(String(ex.englishName).toLowerCase()) : null;
  const body = (REG.families[spec.family] ? REG.engine.render(REG.lookup(String(ex.englishName).toLowerCase().trim()).entry, p) : F[spec.family](p, spec.variant)) + (g ? gripGlyph(g) : '');
  return `<g data-motion-family="${spec.family}" transform="${TRANSFORM}">${body}</g>`;
}

export const MOTION_FAMILIES = Object.freeze(Object.keys(DESC));
export const STATIC_HOLD_FAMILIES = Object.freeze([...STATIC]);
export const CYCLIC_FAMILIES = Object.freeze([...CYCLIC, 'sled', 'foamRoll']);
export const SEQUENCE_FAMILIES = Object.freeze(['olympic', 'jump', 'medBall']);
export const DIAGRAM_DISCLAIMER = 'Schematic articulated diagram; not trainer-certified and not human-reviewed. Unsupported exercises return null.';

export function capabilityReport(list) {
  const map = {}, familyCounts = {}, unsupported = [];
  for (const ex of list) {
    const s = motionSpec(ex);
    if (s) { map[ex.id] = { englishName: ex.englishName, family: s.family, view: s.view, motion: s.motion, rule: s.rule, variant: s.variant, rationale: s.rationale, flags: s.flags }; familyCounts[s.family] = (familyCounts[s.family] || 0) + 1; }
    else unsupported.push({ id: ex.id, englishName: ex.englishName, reason: unsupportedReason(ex) });
  }
  return { total: list.length, supported: Object.keys(map).length, unsupportedCount: unsupported.length, familyCounts, unsupported, map, disclaimer: DIAGRAM_DISCLAIMER };
}

// CLI: node exercise-motion-diagrams.mjs [--write-map]
if (import.meta.url === `file://${process.argv[1]}`) {
  const { readFile, writeFile } = await import('node:fs/promises');
  const list = JSON.parse(await readFile('generated-artifacts/exercise-media/all-guides.json', 'utf8'));
  const rep = capabilityReport(list);
  console.log(JSON.stringify({ total: rep.total, supported: rep.supported, unsupported: rep.unsupportedCount, familyCounts: rep.familyCounts }, null, 1));
  if (process.argv.includes('--write-map')) {
    await writeFile('artifacts/api-server/scripts/exercise-motion-map.json', JSON.stringify(rep, null, 1) + '\n');
    console.log('wrote artifacts/api-server/scripts/exercise-motion-map.json');
  }
}
