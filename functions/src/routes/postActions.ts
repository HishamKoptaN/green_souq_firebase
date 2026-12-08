import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const hidesRouter = Router();
hidesRouter.use(requireAuth);

hidesRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const id = Number(req.body?.id ?? 0);
    const type = String(req.body?.type ?? 'social');
    if (!Number.isInteger(id) || id < 1 || !type) return fail(res, 'بيانات غير صالحة', 422);
    const ref = await db.collection('hiddenPosts').add({
      userId: req.uid,
      postId: String(id),
      postType: type,
      createdAt: now(),
    });
    ok(res, { id: ref.id });
  }),
);

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

reportsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const id = Number(req.body?.id ?? 0);
    const type = String(req.body?.type ?? 'social');
    const reason = String(req.body?.reason ?? '').trim();
    if (!Number.isInteger(id) || id < 1 || !type || !reason) {
      return fail(res, 'البيانات والسبب مطلوبة', 422);
    }
    const ref = await db.collection('reports').add({
      userId: req.uid,
      reportableId: String(id),
      reportableType: type,
      reason,
      createdAt: now(),
      status: 'new',
    });
    ok(res, { id: ref.id }, 201);
  }),
);
