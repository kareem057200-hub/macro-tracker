import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Router, type Request, type Response } from 'express';
import { localizeApiResponse, localizeJsonResponses, requestLanguage } from '../src/lib/request-language';
import { referenceNutrition } from '../src/lib/reference-nutrition';

test('Accept-Language selects English only for English requests and defaults to Arabic', () => {
  assert.equal(requestLanguage({ get: () => 'en-GB,en;q=0.9' }), 'en');
  assert.equal(requestLanguage({ get: () => 'EN-US' }), 'en');
  assert.equal(requestLanguage({ get: () => 'ar-SA,ar;q=0.9' }), 'ar');
  assert.equal(requestLanguage({ get: () => undefined }), 'ar');
});

test('English fixed-food presentation localizes names and notes without changing nutrition/source IDs', () => {
  const arabic = referenceNutrition('banana', 'ar')!;
  const english = referenceNutrition('banana', 'en')!;
  assert.equal(english.productName, 'Banana');
  assert.equal(english.sourceId, arabic.sourceId);
  assert.equal(english.sourceUrl, arabic.sourceUrl);
  for (const field of ['calories', 'protein', 'carbs', 'fat'] as const) assert.equal(english[field], arabic[field]);
  assert.match(english.notes, /fixed USDA.*100 g edible portion/i);
  assert.doesNotMatch(english.notes, /[\u0600-\u06ff]/);
});

test('fixed API errors are translated without changing a user-provided food name', () => {
  const result = localizeApiResponse(
    { error: 'تعذر إكمال الرد. حاول مرة أخرى.', productName: 'تمر هندي خاص', sourceId: 'USDA-FDC-123' },
    'en',
  );
  assert.deepEqual(result, {
    error: 'The response could not be completed. Try again.',
    productName: 'تمر هندي خاص',
    sourceId: 'USDA-FDC-123',
  });
  assert.deepEqual(localizeApiResponse({ error: 'تعذر إكمال الرد. حاول مرة أخرى.' }, 'ar'), {
    error: 'تعذر إكمال الرد. حاول مرة أخرى.',
  });
});

test('route localization works on its own and does not double-wrap shared responses', () => {
  const router = Router();
  localizeJsonResponses(router);
  localizeJsonResponses(router);
  let translated: unknown;
  const response = {
    json(value: unknown) {
      translated = value;
      return this;
    },
  } as unknown as Response;
  const request = { get: (name: string) => name === 'accept-language' ? 'en-US' : undefined } as Request;
  const middleware = (router as unknown as { stack: { handle: (req: Request, res: Response, next: () => void) => void }[] }).stack;
  for (const layer of middleware) layer.handle(request, response, () => {});
  response.json({ error: 'تعذر إكمال الرد. حاول مرة أخرى.' });
  assert.deepEqual(translated, { error: 'The response could not be completed. Try again.' });
});
