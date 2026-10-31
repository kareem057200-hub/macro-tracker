// Forward-kinematics keyframe pose engine for the per-exercise motion modules (motion-data-*.mjs).
// Pure ESM, no I/O. Primitives are injected by exercise-motion-diagrams.mjs.
//
// An entry describes ONE catalog exercise (exact englishName):
//   { n, v: 'side'|'front', m: 'rep'|'hold'|'loop'|'seq', k: [[t, stageName, poseTokens], ...], P: [props], fl: [flags], d, foc, sc }
//   rep  -> playback 'rep'        (0 start, 1 end of working movement; caller eases 0→1→0)
//   hold -> playback 'enter-hold' (0 neutral, 1 settled hold)
//   loop -> playback 'loop'       (one full cycle; engine closes the cycle by repeating key 0 at t=1)
//   seq  -> playback 'sequence'   (named stages, played 0→1 once per repetition)
//
// Pose tokens (space separated; omitted tokens carry forward from the previous key):
//  SIDE view (figure faces +x):  t<deg> torso from vertical (+ = leaning toward +x; -90 = lying head toward -x)
//    h<deg> head relative to torso · N<thigh>,<knee>[,<ankle>] near leg · F… far leg · A<upperArm>,<elbow>[,<len>] near arm · B… far arm
//    limb angles are absolute, measured from straight DOWN, + toward +x (90 = horizontal forward, 180 = straight up);
//    knee flexion rotates the shin backward (shin = thigh − knee); elbow flexion rotates the forearm forward (forearm = upper + elbow);
//    ankle: + = plantar-flexed (toes point down the shin line).
//  TOP view uses the FRONT-view figure seen from above (e.g. a supine body: head at top of image, legs foreshortened when knees are raised).
//  FRONT view: t<deg> lateral tilt · w<deg> trunk twist (shoulder line foreshortened by cos) · z<scale> trunk length (forward bend)
//    L/R<thigh>,<shin>[,<thighLen>,<shinLen>] legs, l/r<upper>,<fore>[,<len1>,<len2>] arms; angles from straight down, + = outward.
//  Both: @<joint>:<x>,<y> anchors that joint (root is solved per key, then interpolated) · o<i>:<x>,<y> object point · x<f> horizontal facing (1 / -1, turns through 0).
//  g<deg> rotates the whole articulated figure about the hip (clockwise on screen), e.g. g-90 lays a standing-frame pose down head-left.
// Joints: hip sh head nk fk na fa nt ft ne fe nh fh (side) | hip sh head lk rk la ra le re lh rh lsh rsh lhp rhp (front).

