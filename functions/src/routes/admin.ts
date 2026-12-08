import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { only } from '../middleware/roles';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { sanitizeBody } from './adminSchema';
import { notifyOnJobCreated } from './jobAlerts';

export const adminRouter = Router();
adminRouter.use(requireAuth, only('admin'));

const collectionFor = (resource: string) => {
  if (resource === 'product-orders') return 'productOrders';
  if (resource === 'support-tickets' || resource === 'tickets') return 'supportTickets';
  if (resource === 'shops') return 'users';
  return resource;
};



const allowed = new Set([
  'products', 'productOrders', 'product-orders', 'jobs', 'complaints', 'suggestions', 'notifications', 'supportTickets', 'support-tickets', 'tickets', 'reports', 'ratings',
]);

const count = async (name: string, field?: string, value?: unknown) => {
  let query: FirebaseFirestore.Query = db.collection(name);
  if (field) query = query.where(field, '==', value ?? null);
  return (await query.get()).size;
};

adminRouter.post('/notifications/broadcast', asyncRoute(async (req, res) => {
  const title = String(req.body?.title ?? '').trim();
  const body = String(req.body?.body ?? '').trim();
  if (!title || !body) return fail(res, 'العنوان والنص مطلوبان', 422);
  const ref = await db.collection('notifications').add({
    userId: null,
    title,
    body,
    type: req.body?.type ?? 'admin',
    targetType: req.body?.target_type ?? 'all',
    targetValue: req.body?.target_value ?? null,
    isRead: false,
    createdAt: now(),
    updatedAt: now(),
  });
  ok(res, { id: ref.id, title, body }, 201);
}));

adminRouter.get('/stats', asyncRoute(async (_req, res) => {
  const [users, shops, farms, salesEngineers, posts, complaints, suggestions, jobs] =
    await Promise.all([
      count('users'),
      count('users', 'userType', 'shop'),
      count('users', 'userType', 'farmer'),
      count('users', 'userType', 'salesEngineer'),
      count('posts'),
      count('complaints'),
      count('suggestions'),
      count('jobs', 'status', 'open'),
    ]);
  ok(res, {
    users, shops, farms, salesEngineers, posts,
    openTickets: 0, complaints, suggestions, jobs,
    averageRating: 0, unreadNotifications: await count('notifications', 'isRead', false),
  });
}));

adminRouter.get('/stats/chart', asyncRoute(async (_req, res) => ok(res, [])));
adminRouter.get('/activity', asyncRoute(async (_req, res) => {
  const snap = await db.collection('notifications').orderBy('createdAt', 'desc').limit(20).get();
  ok(res, snap.docs.map((doc) => ({
    type: 'notification',
    label: String(doc.data().title ?? ''),
    createdAt: '',
  })));
}));

adminRouter.get('/:resource', asyncRoute(async (req, res) => {
  if (!allowed.has(req.params.resource)) return fail(res, 'مورد غير صالح', 404);
  let query: FirebaseFirestore.Query = db.collection(collectionFor(req.params.resource));
  if (req.params.resource === 'shops') {
    query = query.where('userType', 'in', ['farmer', 'shop']);
  }
  const snap = await query.limit(50).get();
  ok(res, { data: snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) });
}));

adminRouter.post('/:resource', asyncRoute(async (req, res) => {
  if (!allowed.has(req.params.resource)) return fail(res, 'مورد غير صالح', 404);
  const body = sanitizeBody(req.params.resource, req.body, false);
  if (req.params.resource === 'shops') body.userType = String(body.userType ?? body.user_type ?? 'shop');
  const ref = await db.collection(collectionFor(req.params.resource)).add({
    ...body, createdAt: now(), updatedAt: now(),
  });
  if (req.params.resource === 'jobs') {
    try {
      await notifyOnJobCreated(ref.id, body);
    } catch (e) {
      console.error(e);
    }
  }
  ok(res, { id: ref.id, ...body }, 201);
}));

adminRouter.put('/:resource/:id', asyncRoute(async (req, res) => {
  if (!allowed.has(req.params.resource)) return fail(res, 'مورد غير صالح', 404);
  const body = sanitizeBody(req.params.resource, req.body, true);
  await db.collection(collectionFor(req.params.resource)).doc(req.params.id).update({
    ...body, updatedAt: now(),
  });
  ok(res, { id: req.params.id, ...body });
}));

adminRouter.delete('/:resource/:id', asyncRoute(async (req, res) => {
  if (!allowed.has(req.params.resource)) return fail(res, 'مورد غير صالح', 404);
  await db.collection(collectionFor(req.params.resource)).doc(req.params.id).delete();
  ok(res, { ok: true });
}));
