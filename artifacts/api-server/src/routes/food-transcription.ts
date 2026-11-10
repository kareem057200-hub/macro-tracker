import { Router, type IRouter } from 'express';
import { TranscribeFoodBody, TranscribeFoodResponse } from '@workspace/api-zod';
import { ensureCompatibleFormat, speechToText } from '@workspace/integrations-openai-ai-server/audio';
import { requirePaidAi } from '../lib/subscriptions';
import { recordAiUsage } from '../lib/ai-usage';

const router: IRouter = Router();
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
  try {
    const audio = await ensureCompatibleFormat(bytes);
    const transcription = await speechToText(audio.buffer, audio.format);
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
    req.log.warn({ category: error instanceof Error ? error.name : 'audio' }, 'Meal transcription failed');
    res.status(503).json({ error: 'تعذر تحويل الصوت الآن. يمكنك كتابة الوصف أو المحاولة لاحقًا.' });
  }
});
export default router;
