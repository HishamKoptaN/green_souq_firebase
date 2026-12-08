import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const likesRouter = Router();
likesRouter.use(requireAuth);

likesRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const likeableId = String(req.body?.likeable_id ?? req.body?.likeableId ?? '');
    const likeableType = String(req.body?.likeable_type ?? req.body?.likeableType ?? 'social');
    if (!likeableId || !likeableType) return fail(res, 'البيانات مطلوبة', 422);

    const existing = await db.collection('likes')
      .where('likeableId', '==', likeableId)
      .where('likeableType', '==', likeableType)
      .where('userId', '==', req.uid)
      .get();

    const postRef = db.collection('posts').doc(likeableId);
    await db.runTransaction(async (tx) => {
      const postSnap = await tx.get(postRef);
      const postable = (postSnap.data()?.postable ?? {}) as Record<string, unknown>;
      const current = Number(postable.likesCount ?? 0);
      if (existing.empty) {
        const likeRef = db.collection('likes').doc();
        tx.set(likeRef, { likeableId, likeableType, userId: req.uid, createdAt: now() });
        if (postSnap.exists) tx.update(postRef, { 'postable.likesCount': current + 1 });
      } else {
        for (const like of existing.docs) tx.delete(like.ref);
        if (postSnap.exists) tx.update(postRef, { 'postable.likesCount': Math.max(current - 1, 0) });
      }
    });
    ok(res, { ok: true });
  }),
);
