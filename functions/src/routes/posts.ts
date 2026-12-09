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
