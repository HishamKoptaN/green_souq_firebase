import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import {
  authorOf,
  byNewest,
  dateText,
  metaOf,
  numberOr,
  numericId,
  slicePage,
  text,
} from '../utils/format';

export const commentsRouter = Router();
commentsRouter.use(requireAuth);

const PER_PAGE = 10;

const mapComment = async (
  doc: FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot,
  viewerUid: string,
) => {
  const d = doc.data() ?? {};
  const author = d.userId
    ? await db.collection('users').doc(String(d.userId)).get()
    : null;
  return {
    id: Number(d.id ?? doc.id) || 0,
    comment: d.comment ?? '',
    author: authorOf(String(d.userId ?? ''), author?.data()),
    is_author: String(d.userId ?? '') === viewerUid,
    created_at: dateText(d.createdAt),
  };
};

commentsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const commentableId = numberOr(req.query.commentable_id);
    const commentableType = text(req.query.commentable_type);
    const page = numberOr(req.query.page, 1) ?? 1;
    if (commentableId === null || !commentableType) {
      return fail(res, 'هدف التعليق مطلوب', 422);
    }
    const snap = await db
      .collection('comments')
      .where('commentableId', '==', commentableId)
      .where('commentableType', '==', commentableType)
      .limit(200)
      .get();
    const docs = snap.docs.map((d) => d.data()).sort(byNewest);
    const pageDocs = slicePage(
      snap.docs.sort(
        (a, b) => byNewest(a.data(), b.data()),
      ),
      page,
      PER_PAGE,
    );
    ok(res, {
      data: await Promise.all(pageDocs.map((doc) => mapComment(doc, req.uid!))),
      meta: metaOf(docs.length, page, PER_PAGE),
    });
  }),
);

commentsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const comment = text(req.body?.comment);
    const commentableId = numberOr(req.body?.commentable_id);
    const commentableType = text(req.body?.commentable_type);
    if (!comment) return fail(res, 'نص التعليق مطلوب', 422);
    if (commentableId === null || !commentableType) {
      return fail(res, 'هدف التعليق مطلوب', 422);
    }

    const id = numericId();
    const ref = db.collection('comments').doc(String(id));
    await ref.set({
      id,
      comment,
      imageUrl: text(req.body?.image_url),
      videoUrl: text(req.body?.video_url),
      commentableId,
      commentableType,
      userId: req.uid,
      createdAt: now(),
    });

    if (commentableType === 'post') {
      const postRef = db.collection('posts').doc(String(commentableId));
      const post = await postRef.get();
      if (post.exists) {
        const count = Number(post.data()?.cmntsCount ?? 0) + 1;
        await postRef.set({ cmntsCount: count, updatedAt: now() }, { merge: true });
      }
    }

    const snap = await ref.get();
    ok(res, await mapComment(snap, req.uid!), 201);
  }),
);
