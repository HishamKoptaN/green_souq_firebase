import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const cmntsRouter = Router();
cmntsRouter.use(requireAuth);

cmntsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const commentableId = String(req.query.commentable_id ?? '');
    const commentableType = String(req.query.commentable_type ?? 'social');
    if (!commentableId) return fail(res, 'commentable_id مطلوب', 422);
    const snap = await db.collection('comments')
      .where('commentableId', '==', commentableId)
      .where('commentableType', '==', commentableType)
      .get();
    const page = Math.max(Number(req.query.page ?? 1), 1);
    const perPage = 15;
    const comments = snap.docs.map((doc) => ({
      id: (doc.data().id ?? Number(doc.id)) || 0,
      comment: doc.data().comment ?? '',
      image_url: doc.data().imageUrl ?? null,
      video_url: doc.data().videoUrl ?? null,
      author: doc.data().author ?? null,
      is_author: doc.data().userId === req.uid,
      created_at: doc.data().createdAt ?? '',
    }));
    const slice = comments.slice((page - 1) * perPage, page * perPage);
    ok(res, {
      data: slice,
      meta: {
        total: comments.length,
        current_page: page,
        total_pages: Math.ceil(comments.length / perPage),
        per_page: perPage,
        has_next_page: page * perPage < comments.length,
        has_previous_page: page > 1,
      },
    });
  }),
);

cmntsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const commentableId = String(req.body?.commentable_id ?? '');
    const commentableType = String(req.body?.commentable_type ?? 'social');
    const comment = String(req.body?.comment ?? '').trim();
    if (!commentableId || !commentableType || !comment) return fail(res, 'البيانات مطلوبة', 422);
    const id = Date.now();
    await db.collection('comments').doc(String(id)).set({
      id,
      comment,
      imageUrl: req.body?.image_url ?? null,
      videoUrl: req.body?.video_url ?? null,
      commentableId,
      commentableType,
      userId: req.uid,
      author: {
        id: req.profile?.id ?? 0,
        name: req.profile?.name ?? '',
        avatar: req.profile?.avatar ?? null,
      },
      createdAt: now(),
    });
    ok(res, {
      id,
      comment,
      author: { id: req.profile?.id ?? 0, name: req.profile?.name ?? '' },
      is_author: true,
    }, 201);
  }),
);
