import { Router } from 'express';
import { auth } from '../utils/admin';
import { db, now } from '../utils/db';
import { asyncRoute, ok, fail } from '../utils/http';

export const authRouter = Router();

const USER_TYPES = new Set([
  'shop',
  'salesEngineer',
  'farmer',
  'agriculturalToolsMerchant',
  'jobSeeker',
  'technicalSupportEngineer',
  'landscapeEngineer',
  'agriculturalMechanizationEngineer',
]);

const tokenFrom = (req: any) => {
  const header = String(req.headers.authorization ?? '');
  if (header.startsWith('Bearer ')) return header.slice(7);
  return String(req.body?.id_token ?? req.body?.idToken ?? '');
};

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const coordinate = (value: unknown, fallback: unknown): unknown => {
  if (value === undefined || value === null || value === '') {
    return fallback ?? '';
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback ?? '';
};

const verify = async (req: any) => {
  const token = tokenFrom(req);
  if (!token) return null;
  try {
    return await auth.verifyIdToken(token);
  } catch {
    return null;
  }
};

authRouter.post(
  '/sign-up',
  asyncRoute(async (req, res) => {
    if (!tokenFrom(req)) return fail(res, 'توكن مفقود', 401);
    const decoded = await verify(req);
    if (!decoded) return fail(res, 'توكن غير صالح', 401);

    const ref = db.collection('users').doc(decoded.uid);
    const existing = await ref.get();
    const previous = existing.data() ?? {};

    const requestedType = text(req.body?.user_type);
    const userType = USER_TYPES.has(requestedType)
      ? requestedType
      : text(previous.userType) || 'farmer';

    const data: Record<string, unknown> = {
      id: previous.id ?? Date.now(),
      firebaseUid: decoded.uid,
      name: text(req.body?.name) || previous.name || decoded.name || '',
      phone:
        text(req.body?.phone) || previous.phone || decoded.phone_number || '',
      userType,
      avatar: previous.avatar ?? null,
      bio: previous.bio ?? '',
      address: text(req.body?.address) || previous.address || '',
      latitude: coordinate(req.body?.latitude, previous.latitude),
      longitude: coordinate(req.body?.longitude, previous.longitude),
      verified: previous.verified ?? false,
      isActive: true,
      createdAt: previous.createdAt ?? now(),
      updatedAt: now(),
    };

    // Shop registration details must not be dropped: the app sends them on
    // sign-up and the profile screens read them back.
    const shopName = text(req.body?.shop_name);
    const commercialRegistration = text(req.body?.commercial_registration);
    const specialization = text(req.body?.specialization);
    if (shopName || commercialRegistration || specialization) {
      data.shopName = shopName || previous.shopName || '';
      data.commercialRegistration =
        commercialRegistration || previous.commercialRegistration || '';
      data.specialization = specialization || previous.specialization || '';
      data.shopActivities = Array.isArray(req.body?.shop_activities)
        ? req.body.shop_activities.map((item: unknown) => String(item))
        : previous.shopActivities ?? [];
    }

    await ref.set(data, { merge: true });
    ok(
      res,
      { id: data.id, firebase_uid: decoded.uid, user_type: userType },
      201,
    );
  }),
);

// The API credential is the Firebase ID token. The app exchanges it here so a
// revoked or invalid session is rejected before any user screen loads.
authRouter.post(
  '/token',
  asyncRoute(async (req, res) => {
    if (!tokenFrom(req)) return fail(res, 'توكن مفقود', 401);
    const decoded = await verify(req);
    if (!decoded) return fail(res, 'توكن غير صالح', 401);
    const snap = await db.collection('users').doc(decoded.uid).get();
    ok(res, {
      token: tokenFrom(req),
      user_type: snap.data()?.userType ?? null,
    });
  }),
);

authRouter.post(
  '/check',
  asyncRoute(async (req, res) => {
    if (!tokenFrom(req)) return fail(res, 'توكن مفقود', 401);
    const decoded = await verify(req);
    if (!decoded) return fail(res, 'توكن غير صالح', 401);
    ok(res, { ok: true });
  }),
);

authRouter.post(
  '/logout',
  asyncRoute(async (req, res) => {
    if (!tokenFrom(req)) return ok(res, { ok: true });
    const decoded = await verify(req);
    if (decoded) {
      await auth.revokeRefreshTokens(decoded.uid);
    }
    ok(res, { ok: true });
  }),
);
