import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok } from '../utils/http';
import { db } from '../utils/db';
import {
  byNewest,
  metaOf,
  numberOr,
  numberText,
  slicePage,
  text,
} from '../utils/format';

export const salesEngineersRouter = Router();
salesEngineersRouter.use(requireAuth);

export const usersRouter = Router();
usersRouter.use(requireAuth);

const ENGINEER_TYPES = [
  'salesEngineer',
  'technicalSupportEngineer',
  'landscapeEngineer',
  'agriculturalMechanizationEngineer',
];
const PER_PAGE = 10;

const mapEngineer = (d: FirebaseFirestore.DocumentData) => ({
  id: Number(d.id ?? 0) || 0,
  name: d.name ?? '',
  user_type: d.userType ?? 'salesEngineer',
  phone: d.phone ?? '',
  email: d.email ?? '',
  rating: Number(d.ratingAverage ?? 0),
  rating_average: Number(d.ratingAverage ?? 0),
  ratings_count: Number(d.ratingsCount ?? 0),
  address: d.address ?? '',
  latitude: numberText(d.latitude),
  longitude: numberText(d.longitude),
});

salesEngineersRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const page = numberOr(req.query.page, 1) ?? 1;
    const search = text(req.query.query).toLowerCase();
    const snap = await db
      .collection('users')
      .where('userType', 'in', ENGINEER_TYPES)
      .limit(100)
      .get();

    let docs = snap.docs
      .map((doc) => doc.data())
      .filter((d) => d.isActive !== false);
    if (search) {
      docs = docs.filter((d) =>
        [d.name, d.phone, d.email, d.address].some((v) =>
          String(v ?? '').toLowerCase().includes(search),
        ),
      );
    }
    docs.sort(byNewest);
    ok(res, {
      data: slicePage(docs, page, PER_PAGE).map(mapEngineer),
      meta: metaOf(docs.length, page, PER_PAGE),
    });
  }),
);
