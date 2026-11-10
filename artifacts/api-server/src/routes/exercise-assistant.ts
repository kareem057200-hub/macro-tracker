import { Router, type IRouter } from 'express';
import { AskExerciseAssistantBody } from '@workspace/api-zod';
import { openai } from '@workspace/integrations-openai-ai-server';
import { requirePaidAi } from '../lib/subscriptions';
import { languageInstruction, localizeJsonResponses, requestLanguage } from '../lib/request-language';
import { EXERCISE_ASSISTANT_INSTRUCTIONS, exerciseAssistantInputError, exerciseAssistantReply } from '../lib/exercise-assistant';
import { recordAiUsage } from '../lib/ai-usage';

const router: IRouter = Router();
localizeJsonResponses(router);
router.post('/openai/exercise-assistant', requirePaidAi, async (req, res): Promise<void> => {
  const body = AskExerciseAssistantBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: 'راجع السؤال والصورة ثم حاول مجددًا.' }); return; }
  const invalid = exerciseAssistantInputError(body.data);
  if (invalid) { res.status(400).json({ error: invalid }); return; }
  const input = body.data;
  const controller = new AbortController();
  const onClose = () => controller.abort();
  res.once('close', onClose);
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-5.6-terra',
      max_completion_tokens: 4096,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: EXERCISE_ASSISTANT_INSTRUCTIONS + languageInstruction(req) },
        ...(input.history ?? []).map(message => ({ role: message.role, content: message.content })),
        { role: 'user', content: [
          { type: 'text', text: `نوع الطلب: ${input.intent}. السؤال أو الاسم: ${input.question?.trim() || 'وضّح الجهاز أو الوضعية الظاهرة في الصورة.'}` },
          ...(input.imageBase64 ? [{ type: 'image_url' as const, image_url: {
            url: `data:${input.mimeType};base64,${input.imageBase64}`, detail: 'high' as const,
          } }] : []),
        ] },
      ],
    }, { signal: controller.signal, timeout: 45000, maxRetries: 0 });
    await recordAiUsage(req, { feature: "exercise_assistant", model: "gpt-5.6-terra", usage: completion.usage });
    if (controller.signal.aborted || res.destroyed) return;
    const text = completion.choices[0]?.message?.content;
    if (!text) throw new Error('Empty assistant response');
    const reply = exerciseAssistantReply(JSON.parse(text), !!input.imageBase64, requestLanguage(req));
    res.setHeader('Cache-Control', 'no-store');
    res.json(reply);
  } catch (error) {
    if (controller.signal.aborted || res.destroyed) return;
    // Do not log questions, photos, history, provider payloads or raw exceptions.
    req.log.warn({ errorType: error instanceof Error ? error.name : 'unknown' }, 'Exercise assistant unavailable');
    res.status(502).json({ error: 'تعذر تجهيز الشرح الآن. احتفظ بسؤالك وحاول مجددًا بعد قليل.' });
  } finally {
    res.off('close', onClose);
  }
});
export default router;
