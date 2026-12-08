import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const supportTicketsRouter = Router();
supportTicketsRouter.use(requireAuth);

supportTicketsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const snap = await db.collection('supportTickets').where('userId', '==', req.uid).get();
    ok(res, { data: snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })) });
  }),
);

supportTicketsRouter.get(
  '/:id',
  asyncRoute(async (req, res) => {
    const snap = await db.collection('supportTickets').doc(req.params.id).get();
    if (!snap.exists || snap.data()?.userId !== req.uid) return fail(res, 'التذكرة غير موجودة', 404);
    ok(res, { id: snap.id, ...snap.data() });
  }),
);

supportTicketsRouter.put(
  '/:id',
  asyncRoute(async (req, res) => {
    const ref = db.collection('supportTickets').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.userId !== req.uid) return fail(res, 'التذكرة غير موجودة', 404);
    const patch: Record<string, unknown> = {};
    if (req.body?.subject !== undefined) patch.subject = String(req.body.subject).trim();
    if (req.body?.type !== undefined) patch.type = String(req.body.type);
    if (req.body?.description !== undefined) patch.description = String(req.body.description);
    if (req.body?.status !== undefined) {
      if (!['open', 'closed'].includes(String(req.body.status))) return fail(res, 'حالة غير صالحة', 422);
      patch.status = String(req.body.status);
    }
    if (patch.subject === '' || patch.description === '') return fail(res, 'العنوان والوصف مطلوبان', 422);
    await ref.update({ ...patch, updatedAt: now() });
    ok(res, { id: snap.id, ...(await ref.get()).data() });
  }),
);

supportTicketsRouter.delete(
  '/:id',
  asyncRoute(async (req, res) => {
    const ref = db.collection('supportTickets').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.userId !== req.uid) return fail(res, 'التذكرة غير موجودة', 404);
    await ref.delete();
    ok(res, { ok: true }, 204);
  }),
);

supportTicketsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const subject = String(req.body?.subject ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    if (!subject || !description) return fail(res, 'العنوان والوصف مطلوبان', 422);
    const ref = await db.collection('supportTickets').add({
      subject,
      type: String(req.body?.type ?? 'general'),
      description,
      status: 'open',
      userId: req.uid,
      createdAt: now(),
    });
    ok(res, { id: ref.id, subject, description, status: 'open' }, 201);
  }),
);
