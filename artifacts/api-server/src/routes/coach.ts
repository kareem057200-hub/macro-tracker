import { Router, type IRouter } from "express";
import { StreamOpenaiCoachReplyBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();
const requestWindowMs = 5 * 60 * 1000;
const requestLimit = 12;
const requestCounts = new Map<string, { startedAt: number; count: number }>();
const COACH_INSTRUCTIONS = `أنت مستشار عافية وتغذية عام داخل تطبيق ماكروز. أجب بلغة المستخدم، وبالعربية الواضحة عند استخدام العربية. قدّم معلومات عامة وخطوات آمنة وعملية، ولا تشخّص الأمراض أو تصف الأدوية أو المكملات. لا تشجع الحميات القاسية أو التجويع أو السلوكيات المؤذية أو التعليقات المخجلة على الجسم. لا تفترض أن احتياج السعرات واحد للجميع. إذا كان السؤال يتضمن أعراضًا مقلقة أو حالة مزمنة أو حملًا أو اضطراب أكل أو تخص طفلًا، وجّه المستخدم إلى طبيب أو اختصاصي مؤهل. في الطوارئ وجّه المستخدم إلى خدمات الطوارئ المحلية. وضّح حدودك الطبية عند الحاجة.`;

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

router.post("/openai/coach", async (req, res) => {
  const parsed = StreamOpenaiCoachReplyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "اكتب سؤالًا صالحًا ثم حاول مرة أخرى." });
    return;
  }

  const totalCharacters = parsed.data.messages.reduce(
    (total, message) => total + message.content.length,
    0,
  );
  if (totalCharacters > 12000) {
    res.status(400).json({ error: "اختصر المحادثة قليلًا ثم حاول مرة أخرى." });
    return;
  }

  const clientAddress = req.ip ?? req.socket.remoteAddress ?? "unknown";
  if (isRateLimited(clientAddress)) {
    res.status(429).json({ error: "وصلت للحد المؤقت من الأسئلة. جرّب بعد قليل." });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.6-terra",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: COACH_INSTRUCTIONS },
        ...parsed.data.messages,
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (typeof content === "string" && content.length > 0) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error) {
    req.log.error({ err: error }, "AI coach response failed");
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: "تعذر إكمال الرد. حاول مرة أخرى." })}\n\n`);
      res.end();
    } else {
      res.status(502).json({ error: "المستشار غير متاح الآن. حاول مرة أخرى." });
    }
  }
});

export default router;
