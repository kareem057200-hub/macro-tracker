import assert from 'node:assert/strict';
import test from 'node:test';
import { getDailyNutritionTip, NUTRITION_TIPS } from '../lib/nutrition-tips.ts';

test('nutrition tips are bilingual, sourced, unique, and rotate by calendar day', () => {
  assert.equal(NUTRITION_TIPS.length, 16);
  assert.equal(new Set(NUTRITION_TIPS.map((tip) => tip.id)).size, NUTRITION_TIPS.length);

  for (const tip of NUTRITION_TIPS) {
    for (const field of ['title', 'question', 'truth', 'action']) {
      assert.ok(tip[field].ar.trim(), `${tip.id} is missing Arabic ${field}`);
      assert.ok(tip[field].en.trim(), `${tip.id} is missing English ${field}`);
    }
    assert.ok(tip.source.trim(), `${tip.id} is missing a source label`);
    assert.ok(tip.sourceUrl.startsWith('https://'), `${tip.id} has an unsafe source URL`);
  }

  const firstDay = new Date(2026, 0, 1);
  const nextDay = new Date(2026, 0, 2);
  assert.notEqual(getDailyNutritionTip(firstDay).id, getDailyNutritionTip(nextDay).id);
  assert.equal(getDailyNutritionTip(firstDay), NUTRITION_TIPS[0]);
});
