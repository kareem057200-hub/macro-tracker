import { Router, type IRouter } from 'express';
import manifest from '../lib/exercise-media-manifest.json';
import { exercisePublicFile } from '../lib/exercise-storage';
import { mediaRange } from '../lib/media-range';

const router: IRouter = Router();
const allowlist: Record<string, string[]> = manifest;
// Curated educational app assets only. No uploads, user data or arbitrary GCS reads.
router.get('/exercise-media/:exerciseId/:asset', async (req, res) => {
  const exerciseId = String(req.params.exerciseId);
  const asset = String(req.params.asset);
  if (!/^[a-z0-9-]+$/.test(exerciseId) || !/^[a-f0-9]{16}\.(mp4|webm|mp3|jpg)$/.test(asset) ||
    !Object.hasOwn(allowlist, exerciseId) || !allowlist[exerciseId]?.includes(asset)) {
    res.status(404).json({ error: 'المقطع غير متاح.' });
    return;
  }
  try {
    const file = exercisePublicFile(`${exerciseId}/${asset}`);
    const [metadata] = await file.getMetadata();
    const size = Number(metadata.size);
    const range = mediaRange(req.headers.range, size);
    if (range === 'invalid') {
      res.setHeader('Content-Range', `bytes */${size}`);
      res.status(416).end();
      return;
    }
    const type = asset.endsWith('.mp4') ? 'video/mp4' : asset.endsWith('.webm') ? 'video/webm'
      : asset.endsWith('.mp3') ? 'audio/mpeg' : 'image/jpeg';
    res.setHeader('Content-Type', type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', `"${asset}"`);
    if (range) {
      res.status(206).setHeader('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
      res.setHeader('Content-Length', range.end - range.start + 1);
    } else res.setHeader('Content-Length', size);
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = file.createReadStream(range ? { start: range.start, end: range.end } : {});
    res.on('close', () => stream.destroy());
    stream.on('error', () => {
      req.log.warn({ exerciseId }, 'Exercise media stream failed');
      if (!res.headersSent) res.status(503).json({ error: 'تعذر تشغيل المقطع، حاول مجددًا.' });
      else res.destroy();
    });
    stream.pipe(res);
  } catch {
    req.log.warn({ exerciseId }, 'Exercise media unavailable');
    res.status(503).json({ error: 'تعذر تحميل المقطع الآن. يمكنك قراءة خطوات الأداء.' });
  }
});
export default router;
