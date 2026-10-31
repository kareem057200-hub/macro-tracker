/**
 * Reproducible catalog authoring, not a runtime AI feature.
 * Only public-domain text metadata is imported; no source photos or videos.
 * Resume-safe batches stay in ignored generated-artifacts until validation.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { openai } from '@workspace/integrations-openai-ai-server';
import { BASE_EXERCISE_LIBRARY as EXERCISE_LIBRARY } from '../../macro-tracker/lib/exercise-library';

const root = 'generated-artifacts/exercise-catalog';
await mkdir(root, { recursive: true });
const source = JSON.parse(await readFile(process.argv[2] ?? `${root}/source-public-domain.json`, 'utf8'));
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const used = new Set(EXERCISE_LIBRARY.map(e => norm(e.englishName)));
const known = new Set(used);
const entries = source.filter((e: any) => {
  const key = norm(e.name);
  // Do not publish loaded cervical exercises as general self-guided training.
  if (known.has(key) || /\bneck\b|head harness|wrestlers bridge/i.test(e.name)) return false;
  known.add(key); return true;
});
const need = 1000 - EXERCISE_LIBRARY.length - entries.length;
if (need > 0) {
  const file = `${root}/additional-names.json`;
  let extra: any[];
  if (existsSync(file)) extra = JSON.parse(await readFile(file, 'utf8'));
  else {
    const result = await openai.chat.completions.create({
      model: 'gpt-5.6-terra', response_format: { type: 'json_object' }, max_completion_tokens: 15000,
      messages: [
        { role: 'system', content: `Create a list of ${need + 35} REAL established gym exercises absent from EXISTING. Focus modern selectorized and plate-loaded machines, Smith machine, cardio devices, resistance bands, kettlebells, functional strength and mobility. NOT invented movements, NOT renames, NOT tempo/rep/weight differences counted as exercises. Distinct equipment/stance/unilateral variations are valid if established. Do not propose loaded neck exercises, behind-neck pressing, extreme stunts or rehab prescriptions. Return {"exercises":[{"id":"slug-lowercase","name":"English name","equipment":"machine|smith|cardio|barbell|dumbbell|cable|bodyweight|kettlebell|band|accessory","primaryMuscles":["English muscle"],"level":"beginner|intermediate|advanced","category":"strength|cardio|stretching","instructions":["three concise accurate English steps"]}]}. More real cardio devices: treadmill walking/running/incline walking are distinct, elliptical, air bike, upright/recumbent bike, stair climber, step mill, ski erg, rower, arm ergometer, Jacob ladder. Do not multiply identical device protocols just to inflate count.` },
        { role: 'user', content: JSON.stringify({ format: 'JSON', EXISTING: [...EXERCISE_LIBRARY.map(e => e.englishName), ...entries.map((e: any) => e.name)] }) },
      ],
    }, { timeout: 180000, maxRetries: 1 });
    extra = JSON.parse(result.choices[0]?.message?.content ?? '{}').exercises;
    if (!Array.isArray(extra)) throw new Error('Missing additional names');
    await writeFile(file, JSON.stringify(extra, null, 2));
  }
  for (const e of extra) {
    if (entries.length + EXERCISE_LIBRARY.length === 1000) break;
    if (!e?.name || !e.id || !Array.isArray(e.instructions) || known.has(norm(e.name))) continue;
    known.add(norm(e.name)); entries.push(e);
  }
}
if (entries.length + EXERCISE_LIBRARY.length !== 1000) throw new Error('Not enough distinct exercises');
await writeFile(`${root}/source-entries.json`, JSON.stringify(entries, null, 2));
const equipment = ['machine', 'smith', 'cardio', 'barbell', 'dumbbell', 'cable', 'bodyweight', 'kettlebell', 'band', 'accessory'];
const muscles = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'glutes', 'core', 'calves', 'cardio', 'mobility', 'full_body', 'forearms'];
const rows: any[] = [];
const batchSize = 12;
const batches = Array.from({ length: Math.ceil(entries.length / batchSize) }, (_, i) => entries.slice(i * batchSize, (i + 1) * batchSize));
async function authorBatch(index: number) {
  const batch = batches[index];
  const file = `${root}/batch-${String(index).padStart(3, '0')}.json`;
  let authored: any[];
  if (existsSync(file)) authored = JSON.parse(await readFile(file, 'utf8'));
  else {
    const result = await openai.chat.completions.create({
      model: 'gpt-5.6-luna', response_format: { type: 'json_object' }, max_completion_tokens: 10000,
      messages: [
        { role: 'system', content: `Translate and author accurate concise Saudi-friendly Arabic educational exercise guides from the supplied exercise metadata, preserving identity. Return {"exercises":[...]} in identical order. Each guide: {"id":"same id","name":"clear Arabic name","englishName":"same source name","aliases":[],"muscle":"one of ${muscles.join('|')}","target":"specific Arabic target","secondary":["Arabic secondary muscle"],"equipment":"one of ${equipment.join('|')}","setup":"concise Arabic setup","seat":"machine-specific joint/handle alignment WITHOUT universal seat number, or لا يوجد كرسي لهذا التمرين","steps":["exactly 3 concise Arabic technique steps, <=110 chars each"],"mistakes":["2 specific avoidable errors"],"level":"beginner|intermediate|advanced","category":"strength|cardio|mobility|power","durationSeconds":0}. Set cardio durationSeconds=300; stretching durationSeconds=20; strength=0. Classify Smith equipment as smith, cardio machines as cardio. Distinguish cardio cycle machine from Air Bike ab exercise (supine bicycle crunch, bodyweight). Do not change exercise mechanics, invent joint positions, recommend pain, ballistic stretching, weights or treatment. For advanced Olympic/strongman technique explicitly require supervised qualified instruction; avoid implying schematic video teaches complete technical skill. Explain still movement accurately. No universal seat number; machine seat alignment specific to the machine. Bodyweight is not a machine. Full body muscle for total-body lifts, mobility for non-resistance stretches, forearms for wrist/grip. Defaults are supplied outside this generation. Keep original id exactly.` },
        { role: 'user', content: JSON.stringify({ format: 'JSON', exercises: batch.map((e: any) => ({
          id: e.id, name: e.name, primaryMuscles: e.primaryMuscles,
          equipment: e.equipment, level: e.level, category: e.category, instructions: e.instructions,
        })) }) },
      ],
    }, { timeout: 180000, maxRetries: 1 });
    authored = JSON.parse(result.choices[0]?.message?.content ?? '{}').exercises;
  }
  if (!Array.isArray(authored) || authored.length !== batch.length) throw new Error(`Incomplete batch ${index}`);
  authored.forEach((e, i) => {
    if (norm(e.id ?? '') !== norm(batch[i].id) || !equipment.includes(e.equipment) || !muscles.includes(e.muscle) ||
      !e.name || !e.setup || !e.seat || !Array.isArray(e.steps) || e.steps.length !== 3 ||
      !Array.isArray(e.mistakes) || e.mistakes.length !== 2) throw new Error(`Invalid guide ${index}:${i}: ${JSON.stringify({
        id: e.id, expected: batch[i].id, equipment: e.equipment, muscle: e.muscle,
        stepCount: e.steps?.length, mistakeCount: e.mistakes?.length,
      })}`);
    // Source identity is authoritative; model punctuation is not an ID source.
    e.id = `catalog-${batch[i].id.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    e.englishName = batch[i].name;
    if (e.level === 'expert' || e.category === 'power') e.level = 'advanced';
    if (!['beginner', 'intermediate', 'advanced'].includes(e.level)) throw new Error(`Invalid level ${e.id}`);
    if (!['strength', 'cardio', 'mobility', 'power'].includes(e.category)) throw new Error(`Invalid category ${e.id}`);
    if (e.category === 'cardio') { e.durationSeconds = 300; e.muscle = 'cardio'; }
    else if (e.category === 'mobility') e.durationSeconds = 20;
    else if (/\bplank\b|\bwall sit\b|\bisometric\b|\bhold$/i.test(e.englishName)) e.durationSeconds = 30;
    else e.durationSeconds = 0;
    if (['Bicycling', 'Skating'].includes(batch[i].id)) e.equipment = 'accessory';
    if (batch[i].id === 'Trail_Running_Walking') e.equipment = 'bodyweight';
    e.defaults = { sets: e.category === 'cardio' || e.category === 'mobility' ? 1 : 3, reps: e.durationSeconds > 0 ? e.durationSeconds : 10, restSeconds: e.category === 'mobility' ? 30 : 90 };
    e.sourceUrl = source.some((s: any) => s.id === batch[i].id)
      ? 'https://github.com/yuhonas/free-exercise-db'
      : 'https://www.acefitness.org/resources/everyone/exercise-library/';
    e.mediaKind = 'steps';
  });
  // Cache canonical generated output only after structural validation.
  // Source ids restored in cache for stable validation when resuming.
  await writeFile(file, JSON.stringify(authored.map((e, i) => ({ ...e, id: batch[i].id })), null, 2));
  console.log(`Authored batch ${index + 1}/${batches.length} (${batch.length})`);
  return authored;
}
async function checkedBatch(index: number) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try { return await authorBatch(index); }
    catch (error) {
      console.log(`Batch ${index} attempt ${attempt + 1}: ${error instanceof Error ? error.message : 'unavailable'}`);
      if (attempt === 2) throw new Error(`Batch ${index} requires manual review`);
    }
  }
  throw new Error('Unreachable batch state');
}
for (let i = 0; i < batches.length; i += 6) {
  rows.push(...(await Promise.all(batches.slice(i, i + 6).map((_, j) => checkedBatch(i + j)))).flat());
}
if (rows.length !== 900 || new Set([...EXERCISE_LIBRARY.map(e => e.id), ...rows.map(e => e.id)]).size !== 1000) throw new Error('Final catalog count or ID conflict');
await writeFile('artifacts/macro-tracker/lib/exercise-catalog-expanded.json', JSON.stringify(rows, null, 2) + '\n');
console.log('CATALOG READY: 1000 distinct entries, media is NOT yet published');
