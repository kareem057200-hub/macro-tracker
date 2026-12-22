import { Router, type IRouter } from "express";
import { languageInstruction, localizeJsonResponses } from '../lib/request-language';
import {
  AnalyzeBodyProgressBody,
  AnalyzeBodyProgressResponse,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { requirePaidAi } from '../lib/subscriptions';
import { recordAiUsage } from '../lib/ai-usage';

const router: IRouter = Router();
localizeJsonResponses(router);

const BODY_PROGRESS_INSTRUCTIONS = `أنت مساعد داعم لمقارنة التقدم البدني للبالغين فقط. قارن الصورتين والقياسات والأوزان التي أرسلها المستخدم، بلغة عربية واضحة ومحايدة. لا تتعرف على هوية الأشخاص ولا تستنتج العمر أو الجنس أو نسبة الدهون أو الحالة الصحية، ولا تشخّص أو تقدّر قياسات غير مذكورة. لا تستخدم عبارات مخجلة ولا تجعل فقدان الوزن هدفًا بحد ذاته، ولا تقترح حمية قاسية أو سلوكًا مؤذيًا. إذا اختلفت الإضاءة أو الوقفة أو الملابس، اذكر أن المقارنة البصرية محدودة. احسب تغير الوزن والقياسات من الأرقام المرسلة فقط. أعطِ ملاحظة واقعية واحدة إلى خمس ملاحظات، ثم نقطة تركيز عملية ومستدامة للأسبوع القادم. لا تقدم نصيحة طبية. أعد JSON صالحًا فقط بالمفاتيح: summary (ملخص قصير)، observations (مصفوفة نصوص)، focus (نقطة تركيز واحدة)، disclaimer (تنبيه مختصر أن الصور والأرقام تقديرية وليست تشخيصًا).`;

function isBase64Image(value: string): boolean {
  return /^[A-Za-z0-9+/]+={0,2}$/.test(value) && value.length % 4 === 0;
}

router.post("/openai/body-progress", async (req, res): Promise<void> => {
  const parsed = AnalyzeBodyProgressBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "تعذر قراءة صور المقارنة أو القياسات." });
    return;
  }

  if (parsed.data.adultConfirmed !== true) {
    res.status(400).json({ error: "تحليل الصور متاح للبالغين فقط وبعد الموافقة." });
    return;
  }

  if (
    !isBase64Image(parsed.data.beforePhotoBase64) ||
    !isBase64Image(parsed.data.afterPhotoBase64)
  ) {
    res.status(400).json({ error: "صيغة الصور غير صالحة. اختر الصور من جديد." });
    return;
  }

  let authorized = false;
  await requirePaidAi(req, res, () => { authorized = true; });
  if (!authorized) return;

  const metrics = {
    beforeWeightKg: parsed.data.beforeWeightKg ?? null,
    afterWeightKg: parsed.data.afterWeightKg ?? null,
    beforeMeasurements: parsed.data.beforeMeasurements ?? {},
    afterMeasurements: parsed.data.afterMeasurements ?? {},
  };

  const controller = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.once("close", onClose);
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.6-terra",
      max_completion_tokens: 1200,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: BODY_PROGRESS_INSTRUCTIONS + languageInstruction(req) },
        {
          role: "user",
          content: [
            { type: "text", text: `الصورة الأقدم أولًا، ثم الأحدث. الأرقام المرتبطة بهما: ${JSON.stringify(metrics)}` },
            {
              type: "image_url",
              image_url: {
                url: `data:${parsed.data.beforeMimeType};base64,${parsed.data.beforePhotoBase64}`,
                detail: "high",
              },
            },
            {
              type: "image_url",
              image_url: {
                url: `data:${parsed.data.afterMimeType};base64,${parsed.data.afterPhotoBase64}`,
                detail: "high",
              },
            },
          ],
        },
      ],
    }, { signal: controller.signal, timeout: 60_000, maxRetries: 0 });
    if (controller.signal.aborted || res.destroyed) return;
    await recordAiUsage(req, { feature: "body_progress", model: "gpt-5.6-terra", usage: completion.usage });

    const content = completion.choices[0]?.message?.content;
    if (typeof content !== "string" || content.length === 0) {
      throw new Error("AI returned an empty body progress response");
    }

    const output = AnalyzeBodyProgressResponse.safeParse(JSON.parse(content));
    if (!output.success) {
      req.log.error({ errors: output.error.message }, "AI body progress response did not match the API contract");
      res.status(502).json({ error: "تعذر تجهيز المقارنة الآن. حاول مرة أخرى." });
      return;
    }

    res.json(output.data);
  } catch (error) {
    if (controller.signal.aborted || res.destroyed) return;
    req.log.error({ err: error }, "AI body progress comparison failed");
    res.status(503).json({ error: "تحليل المقارنة غير متاح الآن. حاول لاحقًا." });
  } finally {
    res.off("close", onClose);
  }
});

export default router;
