/** Open-codec browser variants; native Android keeps the H.264/AAC MP4. */
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const path = 'generated-artifacts/exercise-media/approved-assets.json';
const assets = JSON.parse(await readFile(path, 'utf8'));
for (const item of assets.filter(item => item.video)) {
  item.webVideo = item.video.replace(/\.mp4$/, '.webm');
  if (existsSync(item.webVideo) && !process.env.REGENERATE_GUIDES) continue;
  const raw = `generated-artifacts/exercise-media/illustrated/${item.id}`;
  execFileSync('ffmpeg', ['-y', '-i', `${raw}.mp4`, '-an', '-c:v', 'libvpx-vp9',
    '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-threads', '2',
    '-crf', '38', '-b:v', '0', `${raw}.webm`], { stdio: 'ignore', timeout: 120000 });
  const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries',
    'format=duration', '-of', 'default=nw=1:nk=1', item.audio], { encoding: 'utf8' }).trim());
  if (!Number.isFinite(duration) || duration <= 0 || duration > 180) throw new Error('Invalid duration');
  item.webVideo = item.video.replace(/\.mp4$/, '.webm');
  execFileSync('ffmpeg', ['-y', '-stream_loop', '-1', '-i', `${raw}.webm`,
    '-i', item.audio, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
    '-c:a', 'libopus', '-b:a', '64k', '-t', String(duration), '-fs', '50000000',
    item.webVideo], { stdio: 'ignore', timeout: 120000 });
  console.log(`Browser video ready: ${item.id}`);
}
await writeFile(path, `${JSON.stringify(assets, null, 2)}\n`);
