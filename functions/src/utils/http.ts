import { Request, Response, NextFunction } from 'express';

export const ok = (res: Response, data: unknown, code = 200) =>
  res.status(code).json(data);

export const fail = (res: Response, message: string, code = 400) =>
  res.status(code).json({ message });

export const asyncRoute =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  console.error(err);
  fail(res, err.message || 'حدث خطأ ما', 500);
};
