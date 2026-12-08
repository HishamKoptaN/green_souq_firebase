import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { cloudinaryPresigned } from '../utils/cloudinary';

export const profileRouter = Router();
profileRouter.use(requireAuth);

const mapProfile = (data: FirebaseFirestore.DocumentData, id: string) => ({
  id: (data.id ?? Number(id)) || 0,
  user_type: data.userType,
  avatar: data.avatar ?? null,
  name: data.name ?? '',
  bio: data.bio ?? '',
  phone: data.phone ?? '',
  address: data.address ?? '',
  latitude: data.latitude ?? '',
  longitude: data.longitude ?? '',
  created_at: data.createdAt ?? '',
  verified: Boolean(data.verified),
  facebook: data.facebook ?? '',
  whatsapp: data.whatsapp ?? '',
  instagram: data.instagram ?? '',
  tiktok: data.tiktok ?? '',
});

profileRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    ok(res, mapProfile(req.profile!, req.uid!));
  }),
);

profileRouter.post(
  '/presigned',
  asyncRoute(async (req, res) => {
    const extension = String(req.body?.extension ?? 'jpg').replace(/^\./, '');
    ok(res, cloudinaryPresigned({
      folder: 'users/profiles/avatar',
      publicId: `${req.uid}_${Date.now()}`,
      extension,
    }));
  }),
);

profileRouter.post(
  '/',
  asyncRoute(async (req, res) => {
    const allowed = [
      'name', 'bio', 'phone', 'address', 'latitude', 'longitude',
      'avatar', 'facebook', 'whatsapp', 'instagram', 'tiktok',
    ];
    const patch: Record<string, unknown> = { updatedAt: now() };
    for (const key of allowed) {
      if (req.body[key] !== undefined) patch[key] = req.body[key];
    }
    const ref = db.collection('users').doc(req.uid!);
    await ref.set(patch, { merge: true });
    const snap = await ref.get();
    ok(res, mapProfile(snap.data()!, req.uid!));
  }),
);
