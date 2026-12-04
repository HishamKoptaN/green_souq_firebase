import { Router } from 'express';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';

export const shopSuggestionsRouter = Router();

shopSuggestionsRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const { name, phone, address, latitude, longitude } = req.body ?? {};
    if (!name || !phone || latitude === undefined || longitude === undefined) {
      return fail(res, 'الاسم ورقم التواصل والموقع مطلوبة', 422);
    }
    const ref = await db.collection('shopSuggestions').add({
      name,
      phone,
      address: address ?? '',
      latitude: Number(latitude),
      longitude: Number(longitude),
      suggestedBy: req.uid ?? null,
      createdAt: now(),
    });
    ok(res, { id: ref.id, name, phone }, 201);
  }),
);