export function createPoseEngine(X) {
  const { C, G, seg, dot, ring, box, add, lerp, mix, P, r1 } = X;
  const D = Math.PI / 180, smooth = u => u * u * (3 - 2 * u);
  const dn = (a, len) => [Math.sin(a * D) * len, Math.cos(a * D) * len];
  const Lth = 150, Lsh = 150, Lto = 215, Lua = 120, Lfa = 115, Lneck = 65, Lhead = 34, Lfoot = 40;

  const SIDE0 = { g: 0, t: 0, h: 0, N: [2, 4, 0], F: [-2, 4, 0], A: [4, 8, 1], B: [-4, 8, 1], x: 1 };
  const FRONT0 = { g: 0, t: 0, w: 0, z: 1, L: [6, 4, 1, 1], R: [6, 4, 1, 1], l: [8, 4, 1, 1], r: [8, 4, 1, 1], x: 1 };

  function parse(str, prev) {
    const o = { ...prev, o: { ...(prev.o || {}) } }; delete o.anc;
    for (const tok of str.trim().split(/\s+/).filter(Boolean)) {
      const c = tok[0], rest = tok.slice(1);
      if (c === '@') { const [j, xy] = rest.split(':'); o.anc = [j, xy.split(',').map(Number)]; continue; }
      if (c === 'o') { const [i, xy] = rest.split(':'); o.o[i] = xy.split(',').map(Number); continue; }
      const nums = rest.split(',').map(Number);
      if (nums.some(Number.isNaN)) throw new Error(`bad pose token ${tok}`);
      if ('thwzxg'.includes(c)) o[c] = nums[0];
      else { const base = prev[c] || []; o[c] = nums.concat(base.slice(nums.length)); }
    }
    return o;
  }

  // ---- forward kinematics (root at 0,0) ----
  function fkSide(q) {
    const J = { hip: [0, 0] };
    J.sh = [Math.sin(q.t * D) * Lto, -Math.cos(q.t * D) * Lto];
    J.head = add(J.sh, [Math.sin((q.t + q.h) * D) * Lneck, -Math.cos((q.t + q.h) * D) * Lneck]);
    for (const [s, k, a, t] of [['N', 'nk', 'na', 'nt'], ['F', 'fk', 'fa', 'ft']]) {
      const [th, kn, an = 0] = q[s];
      J[k] = add(J.hip, dn(th, Lth)); J[a] = add(J[k], dn(th - kn, Lsh)); J[t] = add(J[a], dn(th - kn + 90 - an, Lfoot));
    }
    for (const [s, e, h] of [['A', 'ne', 'nh'], ['B', 'fe', 'fh']]) {
      const [ua, el, ln = 1] = q[s];
      J[e] = add(J.sh, dn(ua, Lua * ln)); J[h] = add(J[e], dn(ua + el, Lfa * ln));
    }
    return J;
  }
  function fkFront(q) {
    const J = { hip: [0, 0] }, tl = Lto * q.z;
    J.sh = [Math.sin(q.t * D) * tl, -Math.cos(q.t * D) * tl];
    const perp = [Math.cos(q.t * D), Math.sin(q.t * D)], hw = 58 * Math.cos(q.w * D), tw = Math.sin(q.w * D) * 30;
    J.lsh = add(J.sh, [-perp[0] * hw + tw * 0, -perp[1] * hw]); J.rsh = add(J.sh, [perp[0] * hw, perp[1] * hw]);
    J.head = add(J.sh, [Math.sin(q.t * D) * 72 + tw, -Math.cos(q.t * D) * 72]);
    J.lhp = [-perp[0] * 34, -perp[1] * 34]; J.rhp = [perp[0] * 34, perp[1] * 34];
    const lim = (root, side, [a1, a2, s1 = 1, s2 = 1], l1, l2) => { const sg = side < 0 ? -1 : 1, j = add(root, [sg * Math.sin(a1 * D) * l1 * s1, Math.cos(a1 * D) * l1 * s1]); return [j, add(j, [sg * Math.sin(a2 * D) * l2 * s2, Math.cos(a2 * D) * l2 * s2])]; };
    [J.lk, J.la] = lim(J.lhp, -1, q.L, Lth, Lsh); [J.rk, J.ra] = lim(J.rhp, 1, q.R, Lth, Lsh);
    [J.le, J.lh] = lim(J.lsh, -1, q.l, Lua, Lfa); [J.re, J.rh] = lim(J.rsh, 1, q.r, Lua, Lfa);
    return J;
  }
  const rotJ = (J, g) => { if (!g) return J; const c = Math.cos(g * D), s = Math.sin(g * D), o = {}; for (const k in J) o[k] = [J[k][0] * c - J[k][1] * s, J[k][0] * s + J[k][1] * c]; return o; };
  const fk = (front, q) => rotJ((front ? fkFront : fkSide)(q), q.g);
  const flipJ = (J, f) => { const o = {}; for (const k in J) o[k] = [J[k][0] * f, J[k][1]]; return o; };

  function compile(entry) {
    if (entry._c) return entry._c;
    const front = entry.v !== 'side', base = front ? FRONT0 : SIDE0;
    let prev = { ...base, o: {} }, last = null;
    const keys = entry.k.map(([t, name, str]) => {
      const q = parse(str, prev); prev = q;
      const J = fk(front, q), f = q.x;
      const Jf = flipJ(J, f === 0 ? 1e-3 : f);
      let root;
      if (q.anc) { const [j, xy] = q.anc; if (!Jf[j]) throw new Error(`${entry.n}: unknown joint ${j}`); root = [xy[0] - Jf[j][0], xy[1] - Jf[j][1]]; }
      else if (last) root = last.root; else throw new Error(`${entry.n}: first key needs an @anchor`);
      const k = { t, name, q, root }; last = k; return k;
    });
    if (entry.m === 'loop' && keys[keys.length - 1].t < 1) keys.push({ ...keys[0], t: 1, name: null });
    if (keys[0].t !== 0 || keys[keys.length - 1].t !== 1) throw new Error(`${entry.n}: keys must span 0..1`);
    return (entry._c = { keys, front });
  }
  const lerpQ = (a, b, u) => {
    const o = { o: {} };
    for (const k in a) {
      if (k === 'o' || k === 'anc') continue;
      const x = a[k], y = b[k];
      o[k] = Array.isArray(x) ? x.map((v, i) => mix(v, y[i] ?? v, u)) : mix(x, y, u);
    }
    for (const i of new Set([...Object.keys(a.o), ...Object.keys(b.o)])) o.o[i] = lerp(a.o[i] || b.o[i], b.o[i] || a.o[i], u);
    return o;
  };
  function poseAt(entry, p) {
    const { keys, front } = compile(entry);
    let q = keys[0].q, root = keys[0].root;
    if (p > 0) for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1], b = keys[i];
      if (p <= b.t || i === keys.length - 1) { const u = smooth(Math.min(1, Math.max(0, (p - a.t) / ((b.t - a.t) || 1)))); q = lerpQ(a.q, b.q, u); root = lerp(a.root, b.root, u); break; }
    }
    const J0 = fk(front, q), f = Math.abs(q.x) < 1e-3 ? 1e-3 : q.x, J = {};
    for (const k in J0) J[k] = add(root, [J0[k][0] * f, J0[k][1]]);
    for (const i in q.o) J['o' + i] = q.o[i];
    return { J, q, front };
  }

  // ---- drawing ----
  const limb = (a, b, c, w) => seg(a, b, c, w);
  function drawSide(J, foc) {
    let s = '';
    const leg = (k, a, t, hip, col, hl) => limb(hip, J[k], col, 22) + limb(J[k], J[a], col, 20) + limb(J[a], J[t], col, 15) + (hl ? seg(lerp(hip, J[k], .2), lerp(hip, J[k], .8), C.coral, 10) : '') + dot(J[k], 8, C.bg) + dot(J[a], 9, col);
    const arm = (e, h, col, hl) => limb(J.sh, J[e], col, 18) + limb(J[e], J[h], col, 16) + (hl ? seg(lerp(J.sh, J[e], .2), lerp(J.sh, J[e], .8), C.coral, 8) : '') + dot(J[e], 7, C.bg) + dot(J[h], 10, col);
    s += leg('fk', 'fa', 'ft', J.hip, C.far) + arm('fe', 'fh', C.far);
    s += seg(J.hip, J.sh, C.teal, 60) + (foc === 'torso' ? seg(lerp(J.hip, J.sh, .2), lerp(J.hip, J.sh, .75), C.coral, 12) : '');
    s += seg(J.sh, J.head, C.ink, 16) + dot(J.head, Lhead, C.ink);
    s += leg('nk', 'na', 'nt', J.hip, C.ink, foc === 'leg') + arm('ne', 'nh', C.ink, foc === 'arm');
    return s;
  }
  function drawFront(J, foc) {
    let s = '';
    for (const [hp, k, a, sg] of [['lhp', 'lk', 'la', -1], ['rhp', 'rk', 'ra', 1]])
      s += seg(J[hp], J[k], C.ink, 22) + seg(J[k], J[a], C.ink, 20) + seg(J[a], add(J[a], [sg * 24, 6]), C.ink, 14) + dot(J[k], 8, C.bg);
    s += `<path d="M${P(J.lsh)} L${P(J.rsh)} L${P(J.rhp)} L${P(J.lhp)} Z" fill="${C.teal}"/>` + seg(J.lsh, J.rsh, C.teal, 30) + seg(J.lhp, J.rhp, C.teal, 26);
    if (foc === 'torso') s += seg(lerp(J.hip, J.sh, .2), lerp(J.hip, J.sh, .8), C.coral, 12);
    if (foc === 'leg') s += seg(lerp(J.rhp, J.rk, .2), lerp(J.rhp, J.rk, .8), C.coral, 10);
    s += seg(J.sh, J.head, C.ink, 16) + dot(J.head, Lhead, C.ink);
    for (const [r, e, h] of [['lsh', 'le', 'lh'], ['rsh', 're', 'rh']]) s += seg(J[r], J[e], C.ink, 18) + seg(J[e], J[h], C.ink, 16) + dot(J[e], 7, C.bg) + dot(J[h], 10, C.ink);
    if (foc === 'arm') s += seg(lerp(J.rsh, J.re, .2), lerp(J.rsh, J.re, .8), C.coral, 8);
    if (foc === 'shoulder') s += dot(J.lsh, 18, C.coral) + dot(J.rsh, 18, C.coral);
    return s;
  }

  // ---- props: [kind, ...args]; point args may be joint names / object ids ('o1') / [x,y] ----
  const BACK = new Set(['box', 'bench', 'wall', 'post', 'chair', 'roller', 'ball', 'rack', 'pullbar', 'rope', 'stairs', 'ladder', 'mat', 'tire', 'car', 'cone', 'hurdle', 'rings', 'platform', 'incline', 'step', 'frame', 'board', 'beam', 'skates', 'machine', 'partner', 'tower']);
  function prop(pr, J) {
    const [kind, ...a] = pr;
    const pt = v => typeof v === 'string' ? (v.includes('+') ? v.split('+').map(pt).reduce(add) : J[v] || (() => { throw new Error(`prop point ${v}`); })()) : v;
    const mid = (u, v) => lerp(pt(u), pt(v), .5);
    switch (kind) {
      case 'db': return `<g transform="translate(${P(pt(a[0]))}) rotate(${r1(a[1] || 0)})">${seg([-24, 0], [24, 0], C.grey, 10)}${box(-38, -20, 14, 40, C.ink, 4)}${box(24, -20, 14, 40, C.ink, 4)}</g>`;
      case 'dbEnd': return dot(pt(a[0]), 22, C.ink) + dot(pt(a[0]), 8, C.grey);
      case 'kb': { const h = pt(a[0]), o = a[1] || [0, 30]; return `<path d="M${P(add(h, [-16, 4]))} Q${P(add(h, [0, -22]))} ${P(add(h, [16, 4]))}" stroke="${C.ink}" stroke-width="8" fill="none"/>` + dot(add(h, o), 26, C.ink); }
      case 'kbAt': return dot(pt(a[0]), 26, C.ink) + ring(add(pt(a[0]), a[1] || [0, -30]), 12, C.ink, 7);
      case 'mb': return dot(pt(a[0]), a[1] || 30, C.coral) + ring(pt(a[0]), a[1] || 30, C.ink, 4);
      case 'ball': return dot(pt(a[0]), a[1] || 95, C.light) + ring(pt(a[0]), a[1] || 95, C.grey, 6);
      case 'plate': return ring(pt(a[0]), a[1] || 46, C.ink, 12) + dot(pt(a[0]), 9, C.grey);
      case 'plateSide': { const c = pt(a[0]), r = a[1] || 46; return seg(add(c, [0, -r]), add(c, [0, r]), C.ink, 14); }
      case 'bar': return ring(pt(a[0]), 46, C.ink, 12) + dot(pt(a[0]), 9, C.grey);
      case 'barF': { const p1 = pt(a[0]), p2 = pt(a[1]), d = [p2[0] - p1[0], p2[1] - p1[1]], L = Math.hypot(...d) || 1, u = [d[0] / L, d[1] / L], e1 = add(p1, [-u[0] * 90, -u[1] * 90]), e2 = add(p2, [u[0] * 90, u[1] * 90]); return seg(e1, e2, C.grey, 9) + seg(add(e1, [-u[1] * 50, u[0] * 50]), add(e1, [u[1] * 50, -u[0] * 50]), C.ink, 18) + seg(add(e2, [-u[1] * 50, u[0] * 50]), add(e2, [u[1] * 50, -u[0] * 50]), C.ink, 18); }
      case 'stick': { const p1 = pt(a[0]), p2 = pt(a[1]), d = [p2[0] - p1[0], p2[1] - p1[1]], L = Math.hypot(...d) || 1, u = [d[0] / L, d[1] / L], ex = a[2] ?? 40; return seg(add(p1, [-u[0] * ex, -u[1] * ex]), add(p2, [u[0] * ex, u[1] * ex]), C.grey, 9); }
      case 'cable': return seg(pt(a[0]), pt(a[1]), C.grey, 5) + dot(pt(a[0]), 13, C.ink);
      case 'band': return seg(pt(a[0]), pt(a[1]), C.band, 7, ' stroke-dasharray="16 9"');
      case 'strap': return seg(pt(a[0]), pt(a[1]), C.ink, 6);
      case 'chain': return seg(pt(a[0]), pt(a[1]), C.ink, 4, ' stroke-dasharray="6 6"');
      case 'handle': return seg(add(pt(a[0]), [0, -24]), add(pt(a[0]), [0, 24]), C.coral, 14);
      case 'box': return box(a[0], a[1], a[2], a[3], a[4] || C.light, 6);
      case 'platform': return box(a[0], G - (a[2] || 30), a[1], a[2] || 30, C.grey, 4);
      case 'step': return box(a[0], G - a[2], a[1], a[2], C.light, 6);
      case 'mat': return box(a[0], G - 4, a[1], 14, C.light, 4);
      case 'bench': { const [x0, x1, y] = a; return seg([x0, y], [x1, y], C.grey, 30) + seg([x0 + 30, y], [x0 + 30, G], C.grey, 14) + seg([x1 - 30, y], [x1 - 30, G], C.grey, 14); }
      case 'incline': { const p1 = pt(a[0]), p2 = pt(a[1]); return seg(p1, p2, C.grey, 30) + seg(lerp(p1, p2, .2), [lerp(p1, p2, .2)[0], G], C.grey, 14) + seg(lerp(p1, p2, .5), [lerp(p1, p2, .5)[0] + 60, G], C.grey, 14); }
      case 'wall': return box(a[0], a[1] ?? 180, a[2] || 30, G - (a[1] ?? 180) + 8, C.light, 2);
      case 'post': return box(a[0] - 14, a[1] ?? 200, 28, G - (a[1] ?? 200), C.grey, 6);
      case 'tower': return box(a[0] - 18, 200, 36, G - 200, C.grey, 6) + box(a[0] - 46, 470, 30, 340, C.light, 4);
      case 'chair': { const x = a[0], f = a[1] || 1, y = a[2] || 745; return seg([x - 70, y], [x + 70, y], C.grey, 22) + seg([x - 60, y], [x - 60, G], C.grey, 12) + seg([x + 60, y], [x + 60, G], C.grey, 12) + seg([x - f * 70, y], [x - f * 70, y - 230], C.grey, 14); }
      case 'roller': return dot(pt(a[0]), a[1] || 38, C.light) + ring(pt(a[0]), a[1] || 38, C.grey, 6);
      case 'stickRoller': { const h1 = pt(a[0]), h2 = pt(a[1]); return seg(h1, h2, C.grey, 22) + seg(h1, lerp(h1, h2, .12), C.coral, 18) + seg(h2, lerp(h2, h1, .12), C.coral, 18); }
      case 'pullbar': return seg([a[0], a[2]], [a[1], a[2]], C.grey, 14) + seg([a[0], a[2]], [a[0], G], C.light, 12) + seg([a[1], a[2]], [a[1], G], C.light, 12);
      case 'rack': return seg([a[0], 220], [a[0], G], C.grey, 16) + seg([a[0] - 30, a[1]], [a[0] + 30, a[1]], C.grey, 12);
      case 'rope': return seg([a[0], a[1] ?? 180], [a[0], a[2] ?? G], C.coral, 12);
      case 'rings': return seg([a[0], 180], pt(a[1]), C.grey, 5) + ring(pt(a[1]), 20, C.ink, 7);
      case 'cone': return `<path d="M${a[0] - 24},${G + 4} L${a[0]},${G - 50} L${a[0] + 24},${G + 4} Z" fill="${C.coral}"/>`;
      case 'hurdle': return seg([a[0], G], [a[0], G - (a[1] || 70)], C.grey, 8) + seg([a[0] - 30, G - (a[1] || 70)], [a[0] + 30, G - (a[1] || 70)], C.coral, 12);
      case 'board': return box(a[0] - 120, G - 40, 240, 16, C.grey, 6) + `<path d="M${a[0] - 30},${G - 24} L${a[0]},${G + 6} L${a[0] + 30},${G - 24} Z" fill="${C.ink}"/>`;
      case 'partner': return dot(pt(a[0]), 22, C.grey) + ring(pt(a[0]), 30, C.grey, 4);
      case 'stairs': { let s = ''; for (let i = 0; i < (a[3] || 4); i++) s += box(a[0] + i * a[1], G - (i + 1) * a[2], (a[3] || 4) * a[1] - i * a[1], a[2], i % 2 ? C.light : '#DCE4DF', 3); return s; }
      case 'ladder': return seg([a[0], 220], [a[0] + 160, G], C.grey, 10) + seg([a[0] + 50, 220], [a[0] + 210, G], C.grey, 10);
      case 'tire': { const c = pt(a[0]), ang = a[1] || 0; return `<g transform="translate(${P(c)}) rotate(${r1(ang)})"><rect x="-220" y="-55" width="440" height="110" rx="40" fill="${C.ink}"/><rect x="-170" y="-20" width="340" height="40" rx="14" fill="${C.far}"/></g>`; }
      case 'stone': return dot(pt(a[0]), a[1] || 70, C.grey) + ring(pt(a[0]), a[1] || 70, C.ink, 5);
      case 'log': return `<ellipse cx="${r1(pt(a[0])[0])}" cy="${r1(pt(a[0])[1])}" rx="44" ry="44" fill="${C.far}" stroke="${C.ink}" stroke-width="6"/>` + ring(pt(a[0]), 24, C.ink, 3);
      case 'keg': { const c = pt(a[0]), ang = a[1] || 0; return `<g transform="translate(${P(c)}) rotate(${r1(ang)})"><rect x="-60" y="-75" width="120" height="150" rx="26" fill="${C.grey}" stroke="${C.ink}" stroke-width="6"/>${seg([-60, -40], [60, -40], C.ink, 4)}${seg([-60, 40], [60, 40], C.ink, 4)}</g>`; }
      case 'sandbag': { const c = pt(a[0]); return `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="80" ry="52" fill="${C.far}" stroke="${C.ink}" stroke-width="5"/>`; }
      case 'yoke': { const c = pt(a[0]); return seg(add(c, [-130, 0]), add(c, [130, 0]), C.grey, 16) + seg(add(c, [-110, 0]), [c[0] - 110, Math.min(G, c[1] + 330)], C.grey, 14) + seg(add(c, [110, 0]), [c[0] + 110, Math.min(G, c[1] + 330)], C.grey, 14) + ring([c[0] - 110, Math.min(G - 60, c[1] + 270)], 55, C.ink, 14) + ring([c[0] + 110, Math.min(G - 60, c[1] + 270)], 55, C.ink, 14); }
      case 'frame': { const h = pt(a[0]), x0 = a[1], x1 = a[2]; return seg([x0, h[1]], [x1, h[1]], C.grey, 16) + ring([x0 + 60, h[1] + 40], 46, C.ink, 12) + ring([x1 - 60, h[1] + 40], 46, C.ink, 12); }
      case 'car': { const h = pt(a[0]); return `<path d="M${a[1]},${G - 20} L${a[1]},${G - 120} L${a[1] + 120},${G - 200} L${a[1] + 360},${G - 200} L${a[1] + 430},${G - 120} L${a[1] + 470},${G - 120} L${a[1] + 470},${G - 20} Z" fill="${C.light}" stroke="${C.grey}" stroke-width="6"/>` + dot([a[1] + 90, G - 20], 40, C.ink) + dot([a[1] + 380, G - 20], 40, C.ink) + seg([a[1] + 470, G - 90], h, C.grey, 12); }
      case 'wheelArm': { const piv = pt(a[0]), h = pt(a[1]), d = [h[0] - piv[0], h[1] - piv[1]], L = Math.hypot(...d) || 1, e = add(piv, [d[0] / L * (L + 120), d[1] / L * (L + 120)]); return dot(piv, 18, C.ink) + seg(piv, e, C.grey, 16) + ring(e, 46, C.ink, 12); }
      case 'hammer': { const h = pt(a[0]), hd = pt(a[1]); return seg(h, hd, C.grey, 10) + box(hd[0] - 30, hd[1] - 16, 60, 32, C.ink, 6); }
      case 'bell': { const p1 = pt(a[0]), p2 = pt(a[1]); return seg(p1, p2, C.grey, 14) + dot(add(p1, [(p1[0] - p2[0]) * .4, (p1[1] - p2[1]) * .4]), 52, C.ink) + dot(add(p2, [(p2[0] - p1[0]) * .4, (p2[1] - p1[1]) * .4]), 52, C.ink); }
      case 'wristRoller': { const p1 = pt(a[0]), p2 = pt(a[1]), c = mid(a[0], a[1]), w = pt(a[2]); return seg(p1, p2, C.grey, 14) + seg(c, w, C.ink, 4) + dot(w, 28, C.ink); }
      case 'skates': return seg(add(J.na, [-10, 22]), add(J.nt, [10, 22]), C.grey, 8) + seg(add(J.fa, [-10, 22]), add(J.ft, [10, 22]), C.far, 8);
      case 'machine': return seg(pt(a[0]), pt(a[1]), C.grey, 30);
      case 'arc': { const c = pt(a[0]); return ring(c, a[1], C.coral, 4).replace('/>', ' stroke-dasharray="10 12"/>'); }
      case 'jump': { const c = pt(a[0]); return seg(add(c, [-a[1], 0]), add(c, [a[1], 0]), C.coral, 6, ' stroke-dasharray="4 14"'); }
      case 'belly': { const c = add(lerp(pt(a[0]), pt(a[1]), .35), [a[2] || 22, 0]), r = pt(a[3])[0]; return `<ellipse cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${r1(r)}" ry="46" fill="${C.teal}"/>` + seg(add(c, [r * .4, -20]), add(c, [r * .4, 20]), C.coral, 6); }
      case 'line': return seg(pt(a[0]), pt(a[1]), a[2] || C.grey, a[3] || 8);
      default: throw new Error(`unknown prop ${kind}`);
    }
  }

  function render(entry, p) {
    const { J } = poseAt(entry, p);
    let back = '', front = '';
    for (const pr of entry.P || []) { const s = prop(pr, J); if (BACK.has(pr[0]) || pr.back) back += s; else front += s; }
    const body = (entry.v !== 'side' ? drawFront : drawSide)(J, entry.foc);
    const floor = entry.noFloor || entry.v === 'top' ? '' : seg([140, G + 8], [1330, G + 8], C.light, 6);
    const svg = floor + back + body + front;
    return entry.sc ? `<g transform="translate(650,915) scale(${entry.sc}) translate(-650,-915)">${svg}</g>` : svg;
  }
  const stages = entry => compile(entry).keys.filter(k => k.name).map(k => ({ at: Math.round(k.t * 1000) / 1000, name: k.name }));
  const joints = (entry, p) => poseAt(entry, p).J;
  return { render, stages, joints, compile };
}
