import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now, toMillis } from '../utils/db';
import {
  authorOf,
  dateText,
  metaOf,
  numberOr,
  numericId,
  slicePage,
  text,
  viewerNumericId,
} from '../utils/format';
import { createPresignedUpload } from './uploads';

export const postsRouter = Router();
postsRouter.use(requireAuth);

export const likesRouter = Router();
likesRouter.use(requireAuth);

const PER_PAGE = 10;

const mediaOf = (value: unknown): Record<string, unknown>[] => {
  if (!Array.isArray(value)) return [];
  const result: Record<string, unknown>[] = [];
  for (const raw of value) {
    const item = raw as Record<string, unknown>;
    const filePath = text(item?.file_path ?? item?.filePath);
    if (!filePath) continue;
    result.push({
      id: numberOr(item?.id, 0) ?? 0,
      mediable_type: 'post',
      mediable_id: null,
      file_path: filePath,
      disk: text(item?.disk) || 's3',
      file_type: /\.(mp4|mov|webm|m4v)$/i.test(filePath) ? 'video' : 'image',
      metadata: null,
      created_at: '',
      updated_at: '',
    });
  }
  return result;
};

const mapPost = async (
  doc: FirebaseFirestore.DocumentSnapshot,
  viewerUid: string,
) => {
  const d = doc.data() ?? {};
  const id = Number(d.id ?? doc.id) || 0;
  const authorSnap = d.userId
    ? await db.collection('users').doc(String(d.userId)).get()
    : null;
  const liked = await doc.ref.collection('likes').doc(viewerUid).get();

  return {
    id,
    type: d.type ?? 'social',
    media: mediaOf(d.media),
    author: authorOf(String(d.userId ?? ''), authorSnap?.data()),
    postable: {
      id,
      content: d.content ?? '',
      shared_post: null,
      likes_count: Number(d.likesCount ?? 0),
      is_like: liked.exists,
      cmnts_count: Number(d.cmntsCount ?? 0),
      cmnters_images: [],
      shares_count: Number(d.sharesCount ?? 0),
    },
    created_at: dateText(d.createdAt),
  };
};

postsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const page = numberOr(req.query.page, 1) ?? 1;
    const type = text(req.query.type);
    const userId = numberOr(req.query.user_id);

    let query: FirebaseFirestore.Query = db.collection('posts');
    if (type === 'me') {
      query = query.where('userId', '==', req.uid);
    } else if (userId !== null) {
      query = query.where('authorId', '==', userId);
    }

    const snap = await query.limit(200).get();
    let docs = snap.docs;
    if (type && type !== 'me' && type !== 'all') {
      docs = docs.filter((doc) => String(doc.data().type ?? '') === type);
    }
    docs.sort((a, b) => toMillis(b.data().createdAt) - toMillis(a.data().createdAt));

    const pageDocs = slicePage(docs, page, PER_PAGE);
    ok(res, {
      data: await Promise.all(pageDocs.map((doc) => mapPost(doc, req.uid!))),
      meta: metaOf(docs.length, page, PER_PAGE),
    });
  }),
);

postsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const content = text(req.body?.content);
    const media = mediaOf(req.body?.media);
    if (!content && media.length === 0) {
      return fail(res, 'المحتوى مطلوب', 422);
    }

    const id = numericId();
    const ref = db.collection('posts').doc(String(id));
    await ref.set({
      id,
      userId: req.uid,
      authorId: viewerNumericId(req.profile),
      content,
      type: text(req.body?.type) || 'social',
      media,
      postId: numberOr(req.body?.post_id),
      likesCount: 0,
      cmntsCount: 0,
      sharesCount: 0,
      createdAt: now(),
    });

    const snap = await ref.get();
    ok(res, await mapPost(snap, req.uid!), 201);
  }),
);

postsRouter.post(
  '/presigned',
  asyncRoute(async (req, res) => {
    const result = await createPresignedUpload(req, 'posts');
    if ('error' in result) return fail(res, result.error, 422);
    ok(res, result);
  }),
);

postsRouter.delete(
  '/:id',
  asyncRoute(async (req, res) => {
    const id = numberOr(req.params.id);
    if (id === null) return fail(res, 'المنشور غير موجود', 404);
    const ref = db.collection('posts').doc(String(id));
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'المنشور غير موجود', 404);
    if (String(snap.data()?.userId ?? '') !== req.uid) {
      return fail(res, 'غير مسموح', 403);
    }
    await ref.delete();
    ok(res, { message: 'تم حذف المنشور' });
  }),
);

likesRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const likeableId = numberOr(req.body?.likeable_id);
    const likeableType = text(req.body?.likeable_type) || 'post';
    if (likeableId === null) return fail(res, 'هدف الإعجاب مطلوب', 422);

    const ref = db.collection('posts').doc(String(likeableId));
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'المنشور غير موجود', 404);

    const likeRef = ref.collection('likes').doc(req.uid!);
    const like = await likeRef.get();
    const current = Number(snap.data()?.likesCount ?? 0);
    if (like.exists) {
      await likeRef.delete();
      await ref.set(
        { likesCount: Math.max(0, current - 1), updatedAt: now() },
        { merge: true },
      );
      return ok(res, { liked: false, likes_count: Math.max(0, current - 1) });
    }
    await likeRef.set({ userId: req.uid, createdAt: now() });
    await ref.set({ likesCount: current + 1, updatedAt: now() }, { merge: true });
    ok(res, { liked: true, likes_count: current + 1, likeable_type: likeableType });
  }),
);
