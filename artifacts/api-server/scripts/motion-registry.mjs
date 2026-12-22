// Registry for per-exercise keyframed diagrams (motion-data-*.mjs), rendered by motion-pose-engine.mjs.
// Each data module exports { family, desc, entries }. Matching is by exact lowercase englishName only.
import { createPoseEngine } from './motion-pose-engine.mjs';

// Optional legacy per-entry tables are not present in this workspace.
// The current library's exercise-specific families live in exercise-motion-diagrams.mjs.
const MODULES = [];
const MOTION = { rep: 'dynamic', hold: 'static-hold', loop: 'cyclic', seq: 'sequence' };

export function createRegistry(X) {
  const E = createPoseEngine(X);
  const families = {}, desc = {}, byName = new Map();
  for (const m of MODULES) {
    desc[m.family] = m.desc;
    families[m.family] = (p, v) => E.render(v.entry, p);
    for (const e of m.entries) {
      const key = e.n.toLowerCase();
      if (byName.has(key)) throw new Error(`duplicate motion entry ${e.n}`);
      if (!MOTION[e.m]) throw new Error(`${e.n}: bad motion ${e.m}`);
      byName.set(key, { family: m.family, entry: e });
    }
  }
  return {
    families, desc, engine: E,
    lookup: n => byName.get(n),
    motionOf: e => MOTION[e.m],
    stages: e => E.stages(e),
    families_list: MODULES.map(m => m.family),
  };
}
