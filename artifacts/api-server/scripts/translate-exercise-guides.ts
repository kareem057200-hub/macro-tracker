/** Bounded, resumable translation of authored public exercise instructions. No user data. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { openai } from '@workspace/integrations-openai-ai-server';

const root = 'generated-artifacts/exercise-english';
await mkdir(root, { recursive: true });
const all = JSON.parse(await readFile('generated-artifacts/exercise-media/all-guides.json', 'utf8')) as {
  id: string; name: string; englishName: string; target: string; secondary: string[];
  setup: string; seat: string; steps: string[]; mistakes: string[];
}[];
const fields = ['name', 'target', 'secondary', 'setup', 'seat', 'steps', 'mistakes'] as const;
type Guide = Record<typeof fields[number], string | string[]>;
const english: Record<string, Guide> = {};
function validate(rows: unknown, batch: typeof all): Record<string, Guide> {
  if (!rows || typeof rows !== 'object' || Array.isArray(rows)) throw new Error('Missing translation object');
  const output: Record<string, Guide> = {};
  for (const ex of batch) {
    const row = (rows as Record<string, Record<string, unknown>>)[ex.id];
    if (!row) throw new Error(`Missing translation ${ex.id}`);
    const safe: Record<string, string | string[]> = {};
    for (const field of fields) {
      const v = field === 'name' ? ex.englishName : row[field];
      if (['secondary', 'steps', 'mistakes'].includes(field)) {
        if (!Array.isArray(v) || v.some(s => typeof s !== 'string' || !s.trim() || s.length > 1500 || /[\u0600-\u06FF]/.test(s))) {
          throw new Error(`Invalid English list ${ex.id}/${field}`);
        }
        if (field !== 'secondary' && v.length !== ex[field as 'steps' | 'mistakes'].length) {
          throw new Error(`Instructions changed length: ${ex.id}/${field}`);
        }
        safe[field] = v;
      } else {
        if (typeof v !== 'string' || !v.trim() || v.length > 2000 || /[\u0600-\u06FF]/.test(v)) {
          throw new Error(`Invalid English text ${ex.id}/${field}`);
        }
        safe[field] = v;
      }
    }
    output[ex.id] = safe as Guide;
  }
  return output;
}
async function translate(batch: typeof all, index: number) {
  const path = `${root}/batch-${String(index).padStart(3, '0')}.json`;
  let rows: Record<string, Guide> | null = null;
  try { rows = validate(JSON.parse(await readFile(path, 'utf8')), batch); } catch { /* Resume validated batches only. */ }
  if (!rows) {
    const response = await openai.chat.completions.create({
      model: 'gpt-5.6-terra', response_format: { type: 'json_object' }, max_completion_tokens: 18000,
      messages: [
        { role: 'system', content: 'Translate these public exercise guides into natural concise English. Return ONE JSON OBJECT keyed by the exact id, each value has name,target,secondary:string[],setup,seat,steps:string[],mistakes:string[]. Preserve EXACT number and order of steps and mistakes and every safety qualification. Name must be the provided englishName. No new exercise techniques, no universal machine seat numbers, no personalization. Translate bodyweight and equipment terminology accurately. All fields in English, no Arabic letters. This is translation, not inventing instructions.' },
        { role: 'user', content: JSON.stringify(batch) },
      ],
    }, { timeout: 180000, maxRetries: 1 });
    rows = validate(JSON.parse(response.choices[0]?.message?.content ?? 'null'), batch);
    await writeFile(path, JSON.stringify(rows, null, 2));
  }
  Object.assign(english, rows);
  console.log(`ENGLISH ${index}: ${batch.length} guides`);
}
const size = 12;
const batches = Array.from({ length: Math.ceil(all.length / size) }, (_, i) => all.slice(i * size, (i + 1) * size));
for (let i = 0; i < batches.length; i += 2) {
  await Promise.all(batches.slice(i, i + 2).map((b, j) => translate(b, i + j)));
}
if (Object.keys(english).length !== 1000) throw new Error('Incomplete English catalog');
await writeFile('artifacts/macro-tracker/lib/exercise-catalog-en.json', JSON.stringify(english, null, 2) + '\n');
await writeFile(`${root}/narration.json`, JSON.stringify(all.map(ex => {
  const e = english[ex.id];
  return { id: ex.id, text: `${e.name}. Target: ${e.target}. ${e.setup} ${e.seat} ${e.steps.join(' ')} Avoid: ${(e.mistakes as string[]).join(' ')} Stop if you feel pain or dizziness. This is general illustrated guidance, not a personal training prescription.` };
}), null, 2));
console.log('READY: 1000 English exercise guides and narration scripts');
