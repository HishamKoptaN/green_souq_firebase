import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok } from '../utils/http';
import { db } from '../utils/db';

export const shopsRouter = Router();
shopsRouter.use(requireAuth);

const mapShop = (id: string, d: FirebaseFirestore.DocumentData) => ({
  id: (d.id ?? Number(id)) || 0,
  name: d.name ?? '',
  user_type: d.userType ?? '',
  phone: d.phone ?? '',
  rating: Number(d.rating ?? 0),
  rating_average: Number(d.ratingAverage ?? 0),
  ratings_count: Number(d.ratingsCount ?? 0),
  address: d.address ?? '',
  latitude: d.latitude ?? '',
  longitude: d.longitude ?? '',
});

shopsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const snap = await db.collection('users').get();
    let shops = snap.docs
      .map((doc) => mapShop(doc.id, doc.data()))
      .filter((shop) => shop.user_type === 'farmer' || shop.user_type === 'shop');
    const query = String(req.query.query ?? '').trim().toLowerCase();
    if (query) {
      shops = shops.filter((shop) => shop.name.toLowerCase().includes(query));
    }
    const page = Math.max(Number(req.query.page ?? 1), 1);
    const perPage = 15;
    const slice = shops.slice((page - 1) * perPage, page * perPage);
    ok(res, {
      data: slice,
      meta: {
        total: shops.length,
        current_page: page,
        total_pages: Math.ceil(shops.length / perPage),
        per_page: perPage,
        has_next_page: page * perPage < shops.length,
        has_previous_page: page > 1,
      },
    });
  }),
);

shopsRouter.get(
  '/:id',
  asyncRoute(async (req, res) => {
    const snap = await db.collection('users').doc(req.params.id).get();
    if (!snap.exists) return ok(res, {});
    return ok(res, mapShop(snap.id, snap.data()!));
  }),
);

shopsRouter.post(
  '/:id/visit',
  asyncRoute(async (_req, res) => ok(res, 'ok')),
);
