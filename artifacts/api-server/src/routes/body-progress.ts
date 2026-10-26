import { Router, type IRouter } from "express";
import {
  AnalyzeBodyProgressBody,
  AnalyzeBodyProgressResponse,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();
const requestWindowMs = 10 * 60 * 1000;
const requestLimit = 4;
const requestCounts = new Map<string, { startedAt: number; count: number }>();

const BODY_PROGRESS_INSTRUCTIONS = `أنت مساعد داعم لمقارنة التقدم البدني للبالغين فقط. قارن الصورتين والقياسات والأوزان التي أرسلها المستخدم، بلغة عربية واضحة ومحايدة. لا تتعرف على هوية الأشخاص ولا تستنتج العمر أو الجنس أو نسبة الدهون أو الحالة الصحية، ولا تشخّص أو تقدّر قياسات غير مذكورة. لا تستخدم عبارات مخجلة ولا تجعل فقدان الوزن هدفًا بحد ذاته، ولا تقترح حمية قاسية أو سلوكًا مؤذيًا. إذا اختلفت الإضاءة أو الوقفة أو الملابس، اذكر أن المقارنة البصرية محدودة. احسب تغير الوزن والقياسات من الأرقام المرسلة فقط. أعطِ ملاحظة واقعية واحدة إلى خمس ملاحظات، ثم نقطة تركيز عملية ومستدامة للأسبوع القادم. لا تقدم نصيحة طبية. أعد JSON صالحًا فقط بالمفاتيح: summary (ملخص قصير)، observations (مصفوفة نصوص)، focus (نقطة تركيز واحدة)، disclaimer (تنبيه مختصر أن الصور والأرقام تقديرية وليست تشخيصًا).`;

function isRateLimited(key: string): boolean {
  const now = Date.now();
  if (requestCounts.size > 1000) {
    for (const [address, bucket] of requestCounts) {
      if (now - bucket.startedAt >= requestWindowMs) requestCounts.delete(address);
    }
  }
  const current = requestCounts.get(key);
  if (!current || now - current.startedAt >= requestWindowMs) {
    requestCounts.set(key, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > requestLimit;
}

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

  const clientAddress = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (isRateLimited(clientAddress)) {
    res.status(429).json({ error: "وصلت للحد المؤقت من المقارنات. جرّب بعد قليل." });
    return;
  }

  const metrics = {
    beforeWeightKg: parsed.data.beforeWeightKg ?? null,
    afterWeightKg: parsed.data.afterWeightKg ?? null,
    beforeMeasurements: parsed.data.beforeMeasurements ?? {},
    afterMeasurements: parsed.data.afterMeasurements ?? {},
  };

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.6-terra",
      max_completion_tokens: 1200,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: BODY_PROGRESS_INSTRUCTIONS },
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
    });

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
    req.log.error({ err: error }, "AI body progress comparison failed");
    res.status(503).json({ error: "تحليل المقارنة غير متاح الآن. حاول لاحقًا." });
  }
});

export default router;
