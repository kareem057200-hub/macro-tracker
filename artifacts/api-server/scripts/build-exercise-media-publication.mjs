/**
 * Prepare the complete catalogue manifest from validated generated media.
 * This never uploads or overwrites the live manifest.
 */
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const guides = JSON.parse(await readFile('generated-artifacts/exercise-media/all-guides.json', 'utf8'));
const assetsPath = 'generated-artifacts/exercise-motion/preview-assets.json';
const assets = JSON.parse(await readFile(assetsPath, 'utf8'));
const englishPath = 'generated-artifacts/exercise-motion-en/preview-assets.json';
const englishAssets = await readFile(englishPath, 'utf8').then(JSON.parse).catch(() => []);
const motionMap = JSON.parse(await readFile('artifacts/api-server/scripts/exercise-motion-map.json', 'utf8'));
const audioDirectory = 'generated-artifacts/exercise-english/audio';

if (guides.length !== 1000 || assets.length !== guides.length) throw new Error('Expected all 1000 exercises');
if (new Set(assets.map(asset => asset.id)).size !== guides.length) throw new Error('Duplicate exercise media IDs');
const motionCount = assets.filter(asset => asset.kind === 'motion').length;
if (motionCount !== motionMap.supported) {
  throw new Error(`Motion coverage ${motionCount} does not match vetted diagram coverage ${motionMap.supported}`);
}
if (englishAssets.length && englishAssets.length !== guides.length) throw new Error('English media manifest must preserve all catalogue IDs');
const englishById = new Map(englishAssets.map(asset => [asset.id, asset]));

const guideIds = new Set(guides.map(guide => guide.id));
const audioFiles = (await readdir(audioDirectory)).filter(name => name.endsWith('.mp3'));
const englishAudioById = new Map();
for (const name of audioFiles) {
  const id = path.basename(name, '.mp3');
  if (!guideIds.has(id)) throw new Error(`English narration does not match the exercise catalogue: ${id}`);
  englishAudioById.set(id, `${audioDirectory}/${name}`);
}

for (const asset of assets) {
  for (const field of ['audio', 'video', 'webVideo', 'poster']) {
    if (!asset[field] || (await stat(asset[field])).size < 1024) {
      throw new Error(`Missing ${field} for ${asset.id}`);
    }
  }
  const englishAudio = englishAudioById.get(asset.id);
  if (englishAudio) asset.audioEn = englishAudio;
  const localized = englishById.get(asset.id);
  if (localized) {
    for (const field of ['audioEn', 'videoEn', 'webVideoEn', 'posterEn']) {
      if (localized[field]) asset[field] = localized[field];
    }
  }
}

const output = 'generated-artifacts/exercise-motion/publication-assets.json';
await writeFile(output, `${JSON.stringify(assets, null, 2)}\n`);
console.log(`Prepared ${assets.length} catalogue entries; ${motionCount} Arabic motion clips; ${englishAudioById.size} English narrations; ${englishAssets.filter(asset => asset.videoEn).length} English motion clips. No upload performed.`);
