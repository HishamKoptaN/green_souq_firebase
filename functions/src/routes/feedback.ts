import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const feedbackRouter = Router();
feedbackRouter.use(requireAuth);

const collectionFor = (kind: string) =>
  kind === 'suggestions' ? 'suggestions' : 'complaints';

feedbackRouter.get('/:kind', asyncRoute(async (req, res) => {
  const kind = req.params.kind;
  if (!['complaints', 'suggestions'].includes(kind)) {
    return fail(res, 'نوع غير صالح', 404);
  }
  const snap = await db.collection(collectionFor(kind))
    .where('userId', '==', req.uid)
    .orderBy('createdAt', 'desc')
    .get();
  ok(res, snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
}));

feedbackRouter.post('/:kind', asyncRoute(async (req, res) => {
  const kind = req.params.kind;
  if (!['complaints', 'suggestions'].includes(kind)) {
    return fail(res, 'نوع غير صالح', 404);
  }
  const title = String(req.body?.title ?? '').trim();
  const description = String(req.body?.description ?? '').trim();
  if (!title || !description) return fail(res, 'العنوان والوصف مطلوبان', 422);
  const ref = await db.collection(collectionFor(kind)).add({
    title, description, userId: req.uid, status: 'new', createdAt: now(),
  });
  ok(res, { id: ref.id, title, description }, 201);
}));

feedbackRouter.post('/ratings', asyncRoute(async (req, res) => {
  const rating = Number(req.body?.rating ?? 0);
  if (rating < 1 || rating > 5) return fail(res, 'التقييم من 1 إلى 5', 422);
  const ref = await db.collection('ratings').add({
    evaluatorId: req.uid,
    rateableType: String(req.body?.rateable_type ?? ''),
    rateableId: String(req.body?.rateable_id ?? ''),
    rating,
    comment: req.body?.comment ?? '',
    createdAt: now(),
  });
  ok(res, { id: ref.id, rating }, 201);
}));
