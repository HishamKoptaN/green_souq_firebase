import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const reviewsRouter = Router();
reviewsRouter.use(requireAuth);

reviewsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const revieweeId = String(req.body?.reviewee_id ?? req.body?.revieweeId ?? '').trim();
    const rating = Number(req.body?.rating ?? 0);
    if (!revieweeId) return fail(res, 'reviewee_id مطلوب', 422);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail(res, 'التقييم من 1 إلى 5', 422);

    const existing = await db.collection('reviews')
      .where('reviewerId', '==', req.uid)
      .where('revieweeId', '==', revieweeId)
      .get();
    const payload = {
      reviewerId: req.uid,
      revieweeId,
      rating,
      comment: req.body?.comment ?? '',
      updatedAt: now(),
    };
    if (existing.empty) {
      await db.collection('reviews').add({ ...payload, createdAt: now() });
    } else {
      await existing.docs[0].ref.update(payload);
    }
    ok(res, { message: 'تم التقييم بنجاح' });
  }),
);
