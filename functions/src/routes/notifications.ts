import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now, toMillis } from '../utils/db';
import { dateText, numberOr } from '../utils/format';

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

const map = (id: string, d: FirebaseFirestore.DocumentData) => ({
  id: Number(d.id ?? id) || 0,
  title: d.title ?? '',
  body: d.body ?? '',
  type: d.type ?? '',
  read_at: d.readAt ? dateText(d.readAt) : null,
  created_at: dateText(d.createdAt),
  updated_at: dateText(d.updatedAt ?? d.createdAt),
});

notificationsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const snap = await db
      .collection('notifications')
      .where('userId', '==', req.uid)
      .limit(100)
      .get();
    const docs = snap.docs.sort(
      (a, b) => toMillis(b.data().createdAt) - toMillis(a.data().createdAt),
    );
    ok(res, { data: docs.slice(0, 30).map((doc) => map(doc.id, doc.data())) });
  }),
);

notificationsRouter.post(
  '/read-all',
  asyncRoute(async (req, res) => {
    const snap = await db
      .collection('notifications')
      .where('userId', '==', req.uid)
      .where('isRead', '==', false)
      .get();
    await Promise.all(
      snap.docs.map((doc) =>
        doc.ref.update({ isRead: true, readAt: now() }),
      ),
    );
    ok(res, { message: 'تم تحديد الإشعارات كمقروءة' });
  }),
);

notificationsRouter.post(
  '/:id/read',
  asyncRoute(async (req, res) => {
    const id = numberOr(req.params.id);
    if (id === null) return fail(res, 'الإشعار غير موجود', 404);
    const ref = db.collection('notifications').doc(String(id));
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.userId !== req.uid) {
      return fail(res, 'الإشعار غير موجود', 404);
    }
    await ref.update({ isRead: true, readAt: now() });
    ok(res, { message: 'تم تحديد الإشعار كمقروء' });
  }),
);
