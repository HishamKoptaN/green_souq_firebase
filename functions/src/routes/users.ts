import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { numberOr } from '../utils/format';

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.post(
  '/:id/visit',
  asyncRoute(async (req, res) => {
    const id = numberOr(req.params.id);
    if (id === null) return fail(res, 'المستخدم غير موجود', 404);
    await db
      .collection('visits')
      .doc(`${req.uid}_user_${id}`)
      .set({ userId: req.uid, targetId: id, targetType: 'user', visitedAt: now() });
    ok(res, { message: 'تم تسجيل الزيارة' });
  }),
);
