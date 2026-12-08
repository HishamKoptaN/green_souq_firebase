import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const ratingsRouter = Router();
ratingsRouter.use(requireAuth);

ratingsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const rating = Number(req.body?.rating ?? 0);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return fail(res, 'التقييم من 1 إلى 5', 422);
    }
    const rateableType = String(req.body?.rateable_type ?? '').trim();
    const rateableId = String(req.body?.rateable_id ?? '').trim();
    if (!rateableType || !rateableId) return fail(res, 'التقييم مطلوب', 422);
    const ref = await db.collection('ratings').add({
      evaluatorId: req.uid,
      rateableType,
      rateableId,
      rating,
      comment: String(req.body?.comment ?? ''),
      createdAt: now(),
    });
    ok(res, { id: ref.id, rating }, 201);
  }),
);
