import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok } from '../utils/http';
import { db } from '../utils/db';

export const salesEngineersRouter = Router();
salesEngineersRouter.use(requireAuth);

const mapEngineer = (id: string, d: FirebaseFirestore.DocumentData) => ({
  id: (d.id ?? Number(id)) || 0,
  name: d.name ?? '',
  user_type: d.userType ?? '',
  phone: d.phone ?? '',
  email: d.email ?? '',
  rating: Number(d.rating ?? 0),
  rating_average: Number(d.ratingAverage ?? 0),
  ratings_count: Number(d.ratingsCount ?? 0),
  address: d.address ?? '',
  latitude: d.latitude ?? '',
  longitude: d.longitude ?? '',
});

salesEngineersRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const snap = await db
      .collection('users')
      .where('userType', '==', 'salesEngineer')
      .get();
    let engineers = snap.docs.map((doc) => mapEngineer(doc.id, doc.data()));
    const query = String(req.query.query ?? '').trim().toLowerCase();
    if (query) {
      engineers = engineers.filter((engineer) =>
        engineer.name.toLowerCase().includes(query),
      );
    }
    const page = Math.max(Number(req.query.page ?? 1), 1);
    const perPage = 15;
    const slice = engineers.slice((page - 1) * perPage, page * perPage);
    ok(res, {
      data: slice,
      meta: {
        total: engineers.length,
        current_page: page,
        total_pages: Math.ceil(engineers.length / perPage),
        per_page: perPage,
        has_next_page: page * perPage < engineers.length,
        has_previous_page: page > 1,
      },
    });
  }),
);

salesEngineersRouter.post(
  '/users/:id/visit',
  asyncRoute(async (_req, res) => ok(res, 'ok')),
);
