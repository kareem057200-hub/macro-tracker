// Extra movement families for exercise-motion-diagrams.mjs:
//   staged Olympic lifts, plyometric jumps, medicine-ball throws, sled work,
//   foam rolling and a handful of unambiguous stretches.
// Pure ESM. Primitives are injected by the main module (no circular import).
// Every pose is keyframed from the retained public-domain source instructions
// (generated-artifacts/exercise-catalog/source-public-domain.json). Limbs are still
// solved by two-link IK in the main module, so segment lengths stay constant.

export function createExtraFamilies(X) {
  const { C, G, lerp, mix, add, sub, polar, lean, dist, seg, dot, ring, box, floor, EQ, load, scene, P } = X;
  const smooth = u => u * u * (3 - 2 * u);
  const SCALE = 'translate(650,915) scale(0.88) translate(-650,-915)'; // keeps overhead bars & flight inside the canvas
  const wrap = svg => `<g transform="${SCALE}">${svg}</g>`;

  // ---------- keyframe engine ----------
  // keyframes carry forward any field they omit; numbers and [x,y] pairs interpolate (smoothstep per segment).
  function seq(list) {
    const out = []; let prev = { ...DEF };
    for (const k of list) { prev = { ...prev, ...k }; out.push(prev); }
    return out;
  }
  function at(keys, p) {
    if (p <= keys[0].t) return keys[0];
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1], b = keys[i];
      if (p <= b.t) {
        const u = smooth((p - a.t) / ((b.t - a.t) || 1)), o = {};
        for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
          const x = a[k], y = b[k];
          if (typeof x === 'number' && typeof y === 'number') o[k] = mix(x, y, u);
          else if (Array.isArray(x) && Array.isArray(y)) o[k] = lerp(x, y, u);
          else o[k] = u < .5 ? (x ?? y) : (y ?? x);
        }
        return o;
      }
    }
    return keys[keys.length - 1];
  }
  const stagesOf = keys => keys.filter(k => k.name).map(k => ({ at: Math.round(k.t * 1000) / 1000, name: k.name }));
  const DEF = { a: .05, nf: [620, G], ff: [642, G], tv: [40, 8], kh: [150, 140], eh: [-10, 110] };
  // pose -> {hip, sh, legs, arms}; hand from absolute `hand` or shoulder-relative `hr`
  function pose(k) {
    const hip = k.hip, sh = k.sh || lean(hip, k.a);
    const hand = k.hr ? add(sh, k.hr) : k.hand;
    const hand0 = k.hr0 ? add(sh, k.hr0) : k.hand0 || add(hand, [10, 0]);
    const legs = [
      { to: k.ff, hint: add(hip, k.khf || k.kh), toe: add(k.ff, k.tvf || k.tv), noFloor: true },
      { to: k.nf, hint: add(hip, k.kh), toe: add(k.nf, k.tv), noFloor: true },
    ];
    const arms = [{ to: hand0, hint: add(sh, k.eh0 || k.eh) }, { to: hand, hint: add(sh, k.eh) }];
    return { hip, sh, legs, arms };
  }
  const draw = (k, back, front, focus) => { const f = pose(k); return scene(back || '', { ...f, focus }, front); };
  const bar = J => load('barbell', J.hands[1]);

  // ================= OLYMPIC (staged sequence) =================
  const O = {
    setup: { hip: [515, 750], a: 1.0, hand: [650, 866], kh: [160, 60], eh: [-10, 100] },
    knee: { hip: [555, 690], a: .85, hand: [662, 776] },
    hangKnee: { hip: [560, 684], a: .8, hand: [665, 760], kh: [160, 60], eh: [-10, 100] },
    hang: { hip: [612, 617], a: .08, hand: [634, 636], kh: [150, 140], eh: [-10, 100] },
    hangHip: { hip: [600, 640], a: .25, hand: [648, 668], kh: [150, 120], eh: [-10, 100] },
    power: { hip: [592, 650], a: .3, hand: [650, 672], kh: [150, 120], eh: [-10, 100] },
    ext: { hip: [628, 592], a: -.12, hand: [648, 596], nf: [624, G - 30], ff: [646, G - 30], tv: [38, 30], kh: [150, 140], eh: [-10, 100] },
    pullC: { hip: [610, 622], a: 0, hand: [660, 470], nf: [620, G - 10], ff: [642, G - 10], tv: [40, 12], eh: [-60, -10] },
    pullS: { hip: [606, 630], a: 0, hand: [640, 420], nf: [620, G - 10], ff: [642, G - 10], tv: [40, 12], eh: [-40, -60] },
    rackPow: { hip: [565, 705], a: .32, hand: [672, 488], nf: [620, G], ff: [642, G], tv: [40, 8], kh: [160, 60], eh: [115, 25] },
    rackSq: { hip: [525, 778], a: .32, hand: [632, 560], nf: [620, G], ff: [642, G], tv: [40, 8], kh: [170, 20], eh: [115, 25] },
    rackSplit: { hip: [612, 712], a: .05, hand: [663, 483], nf: [770, G], ff: [455, G], tv: [40, 8], tvf: [36, 14], kh: [170, 30], khf: [-20, 150], eh: [115, 25] },
    rackStand: { hip: [612, 617], a: .05, hand: [663, 388], nf: [620, G], ff: [642, G], tv: [40, 8], kh: [150, 140], khf: undefined, tvf: undefined, eh: [115, 25] },
    ohPow: { hip: [560, 705], a: .3, hand: [612, 272], nf: [620, G], ff: [642, G], tv: [40, 8], kh: [160, 60], eh: [-10, -120] },
    ohSq: { hip: [528, 778], a: .2, hand: [606, 340], nf: [620, G], ff: [642, G], tv: [40, 8], kh: [170, 20], eh: [-10, -120] },
    ohSplit: { hip: [612, 690], a: .03, hand: [612, 243], nf: [770, G], ff: [455, G], tv: [40, 8], tvf: [36, 14], kh: [170, 30], khf: [-20, 150], eh: [-10, -120] },
    ohStand: { hip: [612, 617], a: .05, hand: [616, 172], nf: [620, G], ff: [642, G], tv: [40, 8], kh: [150, 140], khf: undefined, tvf: undefined, eh: [-10, -120] },
    ohStraight: { hip: [628, 592], a: -.05, hand: [630, 158], nf: [624, G - 30], ff: [646, G - 30], tv: [38, 30], kh: [150, 140], eh: [-10, -120] },
    dip: { hip: [618, 665], a: .05, hand: [669, 436], kh: [170, 60], eh: [115, 25] },
    drive: { hip: [622, 596], a: .03, hand: [640, 330], nf: [624, G - 28], ff: [646, G - 28], tv: [38, 28], kh: [150, 140], eh: [90, -40] },
    pressMid: { hip: [612, 617], a: .05, hand: [640, 290], eh: [70, 30] },
  };
  const K = (t, name, k) => ({ t, name, ...k });
  const pullFrom = (start, startName, catchK, catchName, standK, opts = {}) => {
    const pull = opts.snatch ? O.pullS : O.pullC;
    const first = start === O.setup ? [K(0, startName, O.setup), K(.16, 'first pull: bar passes knees', O.knee), K(.3, 'power position: bar at mid-thigh', O.power)]
      : start === O.hangKnee ? [K(0, startName, O.hangKnee), K(.22, 'power position: bar at mid-thigh', O.power)]
        : start === O.hangHip ? [K(0, startName, O.hangHip), K(.15, 'dip: bar at hips', O.power)]
          : [K(0, startName, O.hang), K(.18, 'hinge to power position', O.power)];
    const base = first[first.length - 1].t;
    return seq([...first,
      K(base + .14, 'triple extension + shrug (on toes)', O.ext),
      K(base + .25, opts.snatch ? 'pull under: elbows high and out' : 'pull under: elbows high', pull),
      K(base + .43, catchName, catchK),
      K(1, 'stand up and stabilise', standK)]);
  };
  const jerkFrom = (t0, catchK, catchName, standK = O.ohStand) => [
    K(t0, 'front rack, feet under hips', O.rackStand),
    K(t0 + (1 - t0) * .25, 'dip: knees forward, torso vertical', O.dip),
    K(t0 + (1 - t0) * .45, 'drive: extend hips, knees, ankles', O.drive),
    K(t0 + (1 - t0) * .7, catchName, catchK),
    K(1, 'recover: feet back under hips, bar locked overhead', standK)];
  const compress = (keys, t1) => keys.map(k => ({ ...k, t: k.t * t1 }));
  const OLY = {
    clean: () => pullFrom(O.setup, 'setup: bar over midfoot, back flat', O.rackSq, 'receive in front squat, bar racked on shoulders', O.rackStand),
    powerClean: () => pullFrom(O.setup, 'setup: bar over midfoot, back flat', O.rackPow, 'receive above parallel, bar racked', O.rackStand),
    splitClean: () => pullFrom(O.setup, 'setup: bar over midfoot, back flat', O.rackSplit, 'receive in split, bar racked', O.rackStand),
    hangClean: () => pullFrom(O.hang, 'hang: bar at mid-thigh, torso slightly forward', O.rackSq, 'receive in front squat, bar racked', O.rackStand),
    hangCleanKnee: () => pullFrom(O.hangKnee, 'hang: bar just below the knees', O.rackSq, 'receive in front squat, bar racked', O.rackStand),
    cleanBlocks: () => pullFrom(O.hangKnee, 'bar on blocks at knee height', O.rackSq, 'receive in front squat, bar racked', O.rackStand),
    powerCleanBlocks: () => pullFrom(O.hangKnee, 'bar on blocks at knee height', O.rackPow, 'receive above parallel, bar racked', O.rackStand),
    snatch: () => pullFrom(O.setup, 'setup: wide grip, bar over midfoot', O.ohSq, 'receive in overhead squat, arms locked', O.ohStand, { snatch: true }),
    powerSnatch: () => pullFrom(O.setup, 'setup: wide grip, bar over midfoot', O.ohPow, 'receive above parallel, arms locked', O.ohStand, { snatch: true }),
    splitSnatch: () => pullFrom(O.setup, 'setup: wide grip, bar over midfoot', O.ohSplit, 'receive in split, arms locked', O.ohStand, { snatch: true }),
    hangSnatch: () => pullFrom(O.hangHip, 'hang: wide grip, bar at hips', O.ohSq, 'receive as low as possible, arms locked', O.ohStand, { snatch: true }),
    hangSnatchKnee: () => pullFrom(O.hangKnee, 'hang: wide grip, bar below knees', O.ohSq, 'receive as low as possible, arms locked', O.ohStand, { snatch: true }),
    snatchBlocks: () => pullFrom(O.hangKnee, 'bar on blocks at knee height, wide grip', O.ohSq, 'receive as low as possible, arms locked', O.ohStand, { snatch: true }),
    powerSnatchBlocks: () => pullFrom(O.hangKnee, 'bar on blocks at knee height, wide grip', O.ohPow, 'receive above full squat, arms locked', O.ohStand, { snatch: true }),
    muscleSnatch: () => seq([K(0, 'setup: wide grip, bar over midfoot', O.setup), K(.16, 'first pull', O.knee), K(.3, 'power position', O.power), K(.48, 'extension on toes', O.ext), K(.68, 'bar continues up, elbows high, no re-bend', { ...O.pullS, nf: [624, G - 20], ff: [646, G - 20], tv: [38, 22] }), K(1, 'press-out overhead with straight legs', O.ohStraight)]),
    cleanPull: () => seq([K(0, 'setup: bar over midfoot', O.setup), K(.3, 'first pull: bar passes knees', O.knee), K(.6, 'power position', O.power), K(1, 'full extension + shrug on toes', O.ext)]),
    snatchPull: () => seq([K(0, 'setup: wide grip', O.setup), K(.3, 'first pull: bar passes knees', O.knee), K(.6, 'power position', O.power), K(1, 'full extension + shrug on toes', O.ext)]),
    cleanShrug: () => seq([K(0, 'hang: bar at mid-thigh', O.power), K(1, 'shrug with hip/ankle extension', O.ext)]),
    powerJerk: () => seq(jerkFrom(0, O.ohPow, 'receive in partial squat, arms locked')),
    splitJerk: () => seq(jerkFrom(0, O.ohSplit, 'receive in split, arms locked')),
    squatJerk: () => seq(jerkFrom(0, O.ohSq, 'receive in full squat, arms locked')),
    jerkDipSquat: () => seq([K(0, 'front rack, feet under hips', O.rackStand), K(1, 'dip: knees forward, torso vertical', O.dip)]),
    cleanAndJerk: () => seq([...compress(OLY.clean(), .55).map(k => ({ ...k, name: k.name && 'clean — ' + k.name })), ...jerkFrom(.62, O.ohSplit, 'jerk — receive in split, arms locked').slice(1)]),
    cleanAndPress: () => seq([...compress(OLY.clean(), .62).map(k => ({ ...k, name: k.name && 'clean — ' + k.name })), K(.8, 'strict press: bar passes face, feet still', O.pressMid), K(1, 'press locked out overhead', O.ohStand)]),
  };
  const DYNAMIC_OLY = new Set(['jerkDipSquat', 'cleanShrug']);
  const families = {}, desc = {}, stages = {}, motion = {}, view = {};

  families.olympic = (p, v) => {
    const keys = OLY[v.lift]();
    const k = at(keys, p);
    const blocks = /Blocks$/.test(v.lift) ? box(612, 806, 106, G - 806, C.light, 4) : '';
    return wrap(floor + draw(k, blocks, bar, ['leg', 'torso']));
  };
  desc.olympic = 'Staged barbell lift: the phase walks through the named stages (setup → pulls → extension → pull-under → receive → recover). Bar stays in the hands; side view.';

  // ================= PLYOMETRIC JUMPS =================
  const J0 = { hip: [612, 617], a: .05, nf: [620, G], ff: [642, G], tv: [40, 8], kh: [150, 140], eh: [-10, 110] };
  const box170 = (x0) => box(x0, G - 170, 200, 170, C.light, 6);
  const JUMP = {
    squatJump: (arms) => seq([
      K(0, 'stand, feet shoulder width', { ...J0, hr: arms }), K(.3, 'squat to thighs parallel', { hip: [505, 765], a: .5 }),
      K(.5, 'explode: extend hips, knees, ankles', { hip: [624, 600], a: .05, nf: [624, G - 30], ff: [646, G - 30], tv: [38, 30] }),
      K(.68, 'flight: legs extended, toes pointed', { hip: [620, 520], nf: [622, G - 110], ff: [644, G - 110], tv: [34, 32] }),
      K(.85, 'land softly through the balls of the feet', { hip: [580, 700], a: .35, nf: [620, G], ff: [642, G], tv: [40, 8] }),
      K(1, 'stand', { hip: [612, 617], a: .05 })]),
    tuck: () => seq([
      K(0, 'stand, hands at chest height palms down', { ...J0, hr: [100, 60], eh: [60, 110] }), K(.22, 'quick dip to quarter squat', { hip: [570, 690], a: .3 }),
      K(.4, 'explode upward', { hip: [624, 590], a: .05, nf: [624, G - 32], ff: [646, G - 32], tv: [38, 30] }),
      K(.6, 'drive knees to the chest', { hip: [620, 500], a: .15, nf: [610, 690], ff: [632, 690], tv: [36, 20], kh: [175, -30] }),
      K(.8, 'land in a quarter squat', { hip: [575, 690], a: .3, nf: [620, G], ff: [642, G], tv: [40, 8], kh: [150, 140] }),
      K(1, 'stand', { hip: [612, 617], a: .05 })]),
    box: (over) => seq([
      K(0, 'stand facing the box', { ...J0, hip: [512, 617], nf: [520, G], ff: [542, G], hr: [8, 232] }),
      K(.25, 'short squat, arms swing back', { hip: [440, 720], a: .75, hr: [-90, 200], eh: [-30, 100] }),
      K(.45, 'take off: arms forward and up', { hip: [560, 600], a: .2, nf: [560, G - 30], ff: [580, G - 30], tv: [38, 30], hr: [120, -170], eh: [60, -20] }),
      K(.65, over ? 'clear the bench, knees up' : 'tuck knees above the box', { hip: [660, 480], a: .25, nf: [740, G - 230], ff: [762, G - 230], kh: [170, 40], hr: [160, 40], eh: [40, 120] }),
      ...(over ? [K(.85, 'land past the bench, knees bent', { hip: [890, 700], a: .4, nf: [960, G], ff: [982, G], tv: [40, 8], hr: [150, 120] }), K(1, 'stand', { hip: [952, 617], a: .05, hr: [8, 232] })]
        : [K(.85, 'land on the box with both feet, knees bent', { hip: [720, 620], a: .4, nf: [790, G - 178], ff: [812, G - 178], tv: [40, 8], hr: [150, 120] }), K(1, 'stand tall on the box', { hip: [782, 447], a: .05, hr: [8, 232] })]),
    ]),
    long: () => seq([
      K(0, 'partial squat stance', { ...J0, hip: [352, 617], nf: [360, G], ff: [382, G], hr: [8, 232] }),
      K(.25, 'countermovement: arms swing back', { hip: [285, 720], a: .75, hr: [-90, 200], eh: [-30, 100] }),
      K(.42, 'take off forward, arms drive forward', { hip: [420, 610], a: .6, nf: [380, G - 25], ff: [402, G - 25], tv: [38, 25], hr: [170, -130], eh: [60, -20] }),
      K(.62, 'flight: bring feet out in front', { hip: [600, 560], a: .55, nf: [760, 700], ff: [782, 700], tv: [40, 0], kh: [150, -60], hr: [200, 40], eh: [60, 100] }),
      K(.82, 'land with feet forward, knees bent', { hip: [700, 770], a: .7, nf: [800, G], ff: [822, G], tv: [40, 8], kh: [160, 40], hr: [200, 80] }),
      K(1, 'stand', { hip: [792, 617], a: .05, hr: [8, 232], kh: [150, 140] })]),
    depth: () => seq([
      K(0, 'stand on the first box', { ...J0, hip: [402, 447], nf: [410, G - 178], ff: [432, G - 178], hr: [8, 232] }),
      K(.22, 'step off and drop', { hip: [520, 560], a: .1, nf: [540, G - 90], ff: [562, G - 90], tv: [36, 26] }),
      K(.42, 'land between boxes, hips and knees flex', { hip: [560, 750], a: .55, nf: [640, G], ff: [662, G], tv: [40, 8], kh: [160, 40], hr: [-60, 210], eh: [-30, 100] }),
      K(.6, 'explode up', { hip: [690, 600], a: .2, nf: [690, G - 30], ff: [712, G - 30], tv: [38, 30], kh: [150, 140], hr: [120, -170], eh: [60, -20] }),
      K(.78, 'tuck over the second box', { hip: [800, 470], a: .25, nf: [880, G - 230], ff: [902, G - 230], kh: [170, 40], hr: [160, 40], eh: [40, 120] }),
      K(1, 'land softly on the second box', { hip: [880, 620], a: .4, nf: [950, G - 178], ff: [972, G - 178], tv: [40, 8], hr: [150, 120] })]),
    // split jump: same lead leg; scissors: lead leg switches each rep (cyclic over two jumps)
    split: (switching) => {
      const L1 = { hip: [615, 765], a: .04, nf: [770, G], ff: [470, G], tv: [40, 8], tvf: [36, 14], kh: [165, 20], khf: [-10, 150], hr: [20, 225], eh: [-10, 110] };
      const L2 = { ...L1, nf: [470, G], ff: [770, G], tv: [36, 14], tvf: [40, 8], kh: [-10, 150], khf: [165, 20] };
      const air = { hip: [615, 560], a: .04, nf: [620, G - 60], ff: [642, G - 60], tv: [36, 28], tvf: [36, 28], kh: [150, 140], khf: [150, 140], hr: [130, -150], eh: [60, -20] };
      if (!switching) return seq([K(0, 'lunge stance, rear knee near floor', L1), K(.3, 'drive up through both legs', { hip: [615, 640], nf: [700, G - 30], ff: [540, G - 30], hr: [100, 180] }), K(.5, 'bring feet together in the air', air), K(.75, 'split the feet back out', { ...L1, hip: [615, 600], nf: [760, G - 40], ff: [480, G - 40] }), K(1, 'land in the same lunge', L1)]);
      return seq([K(0, 'lunge stance', L1), K(.25, 'jump: switch legs in the air', air), K(.5, 'land in the opposite lunge', L2), K(.75, 'jump: switch back', air), K(1, 'land in the first lunge', L1)]);
    },
  };
  families.jump = (p, v) => {
    const keys = v.kind === 'squatJump' ? JUMP.squatJump(v.load === 'barbell' ? [-14, -6] : [60, 40]) : v.kind === 'split' ? JUMP.split(v.switching) : JUMP[v.kind](v.over);
    const k = at(keys, v.kind === 'split' && v.switching ? p % 1 : p);
    const ek = v.load === 'barbell' ? { ...k, eh: [-40, 80] } : v.kind === 'squatJump' ? { ...k, eh: [60, 120] } : k;
    const back = v.kind === 'box' ? (v.over ? EQ.bench(700, 860, 830) : box170(700)) : v.kind === 'depth' ? box170(260) + box170(840) : '';
    return wrap(floor + draw(ek, back, v.load === 'barbell' ? () => load('barbell', add(pose(ek).sh, [-14, -6])) : null, ['leg']));
  };
  desc.jump = 'Plyometric jump sequence: countermovement, take-off, flight and landing with stable limb lengths; box/bench/platform drawn where the drill uses one.';

  // ================= MEDICINE BALL =================
  const ballSvg = b => dot(b, 32, C.coral) + ring(b, 32, C.ink, 4);
  const MB = {
    chestPass: () => seq([
      K(0, 'hold the ball at the torso', { ...J0, hand: [700, 560], ball: [722, 556], eh: [10, 110] }),
      K(.3, 'pull the ball to the chest', { hand: [690, 470], ball: [714, 466], eh: [-20, 80] }),
      K(.6, 'extend the elbows and release', { hand: [855, 440], ball: [880, 436], eh: [60, 40] }),
      K(1, 'ball travels to partner / wall', { hand: [846, 450], ball: [1260, 420] })]),
    slam: () => seq([
      K(0, 'stand, ball at the waist', { ...J0, hand: [690, 600], ball: [700, 580], eh: [0, 110] }),
      K(.35, 'raise overhead, full extension on toes', { hip: [618, 600], nf: [620, G - 25], ff: [642, G - 25], tv: [38, 25], hand: [640, 178], ball: [642, 150], eh: [10, -110] }),
      K(.6, 'slam: hinge and drive the ball down', { hip: [540, 700], a: .9, nf: [620, G], ff: [642, G], tv: [40, 8], kh: [160, 60], hand: [800, 760], ball: [826, 790], eh: [40, 80] }),
      K(.75, 'ball strikes the floor in front', { ball: [880, G - 32] }),
      K(1, 'receive the bounce and stand', { hip: [612, 617], a: .05, kh: [150, 140], hand: [690, 600], ball: [700, 580], eh: [0, 110] })]),
    overheadThrow: () => seq([
      K(0, 'stand, ball held overhead', { ...J0, hand: [626, 178], ball: [626, 150], eh: [10, -110] }),
      K(.35, 'reach the ball behind the head, lean back, knees soft', { hip: [630, 640], a: -.25, kh: [160, 90], hand: [540, 250], ball: [528, 232], eh: [40, -100] }),
      K(.6, 'throw forward, flexing at the hips', { hip: [600, 630], a: .35, hand: [810, 250], ball: [834, 238], eh: [60, -60] }),
      K(1, 'follow through; ball travels forward', { hand: [830, 520], ball: [1250, 300], eh: [60, 60] })]),
    supineChest: () => seq([
      K(0, 'lie on the back, knees bent, ball on the chest', { sh: [430, 878], hip: [645, 885], nf: [800, G], ff: [822, G], tv: [40, 8], kh: [80, -120], hand: [470, 810], ball: [470, 786], eh: [-40, -20] }),
      K(.45, 'explode: extend the elbows straight up', { hand: [448, 646], ball: [448, 618], eh: [10, -60] }),
      K(1, 'ball released straight up', { hand: [448, 650], ball: [448, 300] })]),
    backward: () => seq([
      K(0, 'squat with the ball between the legs', { ...J0, hip: [520, 740], a: .8, kh: [160, 60], hand: [610, 815], ball: [604, 840], eh: [-10, 110] }),
      K(.5, 'explode to full extension, arms swing up', { hip: [625, 595], a: -.15, nf: [624, G - 28], ff: [646, G - 28], tv: [38, 28], kh: [150, 140], hand: [560, 182], ball: [550, 160], eh: [20, -110] }),
      K(.62, 'release the ball backward overhead', { ball: [470, 170] }),
      K(1, 'ball travels behind', { hand: [575, 200], ball: [160, 330] })]),
  };
  families.medBall = (p, v) => {
    const k = at(MB[v.kind](), p);
    return wrap(floor + draw(k, '', () => ballSvg(k.ball), ['torso', 'arm']));
  };
  desc.medBall = 'Medicine-ball drill sequence: load, throw/slam and release; the ball leaves the hands at the release stage and its flight is drawn.';

  // ================= SLED (cyclic stride) =================
  const ticks = (off) => { let s = ''; for (let i = -1; i < 12; i++) { const x = 160 + i * 120 + off; if (x > 130 && x < 1330) s += seg([x, G + 22], [x + 40, G + 22], C.grey, 6); } return s; };
  const stride = (c, hip, amp, back) => {
    const th = 2 * Math.PI * c, f = th0 => { const s = Math.sin(th0), x = back ? hip[0] + 10 + amp * Math.cos(th0) : hip[0] + 20 - amp * Math.cos(th0); return [x, G - Math.max(0, s) * 60]; };
    return [f(th + Math.PI), f(th)];
  };
  families.sled = (c, v) => {
    const th = 2 * Math.PI * c;
    if (v.kind === 'row') {
      const u = (1 - Math.cos(th)) / 2, hip = [600, 650], sh = lean(hip, .15), hand = lerp([850, 510], [690, 520], u);
      return floor + box(1090, G - 70, 200, 60, C.grey, 6) + dot([1190, G - 90], 28, C.ink) +
        scene('', { hip, sh, legs: [{ to: [645, G], hint: add(hip, [150, 130]) }, { to: [620, G], hint: add(hip, [150, 130]) }], arms: [{ to: add(hand, [6, 0]), hint: add(sh, mix(40, -80, u) > 0 ? [40, 110] : [-80, 40]) }, { to: hand, hint: add(sh, [mix(40, -90, u), mix(110, 40, u)]) }], focus: ['arm'] },
          J => seg(J.hands[1], [1095, G - 50], C.ink, 6) + EQ.handle(J.hands[1]));
    }
    const speed = 600, off = v.kind === 'backward' ? (c * speed) % 120 : -((c * speed) % 120);
    if (v.kind === 'push') {
      const hip = [560, 670], sh = lean(hip, .95), [ff, nf] = stride(c, hip, 150, false);
      return floor + ticks(off) + box(900, G - 70, 260, 60, C.grey, 6) + seg([955, G - 70], [955, 560], C.grey, 16) + dot([1040, G - 100], 30, C.ink) +
        scene('', { hip, sh, legs: [{ to: ff, hint: add(lerp(hip, ff, .5), [90, -20]) }, { to: nf, hint: add(lerp(hip, nf, .5), [90, -20]) }], arms: [{ to: [960, 586] }, { to: [950, 590] }], focus: ['leg'] });
    }
    if (v.kind === 'harness') {
      const hip = [600, 640], sh = lean(hip, .35), [ff, nf] = stride(c, hip, 100, false);
      const swing = Math.cos(th) * .7;
      return floor + ticks(off) + box(130, G - 70, 220, 60, C.grey, 6) + dot([240, G - 100], 30, C.ink) +
        scene(seg([340, G - 50], hip, C.ink, 6), { hip, sh, legs: [{ to: ff, hint: add(lerp(hip, ff, .5), [90, -20]) }, { to: nf, hint: add(lerp(hip, nf, .5), [90, -20]) }], arms: [{ to: polar(sh, 225, Math.PI / 2 - .35 - swing), hint: polar(sh, 120, Math.PI / 2 - swing) }, { to: polar(sh, 225, Math.PI / 2 - .35 + swing), hint: polar(sh, 120, Math.PI / 2 + swing) }], focus: ['leg'] });
    }
    // backward drag: facing the sled (right), stepping backward (left), leaning back
    const hip = [640, 650], sh = lean(hip, -.3), [ff, nf] = stride(c, hip, 100, true);
    return floor + ticks(off) + box(1090, G - 70, 200, 60, C.grey, 6) + dot([1190, G - 100], 30, C.ink) +
      scene('', { hip, sh, legs: [{ to: ff, hint: add(lerp(hip, ff, .5), [90, -20]) }, { to: nf, hint: add(lerp(hip, nf, .5), [90, -20]) }], arms: [{ to: [746, 604] }, { to: [740, 600] }], focus: ['leg'] },
        J => seg(J.hands[1], [1095, G - 50], C.ink, 6));
  };
  desc.sled = 'Sled work: continuous stride cycle (floor marks scroll with travel) or rope row toward the sled.';

  // ================= JACOB'S LADDER (alternating climb on the moving ladder) =================
  families.jacobsLadder = phase => {
    const p = ((phase % 1) + 1) % 1, wave = Math.sin(2 * Math.PI * p);
    const hip = [700, 690 - Math.sin(2 * Math.PI * p) * 12], sh = [600, 560 - Math.sin(2 * Math.PI * p) * 12];
    const rungOffset = (p * 55) % 55;
    let machine = seg([1045, 230], [555, 910], C.grey, 20) + seg([1150, 230], [660, 910], C.grey, 20) +
      seg([520, 918], [760, 918], C.ink, 14) + seg([1015, 245], [1180, 245], C.ink, 14);
    for (let i = -1; i < 14; i++) {
      const y = 275 + i * 55 + rungOffset, x = 1140 - ((y - 230) * 0.72);
      if (y >= 250 && y <= 915) machine += seg([x - 58, y], [x + 58, y], C.light, 12) + seg([x - 58, y], [x + 58, y], C.grey, 4);
    }
    const handA = [545 + wave * 92, 455], handB = [690 - wave * 92, 370];
    const footA = [650 + wave * 68, 860], footB = [790 - wave * 68, 780];
    return floor + machine + scene('', {
      hip, sh,
      legs: [{ to: footA, hint: add(hip, [-35, 110]), toe: [footA[0] + 28, footA[1] - 3] },
        { to: footB, hint: add(hip, [70, 85]), toe: [footB[0] + 28, footB[1] - 3] }],
      arms: [{ to: handA, hint: add(sh, [-35, 65]) }, { to: handB, hint: add(sh, [65, 90]) }],
      focus: ['arm', 'leg'],
    });
  };
  desc.jacobsLadder = 'Cardio climbing machine: alternate opposite hand and foot reaches as the ladder rungs cycle; use a comfortable, controlled pace.';

  // ================= STABILITY-BALL LEG CURL =================
  families.ballLegCurl = phase => {
    const p = phase;
    const shoulder = [435, 806], hip = [650, 790];
    const ankle = lerp([940, 806], [825, 806], p);
    const kneeHint = lerp([795, 790], [755, 700], p);
    const ballCenter = lerp([995, 850], [875, 850], p);
    const ball = dot(ballCenter, 70, C.light) + ring(ballCenter, 65, C.grey, 5) +
      seg(add(ballCenter, [-28, -30]), add(ballCenter, [28, 30]), C.grey, 4);
    return floor + ball + scene('', {
      hip, sh: shoulder,
      legs: [
        { to: ankle, hint: kneeHint, noShoe: true, toe: [ankle[0] + 28, ankle[1] - 8] },
        { to: add(ankle, [8, 5]), hint: add(kneeHint, [8, 4]), noShoe: true, toe: [ankle[0] + 36, ankle[1] - 3] },
      ],
      arms: [{ to: [520, 890], hint: [475, 850] }, { to: [532, 890], hint: [487, 850] }],
      focus: ['leg'],
    });
  };
  desc.ballLegCurl = 'Stability-ball leg curl: raise the hips, draw the ball toward you by bending both knees, then extend with control.';

  // ================= FOAM ROLLING (cyclic roll back & forth) =================
  const roller = c0 => dot(c0, 38, C.light) + ring(c0, 38, C.grey, 6);
  families.foamRoll = (c, v) => {
    const d = mix(-60, 60, (1 - Math.cos(2 * Math.PI * c)) / 2);
    if (v.kind === 'calves' || v.kind === 'hamstring') {
      const ham = v.kind === 'hamstring', hip = [560 + d, ham ? 830 : 800], ankle = [858 + d, ham ? 860 : 840];
      const sh = polar(hip, 215, -2.6), hand = [hip[0] - 200, G];
      const r = ham ? [650, 877] : [770, 877];
      return floor + roller(r) + scene('', { hip, sh, legs: [{ to: add(ankle, [10, -14]), hint: lerp(hip, ankle, .5), noShoe: false, toe: add(ankle, [36, -20]) }, { to: ankle, hint: lerp(hip, ankle, .5), toe: add(ankle, [36, -20]) }], arms: [{ to: add(hand, [10, 0]), hint: add(sh, [30, 100]) }, { to: hand, hint: add(sh, [30, 100]) }], focus: ['leg'] });
    }
    if (v.kind === 'quads') {
      const sh = [470 + d, 790], hip = [680 + d, 840], ankle = [975 + d, 880];
      return floor + roller([760, 877]) + scene('', { hip, sh, legs: [{ to: add(ankle, [-6, -16]), hint: lerp(hip, ankle, .5), toe: add(ankle, [34, 10]) }, { to: ankle, hint: lerp(hip, ankle, .5), toe: add(ankle, [34, 10]) }], arms: [{ to: [sh[0] + 110, 900], hint: [sh[0], 905] }, { to: [sh[0] + 115, 902], hint: [sh[0], 905] }], focus: ['leg'] });
    }
    // lowerBack / rhomboids: supine on the roller, feet planted, hips raised, arms crossed
    const upper = v.kind === 'rhomboids', hip = [(upper ? 700 : 650) + d, upper ? 840 : 850];
    const sh = polar(hip, 215, Math.PI + (upper ? .12 : .25)), foot = [upper ? 880 : 860, G];
    return floor + roller([upper ? 540 : 598, 877]) + scene('', { hip, sh, legs: [{ to: add(foot, [20, 0]), hint: add(hip, [80, -120]) }, { to: foot, hint: add(hip, [80, -120]) }], arms: [{ to: add(sh, [70, -60]), hint: add(sh, [10, -110]) }, { to: add(sh, [60, -70]), hint: add(sh, [0, -110]) }], focus: ['torso'] });
  };
  desc.foamRoll = 'Foam-roller self-myofascial release: body rolls back and forth over a fixed roller placed under the named area.';

  // ================= STRETCHES (entry into a held position) =================
  const lie = { sh: [430, 878], hip: [645, 885] };
  const ST = {
    upward: p => { const hip = [612, 617], sh = lean(hip, .02), ang = mix(1.5, -1.75, smooth(p)); return scene('', { hip, sh, legs: [{ to: [642, G], hint: add(hip, [150, 140]) }, { to: [620, G], hint: add(hip, [150, 140]) }], arms: [{ to: polar(sh, 233, ang + .02) }, { to: polar(sh, 233, ang) }], focus: ['arm'] }); },
    runners: p => draw(at(seq([
      K(0, 'stand', { ...J0, hand: [631, 634] }),
      K(.35, 'step one leg back', { hip: [600, 700], a: .25, nf: [740, G], ff: [440, G - 20], tvf: [34, 26], khf: [-40, 150], kh: [160, 30], hand: [683, 706] }),
      K(.7, 'lower the torso, hands either side of the front foot', { hip: [600, 760], a: 1.3, ff: [450, G - 20], hand: [760, 905], eh: [20, 110] }),
      K(1, 'push the hips up, front heel down', { hip: [640, 690], a: 1.6, hand: [760, 905] })]), p), '', null, ['leg']),
    seatedCalf: p => {
      const hip = [520, 880], a = mix(-.05, .55, smooth(p)), sh = lean(hip, a), ankle = [818, 885], toe = add(ankle, polar([0, 0], 44, mix(-1.2, -1.75, p)));
      const hand = lerp(add(hip, [120, -20]), add(sh, [205, 60]), smooth(p));
      return scene('', { hip, sh, legs: [{ to: [660, G], hint: [600, 700] }, { to: ankle, hint: add(hip, [150, -10]), toe }], arms: [{ to: add(hand, [6, 4]) }, { to: hand, hint: add(sh, [60, 100]) }], focus: ['leg'] }, J => p > .05 ? EQ.band(J.hands[1], toe) : '');
    },
    standingHamCalf: p => {
      const q = smooth(p), hip = lerp([640, 640], [600, 690], q), sh = lean(hip, mix(.1, .9, q)), nf = [780, G - 5], toe = add(nf, polar([0, 0], 42, mix(.15, -.7, q)));
      const hand = add(sh, polar([0, 0], 200, mix(1.4, .85, q)));
      return scene('', { hip, sh, legs: [{ to: [560, G], hint: add(hip, [150, 120]) }, { to: nf, hint: add(hip, [120, 60]), toe }], arms: [{ to: add(hand, [6, 0]) }, { to: hand, hint: add(sh, [40, 110]) }], focus: ['leg'] }, J => EQ.band(J.hands[1], toe));
    },
    legUp: p => {
      const q = smooth(p), foot = lerp([800, G], polar(lie.hip, 296, -Math.PI / 2 - .12), q), hint = lerp([725, 765], polar(lie.hip, 150, -Math.PI / 2 - .12), q);
      return scene('', { ...lie, legs: [{ to: [822, G], hint: [725, 765] }, { to: foot, hint, toe: add(foot, q > .5 ? [0, -36] : [40, 8]) }], arms: [{ to: [620, 900] }, { to: [630, 905] }], focus: ['leg'] });
    },
    hamstring9090: p => {
      const knee = add(lie.hip, [0, -150]), q = smooth(p);
      const ankle = lerp(add(knee, [150, 0]), polar(lie.hip, 298, -Math.PI / 2), q);
      return scene('', { ...lie, legs: [{ to: [940, 890], hint: [790, 880], toe: [972, 870] }, { to: ankle, hint: lerp(knee, add(lie.hip, [20, -150]), q), toe: add(ankle, [mix(10, 0, q), -36]) }], arms: [{ to: [620, 900] }, { to: [630, 905] }], focus: ['leg'] });
    },
    kneelingForearm: p => {
      const knee = [720, 905], ankle = [870, 905], hand = [520, 905];
      const hip = polar(knee, 150, -Math.PI / 2 + .7 * smooth(p));
      let best = null; // torso angle that lets straight-ish arms reach the planted palms (no faked reach)
      for (let a = -Math.PI; a <= -Math.PI / 2; a += .005) { const s = polar(hip, 215, a), e = Math.abs(dist(s, hand) - 228); if (!best || e < best.e) best = { s, e }; }
      return scene('', { hip, sh: best.s, legs: [{ to: add(ankle, [8, 0]), hint: add(knee, [6, 0]), noShoe: true }, { to: ankle, hint: knee, noShoe: true }], arms: [{ to: add(hand, [6, 0]), hint: add(best.s, [20, 110]) }, { to: hand, hint: add(best.s, [20, 110]) }], focus: ['arm'] }, () => seg(hand, add(hand, [44, 0]), C.ink, 12));
    },
  };
  families.stretch = (p, v) => floor + ST[v.kind](p);
  desc.stretch = 'Stretch: phase 0→1 moves from the neutral start into the held stretch position named in the source instructions.';

  // ---------- rules: exact catalog names only ----------
  const R = [];
  const add1 = (names, family, variant, extra = {}) => { for (const n of names) R.push([n.toLowerCase(), family, variant, extra]); };
  // olympic
  add1(['Clean'], 'olympic', { lift: 'clean' }); add1(['Power Clean'], 'olympic', { lift: 'powerClean' }); add1(['Split Clean'], 'olympic', { lift: 'splitClean' });
  add1(['Hang Clean'], 'olympic', { lift: 'hangClean' }); add1(['Hang Clean - Below the Knees'], 'olympic', { lift: 'hangCleanKnee' });
  add1(['Clean from Blocks'], 'olympic', { lift: 'cleanBlocks' }); add1(['Power Clean from Blocks'], 'olympic', { lift: 'powerCleanBlocks' });
  add1(['Snatch'], 'olympic', { lift: 'snatch' }); add1(['Power Snatch'], 'olympic', { lift: 'powerSnatch' }); add1(['Split Snatch'], 'olympic', { lift: 'splitSnatch' });
  add1(['Hang Snatch'], 'olympic', { lift: 'hangSnatch' }); add1(['Hang Snatch - Below Knees'], 'olympic', { lift: 'hangSnatchKnee' });
  add1(['Snatch from Blocks'], 'olympic', { lift: 'snatchBlocks' }); add1(['Power Snatch from Blocks'], 'olympic', { lift: 'powerSnatchBlocks' }); add1(['Muscle Snatch'], 'olympic', { lift: 'muscleSnatch' });
  add1(['Clean Pull'], 'olympic', { lift: 'cleanPull' }); add1(['Snatch Pull'], 'olympic', { lift: 'snatchPull' }); add1(['Clean Shrug'], 'olympic', { lift: 'cleanShrug' });
  add1(['Power Jerk'], 'olympic', { lift: 'powerJerk' }); add1(['Split Jerk'], 'olympic', { lift: 'splitJerk' }); add1(['Squat Jerk'], 'olympic', { lift: 'squatJerk' });
  add1(['Jerk Dip Squat'], 'olympic', { lift: 'jerkDipSquat' }); add1(['Clean and Jerk'], 'olympic', { lift: 'cleanAndJerk' }); add1(['Clean and Press'], 'olympic', { lift: 'cleanAndPress' });
  // jumps
  add1(['Freehand Jump Squat'], 'jump', { kind: 'squatJump', load: 'none' }); add1(['Weighted Jump Squat'], 'jump', { kind: 'squatJump', load: 'barbell' }, { flags: ['vest/sandbag-alternatives-not-shown'] });
  add1(['Knee Tuck Jump'], 'jump', { kind: 'tuck' });
  add1(['Front Box Jump'], 'jump', { kind: 'box', over: false }); add1(['Box Jump (Multiple Response)'], 'jump', { kind: 'box', over: false }, { flags: ['repeat-drop-down-between-reps-not-shown'] });
  add1(['Bench Jump'], 'jump', { kind: 'box', over: true }, { flags: ['turn-around-and-return-jump-not-shown'] });
  add1(['Standing Long Jump'], 'jump', { kind: 'long' }); add1(['Linear Depth Jump'], 'jump', { kind: 'depth' });
  add1(['Split Jump'], 'jump', { kind: 'split', switching: false }); add1(['Scissors Jump'], 'jump', { kind: 'split', switching: true });
  // medicine ball
  add1(['Medicine Ball Chest Pass'], 'medBall', { kind: 'chestPass', equip: 'medicine ball' }); add1(['Overhead Slam'], 'medBall', { kind: 'slam', equip: 'medicine ball' });
  add1(['Standing Two-Arm Overhead Throw', 'Catch and Overhead Throw'], 'medBall', { kind: 'overheadThrow', equip: 'medicine ball' });
  add1(['Supine Chest Throw'], 'medBall', { kind: 'supineChest', equip: 'medicine ball' }); add1(['Backward Medicine Ball Throw'], 'medBall', { kind: 'backward', equip: 'medicine ball' });
  // sled
  add1(['Sled Push'], 'sled', { kind: 'push', equip: 'sled' }); add1(['Prowler Sprint'], 'sled', { kind: 'push', equip: 'sled' }, { flags: ['high-handle-variant-shown'] });
  add1(['Sled Drag - Harness'], 'sled', { kind: 'harness', equip: 'sled' }); add1(['Backward Drag'], 'sled', { kind: 'backward', equip: 'sled' });
  add1(['Sled Row'], 'sled', { kind: 'row', equip: 'sled' }, { flags: ['step-back-between-reps-not-shown'] });
  add1(["Jacob's Ladder"], 'jacobsLadder', { equip: "Jacob's Ladder" });
  motion.jacobsLadder = 'cyclic';
  add1(['Ball Leg Curl'], 'ballLegCurl', { equip: 'stabilityBall' });
  add1(['Cable Iron Cross'], 'fly', { kind: 'cable', equip: 'cable', path: 'mid' });
  add1(['Standing Low-Pulley Deltoid Raise'], 'lateralRaise', { equip: 'cable', single: true });
  // foam rolling
  add1(['Calves-SMR'], 'foamRoll', { kind: 'calves', equip: 'foam roller' }); add1(['Hamstring-SMR'], 'foamRoll', { kind: 'hamstring', equip: 'foam roller' });
  add1(['Quadriceps-SMR'], 'foamRoll', { kind: 'quads', equip: 'foam roller' }); add1(['Lower Back-SMR'], 'foamRoll', { kind: 'lowerBack', equip: 'foam roller' });
  add1(['Rhomboids-SMR'], 'foamRoll', { kind: 'rhomboids', equip: 'foam roller' });
  // stretches
  add1(['Upward Stretch'], 'stretch', { kind: 'upward' }); add1(["Runner's Stretch"], 'stretch', { kind: 'runners' });
  add1(['Seated Calf Stretch'], 'stretch', { kind: 'seatedCalf' }, { flags: ['band-or-towel-shown'] }); add1(['Standing Hamstring and Calf Stretch'], 'stretch', { kind: 'standingHamCalf' });
  add1(['Leg-Up Hamstring Stretch'], 'stretch', { kind: 'legUp' }); add1(['90/90 Hamstring'], 'stretch', { kind: 'hamstring9090' }, { motion: 'dynamic' });
  add1(['Kneeling Forearm Stretch'], 'stretch', { kind: 'kneelingForearm' });
   add1(['Seated Hamstring'], 'seatedHamstringStretch', {});
   add1(['Overhead Triceps'], 'tricepsStretch', {});
   add1(['Step Mill'], 'stair', { equip: 'step mill' });

  // motion type per family (stretch may override per entry)
  motion.olympic = 'sequence'; motion.jump = 'sequence'; motion.medBall = 'sequence'; motion.sled = 'cyclic'; motion.foamRoll = 'cyclic'; motion.stretch = 'static-hold';
  const stagesFor = (family, v) => family === 'olympic' ? (DYNAMIC_OLY.has(v.lift) ? null : stagesOf(OLY[v.lift]())) :
    family === 'jump' ? stagesOf(v.kind === 'squatJump' ? JUMP.squatJump([0, 0]) : v.kind === 'split' ? JUMP.split(v.switching) : JUMP[v.kind](v.over)) :
      family === 'medBall' ? stagesOf(MB[v.kind]()) : null;
  const motionFor = (family, v, extra) => extra.motion || (family === 'olympic' && DYNAMIC_OLY.has(v.lift) ? 'dynamic' : family === 'jump' && v.switching ? 'cyclic' : motion[family]);

  // more precise unsupported reasons for things deliberately left out
  const REASONS = [
    [/^(atlas stones?|atlas stone trainer|log lift|keg load|tire flip|yoke walk|car deadlift|conan's wheel|circus bell|rickshaw carry|rickshaw deadlift|sandbag load)$/, 'strongman implement: implement shape, grip and loading path (e.g. stone lap, log clean, tyre hinge) cannot be modelled faithfully by this articulated side-view schematic; left unsupported rather than approximated'],
    [/^(bear crawl sled drags|sled overhead backward walk|sled reverse flye|sled overhead triceps extension|forward drag with press)$/, 'sled variant with a specialised arm action or crawling gait not modelled; only push, harness drag, backward drag and sled row are drawn'],
    [/kettlebell.*\b(clean|snatch|jerk)\b|^alternating hang clean|^bottoms-up clean/, 'kettlebell ballistic lift: back-swing between the legs and wrist rotation around the bell differ from the barbell model; not approximated'],
    [/^(heaving snatch balance|snatch balance|jerk balance|snatch shrug|smith machine hang power clean|dumbbell clean|power partials)$/, 'Olympic accessory with footwork / partial range not modelled as a validated stage sequence'],
    [/-smr$|^adductor$/, 'self-myofascial release on a body area that needs side-lying, rotated or hand-held roller placement not drawable in this side view'],
  ];
  const reasonFor = n => (REASONS.find(([re]) => re.test(n)) || [])[1] || null;

  return { families, desc, rules: R, motionFor, stagesFor, reasonFor, view, wrapScale: SCALE };
}
