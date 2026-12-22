/** Live provider smoke check with generic preferences, no account or user data. */
import { openai } from '@workspace/integrations-openai-ai-server';
import catalog from '../src/lib/workout-planner-catalog.json' with { type: 'json' };
import { selectWorkoutCatalog, validateWorkoutProposal, WORKOUT_PLANNER_INSTRUCTIONS } from '../src/lib/workout-planner';
import type { WorkoutPlannerInput, WorkoutPlannerReply } from '@workspace/api-zod';
let previousPlan: WorkoutPlannerReply | undefined;
for (const daysPerWeek of [3, 6]) {
  const input: WorkoutPlannerInput = {
    message: previousPlan ? 'عدل البرنامج إلى ستة أيام دفع وسحب وأرجل، مع راحة مناسبة.' : 'أريد برنامجاً عاماً لبناء العضلات ثلاثة أيام أسبوعياً.',
    daysPerWeek, minutesPerSession: 60, goal: 'muscle', level: 'beginner',
    equipment: ['machine', 'barbell', 'dumbbell', 'bodyweight', 'cable', 'smith', 'cardio'],
    ...(previousPlan ? { previousPlan } : {}),
  };
  const candidates = selectWorkoutCatalog(catalog.exercises, input);
  const completion = await openai.chat.completions.create({
    model: 'gpt-5.6-terra', max_completion_tokens: 6500, response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: WORKOUT_PLANNER_INSTRUCTIONS },
      { role: 'user', content: JSON.stringify({ preferences: input, CATALOG: candidates }) },
    ],
  }, { timeout: 60000, maxRetries: 0 });
  previousPlan = validateWorkoutProposal(JSON.parse(completion.choices[0]?.message?.content ?? 'null'), input, candidates);
  console.log(`Live AI check passed: ${previousPlan.days.length} days, ${previousPlan.days.reduce((s, d) => s + d.exercises.length, 0)} validated exercises`);
}
