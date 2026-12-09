import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { text } from '../utils/format';

export const devicesRouter = Router();
devicesRouter.use(requireAuth);

devicesRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const deviceId = text(req.body?.device_id);
    const fcmToken = text(req.body?.fcm_token);
    if (!deviceId || !fcmToken) {
      return fail(res, 'بيانات الجهاز غير مكتملة', 422);
    }
    await db
      .collection('fcmTokens')
      .doc(`${req.uid}_${deviceId}`)
      .set({
        userId: req.uid,
        deviceId,
        token: fcmToken,
        model: text(req.body?.model),
        os: text(req.body?.os),
        updatedAt: now(),
      });
    await db
      .collection('users')
      .doc(req.uid!)
      .collection('devices')
      .doc(deviceId)
      .set({
        model: text(req.body?.model),
        os: text(req.body?.os),
        fcmToken,
        updatedAt: now(),
      });
    ok(res, { message: 'تم تسجيل الجهاز' }, 201);
  }),
);
