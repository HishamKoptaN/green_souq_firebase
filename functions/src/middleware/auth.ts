import { Request, Response, NextFunction } from 'express';
import { auth, db } from '../utils/admin';
import { fail } from '../utils/http';

declare global {
  namespace Express {
    interface Request {
      uid?: string;
      user?: admin.auth.DecodedIdToken;
      profile?: FirebaseFirestore.DocumentData;
    }
  }
}
import type * as admin from 'firebase-admin';

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return fail(res, 'غير مصرح بالدخول', 401);
  try {
    req.user = await auth.verifyIdToken(token);
    req.uid = req.user.uid;
    const snap = await db.collection('users').doc(req.uid).get();
    req.profile = snap.data() ?? { uid: req.uid, userType: 'farmer' };
    next();
  } catch {
    fail(res, 'توكن غير صالح', 401);
  }
};
