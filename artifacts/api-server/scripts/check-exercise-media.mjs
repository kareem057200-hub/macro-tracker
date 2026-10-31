import { readFile, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const assets = JSON.parse(await readFile('generated-artifacts/exercise-media/rendered-assets.json', 'utf8'));
const guides = JSON.parse(await readFile('generated-artifacts/exercise-media/all-guides.json', 'utf8'));
if (assets.length !== 1000 || guides.length !== 1000 || new Set(assets.map(e => e.id)).size !== 1000) throw new Error('Incomplete media coverage');
const ids = new Set(guides.map(e => e.id));
const probe = async path => JSON.parse((await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path], { timeout: 30000 })).stdout);
async function check(e) {
  if (!ids.has(e.id)) throw new Error(`Unknown exercise ${e.id}`);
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
}
for (let i = 0; i < assets.length; i += 4) {
  await Promise.all(assets.slice(i, i + 4).map(check));
}
console.log('MEDIA VERIFIED: 1000 Arabic audios, 1000 1080p H264/AAC videos, 1000 VP9/Opus videos, 1000 posters');
