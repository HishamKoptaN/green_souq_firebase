import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { numberOr, text } from '../utils/format';

const buildRouter = (collection: string, targetType: string) => {
  const router = Router();
  router.use(requireAuth);
  router.post(
    '/',
    asyncRoute(async (req, res) => {
      const targetId = numberOr(req.body?.id);
      const type = text(req.body?.type);
      if (targetId === null || !type) {
        return fail(res, 'بيانات غير مكتملة', 422);
      }
      await db
        .collection(collection)
        .doc(`${req.uid}_${type}_${targetId}`)
        .set({
          userId: req.uid,
          targetId,
          targetType: type,
          kind: targetType,
          reason: text(req.body?.reason),
          createdAt: now(),
        });
      ok(res, { message: 'تم الحفظ' }, 201);
    }),
  );
  return router;
};

export const reportsRouter = buildRouter('reports', 'report');
export const hidesRouter = buildRouter('hides', 'hide');
