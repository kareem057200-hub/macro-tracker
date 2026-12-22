import { Router } from 'express';
import { GenerateWorkoutPlanBody } from '@workspace/api-zod';
import { openai } from '@workspace/integrations-openai-ai-server';
import { requirePaidAi } from '../lib/subscriptions';
import { languageInstruction, localizeJsonResponses } from '../lib/request-language';
import { recordAiUsage } from '../lib/ai-usage';
import plannerCatalog from '../lib/workout-planner-catalog.json' with { type: 'json' };
import { selectWorkoutCatalog, validateWorkoutProposal, WORKOUT_PLANNER_INSTRUCTIONS } from '../lib/workout-planner';

const router = Router();
localizeJsonResponses(router);
const EXERCISE_LIBRARY = plannerCatalog.exercises;
const EQUIPMENT = plannerCatalog.equipment;
router.post('/openai/workout-plan', requirePaidAi, async (req, res): Promise<void> => {
  const parsed = GenerateWorkoutPlanBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'راجع عدد الأيام والوقت وتفضيلات الجدول.' }); return; }
  const input = parsed.data;
  if (!input.equipment.every(id => EQUIPMENT.some(e => e.id === id))) {
    res.status(400).json({ error: 'اختر الأدوات المتاحة من القائمة.' }); return;
  }
  const candidates = selectWorkoutCatalog(EXERCISE_LIBRARY, input);
  if (candidates.length < 2) { res.status(400).json({ error: 'الأدوات المختارة لا تكفي لبناء هذا الجدول.' }); return; }
  const controller = new AbortController();
  const onClose = () => controller.abort();
  res.once('close', onClose);
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-5.6-terra', max_completion_tokens: 6500, response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: WORKOUT_PLANNER_INSTRUCTIONS + languageInstruction(req) },
        { role: 'user', content: JSON.stringify({
          preferences: input,
          CATALOG: candidates.map(ex => ({
            id: ex.id, name: ex.name, equipment: ex.equipment, muscle: ex.muscle,
            target: ex.target, defaults: ex.defaults,
            durationSeconds: ex.durationSeconds,
          })),
        }) },
      ],
    }, { signal: controller.signal, timeout: 60000, maxRetries: 0 });
    await recordAiUsage(req, { feature: "workout_plan", model: "gpt-5.6-terra", usage: completion.usage });
    if (controller.signal.aborted || res.destroyed) return;
    const content = completion.choices[0]?.message?.content;
    const plan = validateWorkoutProposal(JSON.parse(content ?? 'null'), input, candidates);
    res.setHeader('Cache-Control', 'no-store');
    res.json(plan);
  } catch (error) {
    if (controller.signal.aborted || res.destroyed) return;
    req.log.warn({ errorType: error instanceof Error ? error.name : 'unknown' }, 'Workout proposal unavailable');
    res.status(502).json({ error: 'تعذر إعداد جدول صالح الآن. لم تتغير جداولك؛ حاول مجددًا.' });
  } finally { res.off('close', onClose); }
});
export default router;
