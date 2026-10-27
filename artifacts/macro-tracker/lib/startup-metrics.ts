// Timing categories only. Never include account identifiers, tokens or health data.
const recorded = new Set<string>();
export function startupMark(stage: 'shell' | 'fonts' | 'identity' | 'diary' | 'interactive') {
  if (recorded.has(stage)) return;
  recorded.add(stage);
  globalThis.performance?.mark?.(`macro:${stage}`);
}
