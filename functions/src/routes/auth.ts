import { Router } from 'express';
import { auth } from '../utils/admin';
import { db, now } from '../utils/db';
import { asyncRoute, ok, fail } from '../utils/http';
import { requireAuth } from '../middleware/auth';

export const authRouter = Router();

const tokenFrom = (req: any) => {
  const header = String(req.headers.authorization ?? '');
  if (header.startsWith('Bearer ')) return header.slice(7);
  return String(req.body?.id_token ?? req.body?.idToken ?? '');
};

authRouter.post(
  '/check',
  requireAuth,
  asyncRoute(async (_req, res) => ok(res, 'ok')),
);

authRouter.post(
  '/logout',
  asyncRoute(async (_req, res) => ok(res, 'ok')),
);

authRouter.post(
  '/auth-token',
  asyncRoute(async (req, res) => {
    const token = tokenFrom(req);
    if (!token) return fail(res, 'توكن مفقود', 401);
    try {
      const decoded = await auth.verifyIdToken(token);
      const snap = await db.collection('users').doc(decoded.uid).get();
      if (!snap.exists) return fail(res, 'المستخدم غير مسجل', 404);
      ok(res, { token });
    } catch {
      fail(res, 'توكن غير صالح', 401);
    }
  }),
);

authRouter.post(
  '/sign-up',
  asyncRoute(async (req, res) => {
    const token = tokenFrom(req);
    if (!token) return fail(res, 'توكن مفقود', 401);
    try {
      const decoded = await auth.verifyIdToken(token);
      const ref = db.collection('users').doc(decoded.uid);
      const existing = await ref.get();
      const data = {
        id: existing.data()?.id ?? Date.now(),
        firebaseUid: decoded.uid,
        name: String(req.body?.name ?? decoded.name ?? ''),
        phone: String(req.body?.phone ?? decoded.phone_number ?? ''),
        userType: String(req.body?.user_type ?? 'farmer'),
        avatar: null,
        bio: '',
        address: '',
        latitude: '',
        longitude: '',
        verified: false,
        isActive: true,
        createdAt: existing.data()?.createdAt ?? now(),
        updatedAt: now(),
      };
      await ref.set(data, { merge: true });
      ok(res, { id: data.id, user_type: data.userType }, 201);
    } catch {
      fail(res, 'توكن غير صالح', 401);
    }
  }),
);

authRouter.post(
  '/token',
  asyncRoute(async (req, res) => {
    const token = tokenFrom(req);
    if (!token) return fail(res, 'توكن مفقود', 401);
    try {
      const decoded = await auth.verifyIdToken(token);
      const snap = await db.collection('users').doc(decoded.uid).get();
      if (!snap.exists) return fail(res, 'المستخدم غير مسجل', 404);
      ok(res, { uid: decoded.uid, userType: snap.data()!.userType });
    } catch {
      fail(res, 'توكن غير صالح', 401);
    }
  }),
);
