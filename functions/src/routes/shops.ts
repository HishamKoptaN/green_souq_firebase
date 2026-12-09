import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import {
  byNewest,
  metaOf,
  numberOr,
  numberText,
  slicePage,
  text,
} from '../utils/format';

export const shopsRouter = Router();
shopsRouter.use(requireAuth);

const SHOP_TYPES = ['shop', 'agriculturalToolsMerchant'];
const PER_PAGE = 10;

const mapShop = (d: FirebaseFirestore.DocumentData) => ({
  id: Number(d.id ?? 0) || 0,
  name: d.name ?? '',
  user_type: d.userType ?? 'shop',
  phone: d.phone ?? '',
  rating: Math.round(Number(d.ratingAverage ?? 0)),
  rating_average: Number(d.ratingAverage ?? 0),
  ratings_count: Number(d.ratingsCount ?? 0),
  address: d.address ?? '',
  latitude: numberText(d.latitude),
  longitude: numberText(d.longitude),
});

const shopsQuery = () =>
  db.collection('users').where('userType', 'in', SHOP_TYPES);

shopsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const page = numberOr(req.query.page, 1) ?? 1;
    const search = text(req.query.query).toLowerCase();
    const snap = await shopsQuery().limit(100).get();
    let docs = snap.docs
      .map((doc) => doc.data())
      .filter((d) => d.isActive !== false);
    if (search) {
      docs = docs.filter((d) =>
        [d.name, d.phone, d.address].some((v) =>
          String(v ?? '').toLowerCase().includes(search),
        ),
      );
    }
    docs.sort(byNewest);
    ok(res, {
      data: slicePage(docs, page, PER_PAGE).map(mapShop),
      meta: metaOf(docs.length, page, PER_PAGE),
    });
  }),
);

shopsRouter.get(
  '/:id',
  asyncRoute(async (req, res) => {
    const id = numberOr(req.params.id);
    if (id === null) return fail(res, 'المحل غير موجود', 404);
    const snap = await db.collection('users').where('id', '==', id).limit(1).get();
    if (snap.empty) return fail(res, 'المحل غير موجود', 404);
    ok(res, mapShop(snap.docs[0].data()));
  }),
);

shopsRouter.post(
  '/:id/visit',
  asyncRoute(async (req, res) => {
    const id = numberOr(req.params.id);
    if (id === null) return fail(res, 'المحل غير موجود', 404);
    await db
      .collection('visits')
      .doc(`${req.uid}_shop_${id}`)
      .set({ userId: req.uid, targetId: id, targetType: 'shop', visitedAt: now() });
    ok(res, { message: 'تم تسجيل الزيارة', visited_at: new Date().toISOString() });
  }),
);
