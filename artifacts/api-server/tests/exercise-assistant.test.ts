import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import router from '../src/routes/exercise-assistant';
import { exerciseAssistantInputError, exerciseAssistantReply } from '../src/lib/exercise-assistant';
import { setAssistantResponse, providerCalls, failAssistant } from './fixtures/exercise-assistant-ai';

const validReply = () => ({
  status: 'guidance', confidence: 'medium', exerciseName: 'ضغط صدر بالجهاز',
  answer: 'اضبط المقابض قرب منتصف الصدر، ثم ادفع بتحكم.', targetMuscles: ['الصدر'],
  setup: ['اسند ظهرك وثبت القدمين.'], seatGuidance: 'المقابض عند منتصف الصدر؛ لا يوجد رقم موحد.',
  steps: ['ادفع للأمام بتحكم.'], mistakes: ['رفع الكتفين.'], observations: ['الجهاز ظاهر.'],
  clarificationQuestion: '', safetyNote: 'اسأل مدرب النادي عند عدم التأكد.',
});
const photo = () => {
  const bytes = Buffer.alloc(120, 0);
  bytes[0] = 0xff; bytes[1] = 0xd8; bytes[2] = 0xff;
  return bytes.toString('base64');
};
test('input requires a question/photo; photo consent, bytes, MIME and size are checked', () => {
  assert.ok(exerciseAssistantInputError({ intent: 'question' }));
  assert.equal(exerciseAssistantInputError({ intent: 'question', question: 'كيف أسوي ضغط الصدر؟' }), null);
  assert.ok(exerciseAssistantInputError({ intent: 'equipment', imageBase64: photo(), mimeType: 'image/jpeg' }));
  assert.equal(exerciseAssistantInputError({ intent: 'equipment', imageBase64: photo(), mimeType: 'image/jpeg', photoConsent: true }), null);
  assert.ok(exerciseAssistantInputError({ intent: 'equipment', imageBase64: photo(), mimeType: 'image/png', photoConsent: true }));
  assert.ok(exerciseAssistantInputError({ intent: 'equipment', imageBase64: '???', mimeType: 'image/jpeg', photoConsent: true }));
  assert.ok(exerciseAssistantInputError({ intent: 'equipment', imageBase64: Buffer.alloc(1_800_003).toString('base64'), mimeType: 'image/jpeg', photoConsent: true }));
});
test('low-confidence identification becomes clarification, never confident technique advice', () => {
  const reply = exerciseAssistantReply({ ...validReply(), confidence: 'low' }, true);
  assert.equal(reply.status, 'needs_details');
  assert.equal(reply.exerciseName, '');
  assert.deepEqual(reply.steps, []);
  assert.deepEqual(reply.setup, []);
  assert.ok(reply.clarificationQuestion);
  assert.match(reply.safetyNote, /صورة ثابتة/);
});
test('text cannot pretend to have seen the user; stop responses contain no exercise instructions', () => {
  const reply = exerciseAssistantReply(validReply(), false);
  assert.equal(reply.source, 'text');
  assert.deepEqual(reply.observations, []);
  const stop = exerciseAssistantReply({ ...validReply(), status: 'stop' }, true);
  assert.deepEqual(stop.steps, []);
  assert.equal(stop.seatGuidance, '');
});
test('route enforces access before provider, supports text/image and validates provider errors', async () => {
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use((req, _res, next) => { (req as any).log = { warn() {} }; next(); });
  app.use(router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address(); assert(address && typeof address === 'object');
  const post = async (body: unknown, access = 'active') => fetch(`http://127.0.0.1:${address.port}/openai/exercise-assistant`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-test-access': access }, body: JSON.stringify(body),
  });
  try {
    setAssistantResponse(validReply());
    for (const [access, status] of [['guest', 401], ['inactive', 402], ['unavailable', 503]] as const) {
      assert.equal((await post({ intent: 'question', question: 'ضغط صدر' }, access)).status, status);
    }
    assert.equal(providerCalls.length, 0);
    assert.equal((await post({ intent: 'question', question: '  ' })).status, 400);
    assert.equal((await post({ intent: 'equipment', imageBase64: photo(), mimeType: 'image/jpeg' })).status, 400);
    assert.equal((await post({ intent: 'question', question: 'س'.repeat(1001) })).status, 400);
    assert.equal((await post({ intent: 'question', question: 'ضغط', history: Array.from({ length: 7 }, () => ({ role: 'user', content: 'سؤال' })) })).status, 400);
    assert.equal(providerCalls.length, 0);
    const text = await post({ intent: 'question', question: 'ضغط صدر', history: [{ role: 'user', content: 'أنا أبحث عن جهاز الصدر' }] });
    assert.equal(text.status, 200);
    assert.equal(text.headers.get('cache-control'), 'no-store');
    assert.equal((await text.json()).source, 'text');
    assert.equal(providerCalls[0].messages[1].content, 'أنا أبحث عن جهاز الصدر');
    assert.ok(!JSON.stringify(providerCalls[0]).includes('image_url'));
    const image = await post({ intent: 'equipment', imageBase64: photo(), mimeType: 'image/jpeg', photoConsent: true });
    assert.equal(image.status, 200);
    assert.equal((await image.json()).source, 'image');
    assert.match(providerCalls[1].messages.at(-1).content[1].image_url.url, /^data:image\/jpeg;base64,/);
    setAssistantResponse({ invalid: true });
    assert.equal((await post({ intent: 'question', question: 'ضغط صدر' })).status, 502);
    failAssistant();
    assert.equal((await post({ intent: 'question', question: 'ضغط صدر' })).status, 502);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  }
});
