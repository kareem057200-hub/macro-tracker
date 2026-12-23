import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import express from 'express';
import router from '../src/routes/food-transcription';
import { audioTestState } from './fixtures/food-transcription-audio';

let server: Server;
let url: string;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.log = { warn() {} } as typeof req.log;
    next();
  });
  app.use(router);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  assert(address && typeof address === 'object');
  url = `http://127.0.0.1:${address.port}/openai/food-transcription`;
});

after(() => new Promise<void>((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

async function transcribe(bytes: Buffer) {
  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionConsent: true, audioBase64: bytes.toString('base64') }),
  });
}

test('native M4A food recordings are sent to transcription without conversion', async () => {
  audioTestState.conversionCount = 0;
  audioTestState.lastSpeechFormat = '';
  const audio = Buffer.alloc(520);
  audio.write('ftyp', 4, 'ascii');

  const response = await transcribe(audio);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: 'بيضة مسلوقة' });
  assert.equal(audioTestState.conversionCount, 0);
  assert.equal(audioTestState.lastSpeechFormat, 'm4a');
});

test('other food recordings still pass through the compatible-format conversion', async () => {
  audioTestState.conversionCount = 0;
  audioTestState.lastSpeechFormat = '';
  const audio = Buffer.alloc(520);
  audio.write('RIFF', 0, 'ascii');

  const response = await transcribe(audio);
  assert.equal(response.status, 200);
  assert.equal(audioTestState.conversionCount, 1);
  assert.equal(audioTestState.lastSpeechFormat, 'wav');
});

test('unsupported upstream audio formats become a client-correctable 422', async () => {
  const audio = Buffer.alloc(520);
  audio.write('ftyp', 4, 'ascii');

  try {
    for (const upstreamStatus of [400, 415]) {
      audioTestState.upstreamStatus = upstreamStatus;
      const response = await transcribe(audio);
      assert.equal(response.status, 422);
      assert.deepEqual(await response.json(), { error: 'تعذر قراءة صيغة التسجيل. أعد تسجيله أو اكتب الوصف.' });
    }
  } finally {
    audioTestState.upstreamStatus = null;
  }
});

test('temporary transcription provider failures remain retryable 503 responses', async () => {
  const audio = Buffer.alloc(520);
  audio.write('ftyp', 4, 'ascii');
  audioTestState.upstreamStatus = 429;
  try {
    const response = await transcribe(audio);
    assert.equal(response.status, 503);
  } finally {
    audioTestState.upstreamStatus = null;
  }
});
