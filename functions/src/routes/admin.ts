import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { only } from '../middleware/roles';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const adminRouter = Router();
adminRouter.use(requireAuth, only('admin'));

const allowed = new Set([
  'products', 'productOrders', 'jobs', 'complaints', 'suggestions', 'notifications',
]);

adminRouter.get('/:resource', asyncRoute(async (req, res) => {
  if (!allowed.has(req.params.resource)) return fail(res, 'مورد غير صالح', 404);
  const snap = await db.collection(req.params.resource).limit(50).get();
  ok(res, snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
}));

adminRouter.post('/:resource', asyncRoute(async (req, res) => {
  if (!allowed.has(req.params.resource)) return fail(res, 'مورد غير صالح', 404);
  const ref = await db.collection(req.params.resource).add({
    ...req.body, createdAt: now(), updatedAt: now(),
  });
  ok(res, { id: ref.id, ...req.body }, 201);
}));

adminRouter.put('/:resource/:id', asyncRoute(async (req, res) => {
  if (!allowed.has(req.params.resource)) return fail(res, 'مورد غير صالح', 404);
  await db.collection(req.params.resource).doc(req.params.id).update({
    ...req.body, updatedAt: now(),
  });
  ok(res, { id: req.params.id, ...req.body });
}));

adminRouter.delete('/:resource/:id', asyncRoute(async (req, res) => {
  if (!allowed.has(req.params.resource)) return fail(res, 'مورد غير صالح', 404);
  await db.collection(req.params.resource).doc(req.params.id).delete();
  ok(res, { ok: true });
}));
