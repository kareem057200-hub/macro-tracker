import { Router } from 'express';
import { getAuth } from '@clerk/express';
import { subscriptionStatus } from '../lib/subscriptions';
import { localizeJsonResponses } from '../lib/request-language';
const router = Router();
localizeJsonResponses(router);
router.get('/subscription/status', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const userId = getAuth(req).userId;
  if (!userId) { res.status(401).json({ error: 'سجّل الدخول أولًا.' }); return; }
  try { res.json(await subscriptionStatus(userId)); }
  catch { res.status(503).json({ error: 'تعذر التحقق من الاشتراك الآن.' }); }
});
export default router;
