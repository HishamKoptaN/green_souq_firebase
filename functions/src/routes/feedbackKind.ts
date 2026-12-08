import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const feedbackKindRouter = (kind: 'complaints' | 'suggestions') => {
  const router = Router();
  router.use(requireAuth);

  router.get(
    '/',
    asyncRoute(async (req, res) => {
      const snap = await db.collection(kind)
        .where('userId', '==', req.uid)
        .get();
      ok(res, snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    }),
  );

  router.post(
    '/',
    asyncRoute(async (req, res) => {
      const title = String(req.body?.title ?? '').trim();
      const description = String(req.body?.description ?? '').trim();
      if (!title || !description) return fail(res, 'العنوان والوصف مطلوبان', 422);
      const ref = await db.collection(kind).add({
        title,
        description,
        createdAt: req.body?.createdAt ?? now(),
        userId: req.uid,
        status: 'new',
      });
      ok(res, { id: ref.id, title, description }, 201);
    }),
  );
  return router;
};

export const complaintsRouter = feedbackKindRouter('complaints');
export const suggestionsRouter = feedbackKindRouter('suggestions');
