import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { findUserByNumericId, numberOr } from '../utils/format';

export const ratingsRouter = Router();
ratingsRouter.use(requireAuth);

ratingsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const rateableId = numberOr(req.body?.rateable_id);
    const rateableType = String(req.body?.rateable_type ?? '').trim();
    const rating = numberOr(req.body?.rating);

    if (rateableId === null || !rateableType || rating === null) {
      return fail(res, 'بيانات التقييم غير مكتملة', 422);
    }
    if (rating < 1 || rating > 5) {
      return fail(res, 'التقييم يجب أن يكون بين 1 و 5', 422);
    }

    await db
      .collection('ratings')
      .doc(`${req.uid}_${rateableType}_${rateableId}`)
      .set({
        rateableId,
        rateableType,
        rating,
        userId: req.uid,
        createdAt: now(),
        updatedAt: now(),
      });

    if (rateableType === 'user') {
      const target = await findUserByNumericId(rateableId);
      if (target) {
        const all = await db
          .collection('ratings')
          .where('rateableId', '==', rateableId)
          .where('rateableType', '==', 'user')
          .get();
        const total = all.docs.reduce(
          (sum, doc) => sum + Number(doc.data().rating ?? 0),
          0,
        );
        const count = all.size;
        await db.collection('users').doc(target.uid).set(
          {
            ratingAverage: count ? total / count : 0,
            ratingsCount: count,
            updatedAt: now(),
          },
          { merge: true },
        );
      }
    }

    ok(res, { message: 'تم حفظ التقييم', rating });
  }),
);
