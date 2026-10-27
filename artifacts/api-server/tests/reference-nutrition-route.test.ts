import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import router from '../src/routes/food-nutrition';
import { referenceNutrition } from '../src/lib/reference-nutrition';

test('typed reference requests stay deterministic without AI; brands and dishes request details', async () => {
  const app = express();
  app.use(express.json());
  app.use(router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  try {
    const address = server.address();
    assert(address && typeof address === 'object');
    async function post(details: string, brand = '') {
      const response = await fetch(`http://127.0.0.1:${address.port}/openai/food-nutrition`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionConsent: true, details, brand }),
      });
      assert.equal(response.status, 200);
      return response.json();
    }
    for (let i = 0; i < 5; i++) {
      assert.deepEqual(await post('موز ١٥٠٫٥ غرام'), referenceNutrition('banana'));
      assert.deepEqual(await post('hard boiled egg 75.5g'), referenceNutrition('بيض مسلوق جيدا'));
    }
    for (const [details, brand] of [['banana bread', ''], ['banana', 'Brand'], ['كبسة دجاج', '']]) {
      const body = await post(details, brand);
      assert.equal(body.status, 'needs_details');
      for (const field of ['calories', 'protein', 'carbs', 'fat']) assert.equal(body[field], null);
      assert.equal(body.sourceType, 'unknown');
    }
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
