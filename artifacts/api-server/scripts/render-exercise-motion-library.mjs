/**
 * Build real articulated schematic motion, preserving each exercise's narration.
 * Cycle cache shares visuals only when rendered geometry is identical.
 * Never publishes manifests or substitutes an unrelated fallback for missing motion.
 * Run from workspace root; --ids <json> renders a bounded preview, --audit only reports.
 */
import { readFile, writeFile, mkdir, copyFile, rename, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { Resvg } from '@resvg/resvg-js';
import { motionSpec, renderMotionDiagram } from './exercise-motion-diagrams.mjs';

const run = promisify(execFile);
const original = 'generated-artifacts/exercise-media';
const guides = JSON.parse(await readFile(`${original}/all-guides.json`, 'utf8'));
const args = process.argv.slice(2);
const language = args.includes('--english') ? 'en' : 'ar';
const root = language === 'en' ? 'generated-artifacts/exercise-motion-en' : 'generated-artifacts/exercise-motion';
const previousPath = language === 'en' ? `${root}/rendered-assets.json` : `${original}/rendered-assets.json`;
const previous = await readFile(previousPath, 'utf8').then(JSON.parse).catch(() => []);
const oldById = new Map(previous.map(e => [e.id, e]));
const idsIndex = args.indexOf('--ids');
const ids = idsIndex < 0 ? null : new Set(JSON.parse(await readFile(args[idsIndex + 1], 'utf8')));
const jobs = Math.max(1, Math.min(3, Number(process.env.MEDIA_WORKERS) || 2));
const fps = 12;
const hash = input => createHash('sha256').update(input).digest('hex');
const exists = async p => stat(p).then(s => s.size > 1024).catch(() => false);
const probe = async p => JSON.parse((await run('ffprobe',
  ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', p],
  { timeout: 30000, maxBuffer: 2_000_000 })).stdout);
await mkdir(`${root}/cycles`, { recursive: true });
await mkdir(`${root}/final`, { recursive: true });

const unsupported = [], supported = [], preserved = [], families = {};
for (const ex of guides) {
  if (oldById.get(ex.id)?.kind === 'motion') { preserved.push(ex.id); continue; }
  const spec = motionSpec(ex);
  if (!spec) { unsupported.push({ id: ex.id, name: ex.englishName }); continue; }
  const a = renderMotionDiagram(ex, 0), b = renderMotionDiagram(ex, 0.6);
  if (!a || !b || a === b || /\b(?:NaN|Infinity|undefined)\b/.test(a + b)) {
    throw new Error(`Motion is absent or invalid: ${ex.id}`);
  }
  families[spec.family] = (families[spec.family] || 0) + 1;
  supported.push(ex);
}
await writeFile(`${root}/coverage.json`, JSON.stringify({
  total: guides.length, preserved: preserved.length, supported: supported.length,
  unsupported, families,
}, null, 2));
console.log(`COVERAGE preserved=${preserved.length} supported=${supported.length} unsupported=${unsupported.length}`);
if (args.includes('--audit')) process.exit(unsupported.length ? 2 : 0);
if (unsupported.length && !ids) throw new Error('Incomplete motion coverage; refusing to replace the full library');

function frame(ex, p) {
  const textDirection = language === 'en' ? 'ltr' : 'rtl';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
  <rect width="1920" height="1080" fill="#F6F1E8"/>
  <rect x="60" y="45" width="1800" height="145" rx="24" fill="#243D45"/>
  <text x="1780" y="110" direction="${textDirection}" text-anchor="end" font-family="DejaVu Sans" font-size="40" fill="white">${language === 'en' ? 'Exercise technique - simplified motion diagram' : 'طريقة الأداء • رسم حركي مبسط'}</text>
  <text x="1780" y="159" direction="${textDirection}" text-anchor="end" font-family="DejaVu Sans" font-size="24" fill="#D9E9E3">${language === 'en' ? 'Listen to the guide - not trainer footage or an anatomical model' : 'استمع لشرح التمرين • ليس تصويرًا لمدرب أو نموذجًا تشريحيًا'}</text>
  <g transform="translate(160,0)">${renderMotionDiagram(ex, p)}</g>
  <text x="1800" y="1015" direction="${textDirection}" text-anchor="end" font-family="DejaVu Sans" font-size="27" fill="#243D45">${language === 'en' ? 'Follow the written instructions - ask a trainer to adjust your machine' : 'اتبع تعليمات التمرين المكتوبة • اضبط الجهاز مع مدرب النادي'}</text>
  <text x="1800" y="1060" direction="${textDirection}" text-anchor="end" font-family="DejaVu Sans" font-size="23" fill="#617770">${language === 'en' ? 'Macros - general education - stop with pain or dizziness' : 'ماكروز • تعليم عام • توقف عند الألم أو الدوار'}</text>
  </svg>`;
}
const cycleJobs = new Map();
async function buildCycle(ex, key) {
  const base = `${root}/cycles/${key}`;
  if (await exists(`${base}.mp4`) && await exists(`${base}.webm`) && await exists(`${base}.jpg`)) return base;
  const ff = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-vcodec', 'png',
    '-framerate', String(fps), '-i', 'pipe:0', '-an', '-c:v', 'libx264',
    '-preset', 'ultrafast', '-threads', '1', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', `${base}.working.mp4`,
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let errors = '';
  ff.stderr.on('data', d => { errors = (errors + d).slice(-2000); });
  const done = once(ff, 'close');
  const playback = motionSpec(ex)?.playback ?? 'rep';
  const frameCount = ['enter-hold', 'sequence'].includes(playback) ? 72 : 36;
  const ease = p => (1 - Math.cos(Math.PI * p)) / 2;
  for (let i = 0; i < frameCount; i++) {
    const t = i / frameCount;
    // Never reverse a throw, jump or clean; never pedal a cardio device backwards.
    const p = playback === 'loop' ? t
      : playback === 'sequence' ? i / (frameCount - 1)
      : playback === 'enter-hold' ? (t < .2 ? ease(t / .2) : t <= .8 ? 1 : ease((1 - t) / .2))
      : (1 - Math.cos(2 * Math.PI * t)) / 2;
    const png = new Resvg(frame(ex, p), { font: { loadSystemFonts: true } }).render().asPng();
    if (!ff.stdin.write(png)) await once(ff.stdin, 'drain');
  }
  ff.stdin.end();
  const [code] = await done;
  if (code !== 0) throw new Error(`Cycle encoding failed: ${ex.id}: ${errors}`);
  await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', `${base}.working.mp4`,
    '-an', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8',
    '-threads', '1', '-b:v', '0', '-crf', '35', `${base}.working.webm`], { timeout: 120000 });
  await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', `${base}.working.mp4`,
    '-frames:v', '1', `${base}.jpg`], { timeout: 30000 });
  await rename(`${base}.working.mp4`, `${base}.mp4`);
  await rename(`${base}.working.webm`, `${base}.webm`);
  return base;
}
function cycle(ex) {
  const key = hash(`${motionSpec(ex)?.playback ?? 'rep'}\n` + [0, .37, .81].map(p => frame(ex, p)).join('\n')).slice(0, 24);
  if (!cycleJobs.has(key)) cycleJobs.set(key, buildCycle(ex, key));
  return cycleJobs.get(key);
}
async function render(ex) {
  const source = oldById.get(ex.id);
  const audioPath = language === 'en' ? `generated-artifacts/exercise-english/audio/${ex.id}.mp3` : source?.audio;
  if (!audioPath || !(await exists(audioPath))) throw new Error(`Missing ${language} narration: ${ex.id}`);
  const base = await cycle(ex);
  const key = base.split('/').at(-1);
  const output = `${root}/final/${ex.id}`;
  const receiptPath = `${output}.json`;
  const receipt = await readFile(receiptPath, 'utf8').then(JSON.parse).catch(() => null);
  const audioDigest = hash(await readFile(audioPath));
  if (receipt?.key === key && receipt?.audioDigest === audioDigest &&
      await exists(`${output}.mp4`) && await exists(`${output}.webm`) && await exists(`${output}.jpg`)) return receipt.asset;
  const duration = Number((await probe(audioPath)).format.duration);
  if (!(duration > 2 && duration <= 180)) throw new Error(`Invalid voice duration: ${ex.id}`);
  for (const [ext, codec] of [['mp4', 'aac'], ['webm', 'libopus']]) {
    await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
      '-stream_loop', '-1', '-i', `${base}.${ext}`, '-i', audioPath,
      '-map', '0:v:0', '-map', '1:a:0', '-t', String(duration),
      '-c:v', 'copy', '-c:a', codec, '-b:a', '96k',
      ...(ext === 'mp4' ? ['-movflags', '+faststart'] : []),
      `${output}.${ext}`], { timeout: 120000 });
  }
  await copyFile(`${base}.jpg`, `${output}.jpg`);
  const asset = language === 'en'
    ? { id: ex.id, audioEn: audioPath, videoEn: `${output}.mp4`, webVideoEn: `${output}.webm`, posterEn: `${output}.jpg` }
    : { id: ex.id, kind: 'motion', audio: audioPath, video: `${output}.mp4`,
      webVideo: `${output}.webm`, poster: `${output}.jpg` };
  await writeFile(receiptPath, JSON.stringify({ key, audioDigest, asset }));
  console.log(`MOTION ${ex.id}`);
  return asset;
}
const selected = supported.filter(ex => !ids || ids.has(ex.id));
const built = new Map();
for (let i = 0; i < selected.length; i += jobs) {
  const group = selected.slice(i, i + jobs);
  const results = await Promise.all(group.map(render));
  results.forEach(asset => built.set(asset.id, asset));
  console.log(`PROGRESS ${Math.min(i + jobs, selected.length)}/${selected.length}`);
}
const assets = guides.map(ex => built.get(ex.id) ?? (language === 'en' ? { id: ex.id } : oldById.get(ex.id)));
if (assets.some(a => !a)) throw new Error('Missing original media');
if (language === 'ar' && !ids && assets.some(a => a.kind !== 'motion')) throw new Error('Not all exercises have actual motion');
await writeFile(`${root}/${ids ? 'preview-assets' : 'rendered-assets'}.json`, JSON.stringify(assets, null, 2));
console.log(`READY ${built.size} ${language} moving narrated clips; no manifests published`);
