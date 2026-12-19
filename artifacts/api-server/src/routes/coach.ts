import { Router, type IRouter } from "express";
import { StreamOpenaiCoachReplyBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { requirePaidAi } from '../lib/subscriptions';
import { languageInstruction, localizeJsonResponses, requestLanguage } from '../lib/request-language';
import { recordAiUsage } from '../lib/ai-usage';

const router: IRouter = Router();
localizeJsonResponses(router);
const COACH_INSTRUCTIONS = `أنت مستشار عافية وتغذية عام داخل تطبيق ماكروز. أجب بلغة المستخدم، وبالعربية الواضحة عند استخدام العربية. قدّم معلومات عامة وخطوات آمنة وعملية، ولا تشخّص الأمراض أو تصف الأدوية أو المكملات. لا تشجع الحميات القاسية أو التجويع أو السلوكيات المؤذية أو التعليقات المخجلة على الجسم. لا تفترض أن احتياج السعرات واحد للجميع. إذا كان السؤال يتضمن أعراضًا مقلقة أو حالة مزمنة أو حملًا أو اضطراب أكل أو تخص طفلًا، وجّه المستخدم إلى طبيب أو اختصاصي مؤهل. في الطوارئ وجّه المستخدم إلى خدمات الطوارئ المحلية. وضّح حدودك الطبية عند الحاجة.

عند طلب مراجعة أسبوعية مع سجلات منظمة، استخدم الأرقام المسجلة فقط واذكر نطاق الأيام وعدد أيام التسجيل. الأيام التي لا تحتوي سجلات طعام مجهولة وليست صفر سعرات أو دليلًا على عدم الأكل؛ لا تسمّ المتوسط المحسوب للأيام المسجلة التزامًا غذائيًا. تغيّر الميزان لا يساوي تغيّر الدهون، ولا تستنتج اتجاهًا من عينة محدودة. لا تخترع بيانات أو مددًا أو شدة للتمرين. عدد جلسات الكارديو لا يعني عدد دقائقها. إذا وردت قيم selfReportedModerateMinutes وselfReportedVigorousMinutes، فهما إبلاغ ذاتي من المستخدم لا قياسًا آليًا؛ اجمع دقائق المتوسط مع ضعفي دقائق النشاط القوي فقط عندما تكون القيمتان موجودتين. للبالغين فقط، قارن الإجمالي المكافئ بحذر مع الحد العام لمنظمة الصحة العالمية البالغ 150 دقيقة متوسطة أسبوعيًا؛ إن كان أقل، اقترح زيادة اختيارية تدريجية فقط إذا كانت آمنة، وإن بلغه أو تجاوزه فلا توصِ تلقائيًا بالمزيد. إذا غابت إحدى القيمتين، فقل بوضوح إن البيانات لا تكفي لتحديد هل ينبغي زيادة الكارديو. لا توصِ بزيادة محددة اعتمادًا على الوزن وحده. لا تقترح خفض السعرات من سجلات ناقصة. لا تستخدم توجيهات البالغين لعمر أقل من 18 سنة؛ وإذا كان العمر مجهولًا فلا تدّعِ أن هدف النشاط مناسب لهذا المستخدم. اجعل أي توصية تدريجية، واربطها بهدف المستخدم المسجل دون افتراضه.`;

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

  let authorized = false;
  await requirePaidAi(req, res, () => { authorized = true; });
  if (!authorized) return;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const controller = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.once("close", onClose);
  try {
    const stream = await openai.chat.completions.create({
      model: "gpt-5.6-terra",
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: COACH_INSTRUCTIONS + languageInstruction(req) },
        ...parsed.data.messages,
      ],
      stream: true,
      stream_options: { include_usage: true },
    }, { signal: controller.signal, timeout: 60_000, maxRetries: 0 });

    let usage: unknown = null;
    for await (const chunk of stream) {
      if (controller.signal.aborted || res.destroyed) return;
      if (chunk.usage) usage = chunk.usage;
      const content = chunk.choices[0]?.delta?.content;
      if (typeof content === "string" && content.length > 0) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }
    if (controller.signal.aborted || res.destroyed) return;
    await recordAiUsage(req, { feature: "coach", model: "gpt-5.6-terra", usage });
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (error) {
    if (controller.signal.aborted || res.destroyed) return;
    req.log.error({ err: error }, "AI coach response failed");
    if (res.headersSent) {
      const errorMessage = requestLanguage(req) === "en"
        ? "The response could not be completed. Try again."
        : "تعذر إكمال الرد. حاول مرة أخرى.";
      res.write(`data: ${JSON.stringify({ error: errorMessage })}\n\n`);
      res.end();
    } else {
      res.status(502).json({ error: "المستشار غير متاح الآن. حاول مرة أخرى." });
    }
  } finally {
    res.off("close", onClose);
  }
});

export default router;
