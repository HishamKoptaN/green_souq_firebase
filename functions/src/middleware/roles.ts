import { Request, Response, NextFunction } from 'express';
import { fail } from '../utils/http';

export const only = (...types: string[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    const type = req.profile?.userType;
    if (!type || !types.includes(type)) {
      return fail(res, 'غير مسموح لك بهذا الإجراء', 403);
    }
    next();
  };
