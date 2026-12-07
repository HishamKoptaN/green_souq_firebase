import { Router } from 'express';
import { auth } from '../utils/admin';
import { db } from '../utils/db';
import { asyncRoute, ok, fail } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { only } from '../middleware/roles';

export const adminAuthRouter = Router();

adminAuthRouter.post(
  '/login',
  asyncRoute(async (req, res) => {
    const token = String(req.body?.id_token ?? req.body?.idToken ?? '');
    if (!token) return fail(res, 'توكن مفقود', 401);
    try {
      const decoded = await auth.verifyIdToken(token);
      const profile = await db.collection('users').doc(decoded.uid).get();
      if (profile.data()?.userType !== 'admin') {
        return fail(res, 'غير مخول للوحة التحكم', 403);
      }
      ok(res, { token });
    } catch {
      fail(res, 'توكن غير صالح', 401);
    }
  }),
);

adminAuthRouter.post('/logout', asyncRoute(async (_req, res) => ok(res, 'ok')));
adminAuthRouter.post(
  '/me',
  requireAuth,
  only('admin'),
  asyncRoute(async (req, res) => ok(res, req.profile)),
);
