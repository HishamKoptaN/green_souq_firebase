import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { cloudinaryPresigned } from '../utils/cloudinary';

export const postsRouter = Router();
postsRouter.use(requireAuth);

const map = (id: string, d: FirebaseFirestore.DocumentData) => ({
  id: (d.id ?? Number(id)) || 0,
  content: d.content ?? '',
  type: d.type ?? 'social',
  userId: d.userId,
  createdAt: d.createdAt ?? '',
});

postsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    let query: FirebaseFirestore.Query = db.collection('posts');
    if (req.query.user_id) {
      query = query.where('userId', '==', String(req.query.user_id));
    } else if (req.query.type === 'me') {
      query = query.where('userId', '==', req.uid);
    } else if (req.query.type) {
      query = query.where('type', '==', String(req.query.type));
    }
    const snap = await query.orderBy('createdAt', 'desc').limit(20).get();
    ok(res, { data: snap.docs.map((doc) => map(doc.id, doc.data())) });
  }),
);

postsRouter.post(
  '/presigned',
  asyncRoute(async (req, res) => {
    const extension = String(req.body?.extension ?? 'jpg').replace(/^\./, '');
    ok(res, cloudinaryPresigned({
      folder: 'posts',
      publicId: `${req.uid}_${Date.now()}`,
      extension,
    }));
  }),
);

postsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const content = String(req.body?.content ?? '').trim();
    if (!content) return fail(res, 'المحتوى مطلوب', 422);
    const id = db.collection('posts').doc().id;
    await db.collection('posts').doc(id).set({
      id: Number(id) || Date.now(),
      content,
      type: req.body?.type ?? 'social',
      userId: req.uid,
      createdAt: now(),
    });
    ok(res, { data: { id, content } }, 201);
  }),
);

postsRouter.put(
  '/:id',
  asyncRoute(async (req, res) => {
    const ref = db.collection('posts').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.userId !== req.uid) {
      return fail(res, 'غير مسموح', 403);
    }
    await ref.update({ content: req.body?.content ?? '', updatedAt: now() });
    ok(res, { data: { id: req.params.id, content: req.body?.content ?? '' } });
  }),
);

postsRouter.delete(
  '/:id',
  asyncRoute(async (req, res) => {
    const ref = db.collection('posts').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists || snap.data()?.userId !== req.uid) {
      return fail(res, 'غير مسموح', 403);
    }
    await ref.delete();
    ok(res, { message: 'تم حذف المنشور' });
  }),
);
