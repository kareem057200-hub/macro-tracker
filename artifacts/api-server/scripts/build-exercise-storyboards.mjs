/**
 * Per-exercise narrated step storyboards, NOT synthetic human performance.
 * Body maps indicate a focus area only; no unverified joint-motion simulation.
 * Existing reviewed motion clips remain unchanged.
 */
import { Resvg } from '@resvg/resvg-js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn, execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { once } from 'node:events';
import { cpus } from 'node:os';

const dir = 'generated-artifacts/exercise-media';
const execFileAsync = promisify(execFile);
const input = JSON.parse(await readFile(process.argv[2] ?? `${dir}/all-guides.json`, 'utf8'));
const forceIds = process.argv[3] ? new Set(JSON.parse(await readFile(process.argv[3], 'utf8'))) : null;
const ink = '#243D45', teal = '#16847A', coral = '#EA875A', muted = '#617770';
const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const text = (s, x, y, size = 33, color = ink, bold = false) =>
  `<text x="${x}" y="${y}" direction="rtl" text-anchor="end" font-family="DejaVu Sans" font-size="${size}" font-weight="${bold ? 700 : 400}" fill="${color}">${esc(s)}</text>`;
function wrap(s, max = 53) {
  const lines = [''];
  for (const word of String(s).split(/\s+/)) {
    if ((lines.at(-1) + word).length > max && lines.at(-1)) lines.push('');
    lines[lines.length - 1] += `${lines.at(-1) ? ' ' : ''}${word}`;
  }
  return lines;
}
function paragraph(s, x, y, size = 34, max = 53, color = ink) {
  return wrap(s, max).map((line, i) => text(line, x, y + i * (size * 1.65), size, color)).join('');
}
function bodymap(ex) {
  const m = ex.muscle;
  const base = `<circle cx="340" cy="300" r="45" fill="${ink}"/>
    <path d="M294 365 Q340 342 386 365 L405 540 L390 626 L290 626 L275 540Z" fill="#CFDDD7"/>
    <path d="M294 380 L245 470 L230 595 M386 380 L435 470 L450 595 M315 626 L304 760 L290 905 M365 626 L376 760 L390 905" stroke="#CFDDD7" stroke-width="46" fill="none" stroke-linecap="round"/>`;
  const zones = {
    chest: '<path d="M299 385 Q340 370 381 385 L385 447 L295 447Z"/>',
    back: '<path d="M300 386 L380 386 L383 530 L297 530Z"/>',
    shoulders: '<ellipse cx="290" cy="391" rx="24" ry="28"/><ellipse cx="390" cy="391" rx="24" ry="28"/>',
    biceps: '<path d="M280 419 L258 462 M400 419 L422 462" stroke-width="27" stroke-linecap="round"/>',
    triceps: '<path d="M280 419 L258 462 M400 419 L422 462" stroke-width="27" stroke-linecap="round"/>',
    forearms: '<path d="M241 492 L232 554 M439 492 L448 554" stroke-width="25" stroke-linecap="round"/>',
    core: '<rect x="309" y="462" width="62" height="116" rx="21"/>',
    legs: '<path d="M315 660 L305 738 M365 660 L375 738" stroke-width="36" stroke-linecap="round"/>',
    glutes: '<ellipse cx="315" cy="607" rx="29" ry="34"/><ellipse cx="365" cy="607" rx="29" ry="34"/>',
    calves: '<path d="M300 790 L293 865 M380 790 L387 865" stroke-width="32" stroke-linecap="round"/>',
  };
  const back = ['back', 'triceps', 'glutes', 'calves'].includes(m) ||
    (m === 'legs' && /أوتار|اوتار|خلف/.test(ex.target)) ||
    (m === 'shoulders' && /خلف/.test(ex.target));
  const label = !zones[m] ? 'مخطط عام • اقرأ الاستهداف المكتوب' :
    back ? 'منظر خلفي • استهداف تقريبي' : 'منظر أمامي • استهداف تقريبي';
  return base + `<g fill="${coral}" stroke="${coral}">${zones[m] ?? ''}</g>` +
    text(label, 540, 982, 22, muted);
}
function svg(ex, frame, screens) {
  const [label, content] = screens[frame];
  return `<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg">
    <rect width="1920" height="1080" fill="#F6F1E8"/>
    <rect x="60" y="55" width="1800" height="135" rx="24" fill="${ink}"/>
    ${text(ex.name, 1800, 110, ex.name.length > 45 ? 34 : 42, '#FFFFFF', true)}
    ${text('شرح خطوات رسومي • ليس محاكاة للأداء', 1800, 157, 24, '#D9E9E3')}
    ${bodymap(ex)}
    <rect x="620" y="230" width="1240" height="710" rx="30" fill="#FFFFFF"/>
    <rect x="1695" y="270" width="100" height="65" rx="20" fill="${teal}"/>
    ${text(String(frame + 1), 1760, 315, 34, '#FFFFFF', true)}
    ${text(label, 1655, 315, 36, teal, true)}
    ${paragraph(content, 1790, 405, 35, 54)}
    ${paragraph(ex.target, 1790, 820, 25, 67, muted)}
    ${text(ex.level === 'advanced' ? 'تقنية متقدمة: تعلّمها مع مدرب مؤهل' : 'ابدأ بخفة • توقف عند الألم أو الدوار', 1790, 899, 25, coral)}
    <rect x="70" y="1018" width="1780" height="9" rx="4" fill="#D1DCD6"/>
    <rect x="70" y="1018" width="${1780 * (frame + 1) / screens.length}" height="9" rx="4" fill="${teal}"/>
    ${text('ماكروز • تعليم عام، لا يغني عن تصحيح مدرب النادي', 1820, 1063, 22, muted)}
  </svg>`;
}
async function encode(ex) {
  if (forceIds && !forceIds.has(ex.id)) return;
  const out = `${dir}/final/${ex.id}`;
  const audio = `${dir}/audio/${ex.id}.mp3`;
  if (!forceIds && existsSync(`${out}.mp4`) && existsSync(`${out}.webm`) && existsSync(`${out}.jpg`)) return;
  if (!existsSync(audio)) return;
  const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', audio], { encoding: 'utf8' }).trim());
  if (!Number.isFinite(duration) || duration < 2 || duration > 180) throw new Error(`Invalid audio: ${ex.id}`);
  const screens = [['التجهيز', ex.setup], ...ex.steps.map((s, i) => [`الخطوة ${i + 1}`, s]), ['الضبط المناسب', ex.seat], ['انتبه لهذه الأخطاء', ex.mistakes.join(' • ')]];
  const frames = screens.map((_, i) => new Resvg(svg(ex, i, screens), { font: { loadSystemFonts: true } }).render().asPng());
  await writeFile(`${out}.poster.png`, frames[0]);
  const ff = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-vcodec', 'png',
    '-framerate', String(screens.length / duration), '-i', 'pipe:0', '-i', audio,
    '-map', '0:v:0', '-map', '1:a:0', '-r', '1', '-t', String(duration), '-c:v', 'libx264',
    '-preset', 'ultrafast', '-threads', '1', '-crf', '24', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', `${out}.mp4`,
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let error = ''; ff.stderr.on('data', d => { error += d; });
  const done = once(ff, 'close');
  for (const frame of frames) if (!ff.stdin.write(frame)) await once(ff.stdin, 'drain');
  ff.stdin.end();
  const [code] = await done;
  if (code !== 0) throw new Error(`Encoding failed ${ex.id}: ${error.slice(-300)}`);
  await execFileAsync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', `${out}.mp4`,
    '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-threads', '1', '-b:v', '0', '-crf', '36',
    '-c:a', 'libopus', '-b:a', '64k', `${out}.webm`], { timeout: 120000 });
  await execFileAsync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', `${out}.poster.png`, '-frames:v', '1', `${out}.jpg`], { timeout: 30000 });
  console.log(`Rendered narrated step guide ${ex.id}`);
}
await mkdir(`${dir}/final`, { recursive: true });
const concurrency = Math.min(3, cpus().length);
for (let i = 0; i < input.length; i += concurrency) {
  await Promise.all(input.slice(i, i + concurrency).map(encode));
}
const previous = JSON.parse(await readFile(`${dir}/approved-assets.json`, 'utf8'));
const previousKinds = new Map(previous.filter(e => e.video).map(e => [e.id, e.kind ?? 'motion']));
const assets = input.filter(ex => existsSync(`${dir}/final/${ex.id}.mp4`) && existsSync(`${dir}/final/${ex.id}.webm`)).map(ex => ({
  id: ex.id, kind: previousKinds.get(ex.id) ?? 'steps',
  audio: `${dir}/audio/${ex.id}.mp3`, video: `${dir}/final/${ex.id}.mp4`,
  webVideo: `${dir}/final/${ex.id}.webm`, poster: `${dir}/final/${ex.id}.jpg`,
}));
await writeFile(`${dir}/rendered-assets.json`, JSON.stringify(assets, null, 2));
console.log(`RENDERED ${assets.length}/${input.length} guides; publish only after all required media is ready`);
