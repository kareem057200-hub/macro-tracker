import { Router } from 'express';
import { GenerateWorkoutPlanBody } from '@workspace/api-zod';
import { openai } from '@workspace/integrations-openai-ai-server';
import { requirePaidAi } from '../lib/subscriptions';
import plannerCatalog from '../lib/workout-planner-catalog.json' with { type: 'json' };
import { validateWorkoutProposal, WORKOUT_PLANNER_INSTRUCTIONS } from '../lib/workout-planner';

const router = Router();
const EXERCISE_LIBRARY = plannerCatalog.exercises;
const EQUIPMENT = plannerCatalog.equipment;
router.post('/openai/workout-plan', requirePaidAi, async (req, res): Promise<void> => {
  const parsed = GenerateWorkoutPlanBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: 'راجع عدد الأيام والوقت وتفضيلات الجدول.' }); return; }
  const input = parsed.data;
  if (!input.equipment.every(id => EQUIPMENT.some(e => e.id === id))) {
    res.status(400).json({ error: 'اختر الأدوات المتاحة من القائمة.' }); return;
  }
  const catalog = EXERCISE_LIBRARY.filter(ex => input.equipment.includes(ex.equipment) &&
    (input.level === 'advanced' || ex.level !== 'advanced'));
  if (catalog.length < 2) { res.status(400).json({ error: 'الأدوات المختارة لا تكفي لبناء هذا الجدول.' }); return; }
  // Keep a balanced, bounded catalog when the library grows. The model can
  // choose freely within this authoritative subset; client IDs are not trusted.
  const buckets = new Map<string, typeof catalog>();
  for (const ex of catalog) {
    const key = `${ex.muscle}:${ex.equipment}`;
    const items = buckets.get(key) ?? [];
    items.push(ex); buckets.set(key, items);
  }
  const candidates: typeof catalog = [];
  for (let i = 0; i < 8 && candidates.length < 240; i++) {
    for (const items of buckets.values()) {
      if (items[i]) candidates.push(items[i]);
      if (candidates.length === 240) break;
    }
  }
  const controller = new AbortController();
  const onClose = () => controller.abort();
  res.once('close', onClose);
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-5.6-terra', max_completion_tokens: 6500, response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: WORKOUT_PLANNER_INSTRUCTIONS },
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
