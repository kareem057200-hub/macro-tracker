import { Router, type IRouter } from "express";
import {
  AnalyzeWorkoutFrameBody,
  AnalyzeWorkoutFrameResponse,
  SendWorkoutVoiceTurnBody,
  SendWorkoutVoiceTurnResponse,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { ensureCompatibleFormat, voiceChat } from "@workspace/integrations-openai-ai-server/audio";

const router: IRouter = Router();
const windowMs = 60 * 1000;
const frameLimit = 8;
const voiceLimit = 5;
const frameRequests = new Map<string, { startedAt: number; count: number }>();
const voiceRequests = new Map<string, { startedAt: number; count: number }>();

const TECHNIQUE_INSTRUCTIONS = `أنت مدرب لياقة مساعد داخل تطبيق ماكروز. حلّل لقطة ثابتة واحدة فقط ولا تدّعِ أنك شاهدت الحركة كاملة أو تستطيع تأكيد السلامة. لا تستنتج العمر أو الجنس أو الحالة الصحية. إذا لم يظهر الجسم أو زاوية التصوير غير مناسبة، أعد status=unclear واطلب تعديل الكاميرا. أعطِ ملاحظة واحدة واضحة ولطيفة، ولا تشجع على زيادة الوزن أو التكرارات. عند ظهور وضعية قد تكون خطرة استخدم status=adjust، واقترح التوقف أو تخفيف الحمل دون تشخيص. اذكر دائمًا أن التحليل تقديري من لقطة واحدة. أجب بالعربية، وأعد JSON صالحًا فقط بالمفاتيح: status (looks_ok أو adjust أو unclear)، feedback (ملاحظة قصيرة)، cue (توجيه واحد فوري)، confidence (low أو medium)، safetyNote (تنبيه مختصر).`;

function isRateLimited(
  requests: Map<string, { startedAt: number; count: number }>,
  key: string,
  limit: number,
): boolean {
  const now = Date.now();
  if (requests.size > 1000) {
    for (const [address, bucket] of requests) {
      if (now - bucket.startedAt >= windowMs) requests.delete(address);
    }
  }
  const current = requests.get(key);
  if (!current || now - current.startedAt >= windowMs) {
    requests.set(key, { startedAt: now, count: 1 });
    return false;
  }
  current.count += 1;
  return current.count > limit;
}

function isBase64(value: string): boolean {
  return /^[A-Za-z0-9+/]+={0,2}$/.test(value) && value.length % 4 === 0;
}

router.post("/openai/workout-frame", async (req, res): Promise<void> => {
  const parsed = AnalyzeWorkoutFrameBody.safeParse(req.body);
  if (!parsed.success || parsed.data.sessionConsent !== true) {
    res.status(400).json({ error: "ابدأ المدرب المباشر ووافق على إرسال اللقطات أولًا." });
    return;
  }
  if (!isBase64(parsed.data.frameBase64)) {
    res.status(400).json({ error: "تعذر قراءة لقطة الكاميرا. حاول مرة أخرى." });
    return;
  }

  const imageBytes = Buffer.from(parsed.data.frameBase64, "base64");
  if (imageBytes.length < 100 || imageBytes.length > 1_800_000) {
    res.status(400).json({ error: "حجم لقطة الكاميرا غير مناسب للتحليل." });
    return;
  }

  const clientAddress = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (isRateLimited(frameRequests, clientAddress, frameLimit)) {
    res.status(429).json({ error: "وصلت للحد المؤقت لتحليل الكاميرا. انتظر قليلًا." });
    return;
  }

  try {
    const { exerciseName, setNumber, reps, weightKg } = parsed.data;
    const completion = await openai.chat.completions.create({
      model: "gpt-5.6-terra",
      max_completion_tokens: 8192,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: TECHNIQUE_INSTRUCTIONS },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `التمرين: ${exerciseName}. المجموعة: ${setNumber ?? "غير محددة"}. التكرارات المسجلة: ${reps ?? "غير محددة"}. الوزن بالكيلوغرام: ${weightKg ?? "غير محدد"}. حلّل ما يظهر في هذه اللقطة فقط.`,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/jpeg;base64,${parsed.data.frameBase64}`,
                detail: "high",
              },
            },
          ],
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (typeof content !== "string" || content.length === 0) {
      throw new Error("AI returned an empty workout frame response");
    }
    const output = AnalyzeWorkoutFrameResponse.safeParse(JSON.parse(content));
    if (!output.success) {
      req.log.error({ errors: output.error.message }, "Workout frame response did not match the API contract");
      res.status(502).json({ error: "تعذر تجهيز ملاحظة التكنيك الآن." });
      return;
    }

    res.json(output.data);
  } catch (error) {
    req.log.error(
      { errorType: error instanceof Error ? error.name : "unknown" },
      "Workout frame analysis failed",
    );
    res.status(502).json({ error: "مدرب الكاميرا غير متاح الآن. حاول بعد قليل." });
  }
});

router.post("/openai/workout-voice", async (req, res): Promise<void> => {
  const parsed = SendWorkoutVoiceTurnBody.safeParse(req.body);
  if (!parsed.success || parsed.data.sessionConsent !== true) {
    res.status(400).json({ error: "ابدأ المدرب المباشر ووافق على إرسال الصوت أولًا." });
    return;
  }
  if (!isBase64(parsed.data.audioBase64)) {
    res.status(400).json({ error: "تعذر قراءة التسجيل الصوتي. حاول مرة أخرى." });
    return;
  }

  const audioBytes = Buffer.from(parsed.data.audioBase64, "base64");
  if (audioBytes.length < 512 || audioBytes.length > 6 * 1024 * 1024) {
    res.status(400).json({ error: "مدة التسجيل أو حجمه غير مناسب. تحدث لثوانٍ قليلة ثم أعد المحاولة." });
    return;
  }

  const clientAddress = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (isRateLimited(voiceRequests, clientAddress, voiceLimit)) {
    res.status(429).json({ error: "وصلت للحد المؤقت من الأسئلة الصوتية. جرّب بعد قليل." });
    return;
  }

  try {
    const audio = await ensureCompatibleFormat(audioBytes);
    const voiceInstructions = `أنت مدرب لياقة صوتي داخل تطبيق ماكروز. أجب بالعربية الواضحة وبجمل قصيرة تصلح للرد الصوتي. سياق الجلسة: التمرين ${parsed.data.exerciseName}؛ المجموعة ${parsed.data.setNumber ?? "غير محددة"}؛ التكرارات ${parsed.data.reps ?? "غير محددة"}؛ الوزن ${parsed.data.weightKg ?? "غير محدد"} كغ. آخر ملاحظة من لقطة الكاميرا: ${parsed.data.lastTechniqueCue?.trim() || "لا توجد ملاحظة بعد"}. جاوب على سؤال المستخدم. لا تدّعِ أنك شاهدت حركة كاملة؛ تحليل الكاميرا مبني على لقطات ثابتة متباعدة وقد يكون غير دقيق. إذا ذكر ألمًا أو دوخة، انصحه بالتوقف وطلب تقييم مختص. لا تشخّص إصابة ولا تصف علاجًا ولا تطلب زيادة حمل خطر.`;
    const reply = await voiceChat(audio.buffer, "alloy", audio.format, "mp3", voiceInstructions);
    const output = SendWorkoutVoiceTurnResponse.safeParse({
      transcript: reply.transcript.slice(0, 1000),
      replyAudioBase64: reply.audioResponse.toString("base64"),
      replyMimeType: "audio/mpeg",
    });
    if (!output.success) {
      req.log.error({ errors: output.error.message }, "Workout voice response did not match the API contract");
      res.status(502).json({ error: "تعذر تجهيز الرد الصوتي الآن." });
      return;
    }

    res.json(output.data);
  } catch (error) {
    req.log.error(
      { errorType: error instanceof Error ? error.name : "unknown" },
      "Workout voice turn failed",
    );
    res.status(502).json({ error: "المدرب الصوتي غير متاح الآن. حاول بعد قليل." });
  }
});

export default router;
