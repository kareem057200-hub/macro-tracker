/**
 * Upload curated assets only, never user files.
 * Usage: node scripts/upload-exercise-media.mjs <approved-assets.json>
 * Input: [{id, audio: workspace-relative-path, video?: path, poster?: path}]
 * Run from workspace root. The resulting manifests contain content-hashed public
 * app URLs, not bucket names, private object paths, or signed URLs.
 */
import { Storage } from '@google-cloud/storage';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

const endpoint = 'http://127.0.0.1:1106';
const storage = new Storage({
  credentials: {
    audience: 'replit', subject_token_type: 'access_token',
    token_url: `${endpoint}/token`, type: 'external_account',
    credential_source: { url: `${endpoint}/credential`, format: { type: 'json', subject_token_field_name: 'access_token' } },
    universe_domain: 'googleapis.com',
  },
  projectId: '',
});
const root = process.env.PUBLIC_OBJECT_SEARCH_PATHS?.split(',')[0]?.trim();
if (!root || !root.startsWith('/')) throw new Error('Public media storage is not configured');
const [, bucket, ...prefix] = root.split('/');
const input = JSON.parse(await readFile(process.argv[2], 'utf8'));
if (new Set(input.map(item => item.id)).size !== input.length) throw new Error('Duplicate exercise ID');
const previous = JSON.parse(await readFile('artifacts/api-server/src/lib/exercise-media-manifest.json', 'utf8'));
const server = {};
const client = {};
async function uploadItem(item) {
  if (!/^[a-z0-9-]+$/.test(item.id)) throw new Error('Invalid exercise ID');
  // Installed older releases still request their content-hashed URLs.
  // Retain the curated allowlist; never delete valid old media on a new release.
  server[item.id] = [...(previous[item.id] ?? [])];
  client[item.id] = { ...(item.kind ? { kind: item.kind } : {}) };
  for (const kind of ['audio', 'video', 'webVideo', 'poster', 'audioEn', 'videoEn', 'webVideoEn', 'posterEn']) {
    if (!item[kind]) continue;
    const bytes = await readFile(item[kind]);
    const ext = {
      audio: '.mp3', video: '.mp4', webVideo: '.webm', poster: '.jpg',
      audioEn: '.mp3', videoEn: '.mp4', webVideoEn: '.webm', posterEn: '.jpg',
    }[kind];
    if (path.extname(item[kind]) !== ext) throw new Error('Unexpected asset extension');
    const asset = `${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}${ext}`;
    const object = [...prefix, 'exercise-library', item.id, asset].join('/');
    // Content hashes make existing approved objects safe to reuse.
    if (!previous[item.id]?.includes(asset)) await storage.bucket(bucket).file(object).save(bytes, {
      resumable: false,
      metadata: {
        contentType: {
          audio: 'audio/mpeg', video: 'video/mp4', webVideo: 'video/webm', poster: 'image/jpeg',
          audioEn: 'audio/mpeg', videoEn: 'video/mp4', webVideoEn: 'video/webm', posterEn: 'image/jpeg',
        }[kind],
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });
    if (!server[item.id].includes(asset)) server[item.id].push(asset);
    const isEnglish = kind.endsWith('En');
    const localizedKey = isEnglish ? kind.slice(0, -2) : kind;
    if (isEnglish) client[item.id].en ??= {};
    if (isEnglish) client[item.id].en[localizedKey] = `/api/exercise-media/${item.id}/${asset}`;
    else client[item.id][localizedKey] = `/api/exercise-media/${item.id}/${asset}`;
  }
  console.log(`Uploaded ${item.id}: ${Object.keys(client[item.id]).join(', ')}`);
}
// Bound concurrency; publish manifests only after every upload succeeds.
for (let i = 0; i < input.length; i += 4) {
  await Promise.all(input.slice(i, i + 4).map(uploadItem));
}
await writeFile('artifacts/api-server/src/lib/exercise-media-manifest.json', `${JSON.stringify(server, null, 2)}\n`);
await writeFile('artifacts/macro-tracker/lib/exercise-media.ts',
  `// Generated from successfully uploaded educational media. Do not add unavailable files.\n` +
  `export type ExerciseMedia = { audio?: string; video?: string; webVideo?: string; poster?: string; en?: { audio?: string; video?: string; webVideo?: string; poster?: string; kind?: 'steps' | 'motion' }; kind?: 'steps' | 'motion' };\n` +
  `export const EXERCISE_MEDIA: Record<string, ExerciseMedia> = ${JSON.stringify(client, null, 2)};\n` +
  `export function exerciseMediaUrl(path?: string) {\n  if (!path) return undefined;\n  const domain = process.env.EXPO_PUBLIC_DOMAIN;\n  return domain ? \`https://\${domain}\${path}\` : path;\n}\n`);
console.log(`Published manifest for ${input.length} exercises`);
