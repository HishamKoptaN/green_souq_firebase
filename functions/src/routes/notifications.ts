import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

const map = (id: string, d: FirebaseFirestore.DocumentData) => ({
  id,
  title: d.title ?? '',
  body: d.body ?? '',
  type: d.type ?? '',
  data: d.data ?? {},
  is_read: Boolean(d.isRead),
  created_at: d.createdAt ?? '',
});

notificationsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    let query: FirebaseFirestore.Query = db
      .collection('notifications')
      .where('userId', '==', req.uid);
    if (req.query.read !== undefined) {
      query = query.where('isRead', '==', String(req.query.read) === 'true');
    }
    if (req.query.type) {
      query = query.where('type', '==', String(req.query.type));
    }
    const snap = await query.orderBy('createdAt', 'desc').limit(30).get();
    ok(res, snap.docs.map((doc) => map(doc.id, doc.data())));
  }),
);

notificationsRouter.post(
  '/read/:id',
  asyncRoute(async (req, res) => {
    const ref = db.collection('notifications').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.userId !== req.uid) {
      return fail(res, 'الإشعار غير موجود', 404);
    }
    await ref.update({ isRead: true, readAt: now() });
    ok(res, 'تم تحديد الإشعار كمقروء');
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
    ok(res, 'تم تحديد الإشعارات كمقروءة');
  }),
);
