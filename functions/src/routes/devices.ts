import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const devicesRouter = Router();
devicesRouter.use(requireAuth);

devicesRouter.post('/', asyncRoute(async (req, res) => {
  const token = String(req.body?.fcm_token ?? req.body?.fcmToken ?? '').trim();
  if (!token) return fail(res, 'FCM token مطلوب', 422);
  const id = `${req.uid}_${token.slice(0, 24)}`;
  await db.collection('fcmTokens').doc(id).set({
    userId: req.uid,
    token,
    deviceType: req.body?.device?.device_type ?? 'unknown',
    updatedAt: now(),
  }, { merge: true });
  ok(res, { ok: true });
}));
