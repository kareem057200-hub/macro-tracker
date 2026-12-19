import assert from 'node:assert/strict';
import { estimateMeal } from '../src/lib/meal-ai';
import { ensureCompatibleFormat, speechToText } from '@workspace/integrations-openai-ai-server/audio';
import { readFile } from 'node:fs/promises';

// Opt-in live-provider smoke check. No account records, recordings or photos.
async function main() {
  if (process.argv[2]) {
    const audio = await ensureCompatibleFormat(await readFile(process.argv[2]));
    const transcription = await speechToText(audio.buffer, audio.format);
    assert(transcription.text.trim().length > 0 && /[\u0600-\u06ff]/.test(transcription.text), 'Expected Arabic transcription');
    console.log('Live Arabic transcription and native audio-format conversion passed. No transcript retained.');
  } else {
    const result = await estimateMeal('بيضتين مسلوقتين مع كوب أرز');
    assert(result, 'Expected a recognized reference meal');
    assert.equal(result.portionGrams, 258, 'Two default 50g eggs + one 158g rice cup');
    assert.equal(result.sourceType, 'estimate');
    assert(Math.abs(result.calories * 2.58 - (155 + 205.4)) < 0.001);
    console.log('Live provider meal classification passed; fixed-source scaling and 258g combined portion verified.');
  }
}
main().catch(error => {
  console.error('Meal smoke check failed:', error instanceof Error ? error.name : 'unknown');
  process.exitCode = 1;
});
