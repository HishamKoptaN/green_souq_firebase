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
