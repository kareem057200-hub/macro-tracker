import { Router, type IRouter } from 'express';
import { TranscribeFoodBody, TranscribeFoodResponse } from '@workspace/api-zod';
import { detectAudioFormat, ensureCompatibleFormat, speechToText } from '@workspace/integrations-openai-ai-server/audio';
import { requirePaidAi } from '../lib/subscriptions';
import { recordAiUsage } from '../lib/ai-usage';
import { localizeJsonResponses } from '../lib/request-language';

const router: IRouter = Router();
localizeJsonResponses(router);
router.post('/openai/food-transcription', requirePaidAi, async (req, res): Promise<void> => {
  const parsed = TranscribeFoodBody.safeParse(req.body);
  if (!parsed.success || parsed.data.sessionConsent !== true
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(parsed.data.audioBase64)
    || parsed.data.audioBase64.length % 4 !== 0) {
    res.status(400).json({ error: 'وافق على إرسال التسجيل، وسجّل وصف الوجبة من جديد.' });
    return;
  }
  const bytes = Buffer.from(parsed.data.audioBase64, 'base64');
  if (bytes.length < 512 || bytes.length > 6 * 1024 * 1024) {
    res.status(400).json({ error: 'التسجيل فارغ أو طويل جدًا. سجّل وصفًا قصيرًا للوجبة.' });
    return;
  }
  const detectedFormat = detectAudioFormat(bytes);
  if (detectedFormat === 'unknown') {
    res.status(400).json({ error: 'صيغة التسجيل غير مدعومة. سجّل الصوت من جديد أو اكتب الوصف.' });
    return;
  }
  const controller = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.once('close', onClose);
  try {
    // Expo records AAC audio in an M4A/MP4 container. OpenAI accepts M4A
    // directly; keeping it avoids an unnecessary ffmpeg conversion that can
    // fail on otherwise valid phone recordings.
    const audio = detectedFormat === 'mp4'
      ? { buffer: bytes, format: 'm4a' as const }
      : await ensureCompatibleFormat(bytes, { signal: controller.signal });
    const transcription = await speechToText(audio.buffer, audio.format, {
      signal: controller.signal,
      timeoutMs: 45_000,
    });
    if (controller.signal.aborted || res.destroyed) return;
    await recordAiUsage(req, {
      feature: 'food_transcription',
      model: 'gpt-4o-mini-transcribe',
      audioDurationSeconds: transcription.durationSeconds,
    });
    const text = transcription.text.trim().slice(0, 1200);
    if (!text) {
      res.status(422).json({ error: 'لم يتضح الكلام في التسجيل. حاول مجددًا أو اكتب الوصف.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(TranscribeFoodResponse.parse({ text }));
  } catch (error) {
    const upstreamStatus = error && typeof error === 'object' && 'status' in error
      && typeof (error as { status?: unknown }).status === 'number'
      ? (error as { status: number }).status
      : undefined;
    req.log.warn({
      category: error instanceof Error ? error.name : 'audio',
      upstreamStatus,
      format: detectedFormat,
      audioBytes: bytes.length,
    }, 'Meal transcription failed');
    if (!controller.signal.aborted && !res.destroyed) {
      const statusCode = upstreamStatus === 400 || upstreamStatus === 415 ? 422 : 503;
      const message = statusCode === 422
        ? 'تعذر قراءة صيغة التسجيل. أعد تسجيله أو اكتب الوصف.'
        : 'تعذر تحويل الصوت الآن. يمكنك كتابة الوصف أو المحاولة لاحقًا.';
      res.status(statusCode).json({ error: message });
    }
  } finally {
    res.off('close', onClose);
  }
});
export default router;
