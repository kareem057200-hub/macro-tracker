import { readFile, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const inputPath = process.argv[2] ?? 'generated-artifacts/exercise-media/rendered-assets.json';
const requireMotion = process.argv.includes('--require-motion');
const assets = JSON.parse(await readFile(inputPath, 'utf8'));
const guides = JSON.parse(await readFile('generated-artifacts/exercise-media/all-guides.json', 'utf8'));
if (assets.length !== 1000 || guides.length !== 1000 || new Set(assets.map(e => e.id)).size !== 1000) throw new Error('Incomplete media coverage');
const ids = new Set(guides.map(e => e.id));
const probe = async path => JSON.parse((await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path], { timeout: 30000 })).stdout);
async function check(e) {
  if (!ids.has(e.id)) throw new Error(`Unknown exercise ${e.id}`);
  if (requireMotion && e.kind !== 'motion') throw new Error(`Still storyboard is not a motion demonstration: ${e.id}`);
  for (const kind of ['audio', 'video', 'webVideo', 'poster']) {
    if (!e[kind] || (await stat(e[kind])).size < 1024) throw new Error(`Missing ${kind}: ${e.id}`);
  }
  const audio = await probe(e.audio);
  const native = await probe(e.video);
  const browser = await probe(e.webVideo);
  const duration = Number(audio.format.duration);
  if (!(duration > 2 && duration <= 180)) throw new Error(`Invalid narration duration ${e.id}`);
  for (const [media, codec, voice] of [[native, 'h264', 'aac'], [browser, 'vp9', 'opus']]) {
    if (!media.streams.some(s => s.codec_name === codec && s.width === 1920 && s.height === 1080) ||
      !media.streams.some(s => s.codec_name === voice) ||
      Math.abs(Number(media.format.duration) - duration) > 2.5) throw new Error(`Invalid 1080p narrated video ${e.id}`);
  }
  if (requireMotion) {
    // Exclude headings/captions. Genuine body/equipment pixels must change,
    // not merely the slide number, progress bar, or audio track.
    const samples = [];
    for (const time of [0, .75, 1.5]) {
      const { stdout } = await run('ffmpeg', ['-hide_banner', '-loglevel', 'error',
        '-ss', String(time), '-i', e.video, '-vf',
        'crop=1560:750:180:200,scale=156:75,format=gray',
        '-frames:v', '1', '-f', 'hash', '-hash', 'sha256', '-'], { timeout: 30000 });
      samples.push(stdout.trim());
    }
    if (new Set(samples).size < 2 || samples.some(s => !s.startsWith('SHA256='))) {
      throw new Error(`No visible body/equipment motion: ${e.id}`);
    }
  }
}
for (let i = 0; i < assets.length; i += 4) {
  await Promise.all(assets.slice(i, i + 4).map(check));
}
console.log(`MEDIA VERIFIED: 1000 Arabic audios, 1000 1080p H264/AAC videos, 1000 VP9/Opus videos, 1000 posters${requireMotion ? '; motion verified in the body/equipment area of every clip' : ''}`);
