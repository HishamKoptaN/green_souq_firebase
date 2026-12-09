import { onRequest } from 'firebase-functions/v2/https';
import cors from 'cors';
import express from 'express';
import { errorHandler, ok } from './utils/http';
import { profileRouter } from './routes/profile';
import { jobsRouter } from './routes/jobs';
import { productsRouter, productOrdersRouter } from './routes/products';
import { notificationsRouter } from './routes/notifications';
import { postsRouter, likesRouter } from './routes/posts';
import { shopSuggestionsRouter } from './routes/shopSuggestions';
import { shopsRouter } from './routes/shops';
import { salesEngineersRouter } from './routes/salesEngineers';
import { usersRouter } from './routes/users';
import { ratingsRouter } from './routes/ratings';
import { commentsRouter } from './routes/comments';
import { hidesRouter, reportsRouter } from './routes/moderation';
import { devicesRouter } from './routes/devices';
import { uploadsRouter } from './routes/uploads';
import { authRouter } from './routes/auth';

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

// Raw bytes go to the presigned upload slot before the JSON parser sees them.
app.use(
  '/user/upload',
  express.raw({ type: () => true, limit: '50mb' }),
  uploadsRouter,
);

app.get('/health', (_req, res) => ok(res, { ok: true }));
// The function is exported as `api`, so the public prefix is already
// https://<region>-<project>.cloudfunctions.net/api. Do not repeat it here.
app.use('/auth', authRouter);
app.use('/user/profile', profileRouter);
app.use('/user/jobs', jobsRouter);
app.use('/user/shops/suggestions', shopSuggestionsRouter);
app.use('/user/shops', shopsRouter);
app.use('/user/sales-engineers', salesEngineersRouter);
app.use('/user/users', usersRouter);
app.use('/user/ratings', ratingsRouter);
app.use('/user/cmnts', commentsRouter);
app.use('/user/reports', reportsRouter);
app.use('/user/hides', hidesRouter);
app.use('/user/devices', devicesRouter);
app.use('/user/posts', postsRouter);
app.use('/user/likes', likesRouter);
app.use('/user/products', productsRouter);
app.use('/user/product-orders', productOrdersRouter);
app.use('/user/notifications', notificationsRouter);
app.get('/user/get-apk-link', (_req, res) =>
  ok(res, {
    download_url: 'https://greensoouq.vercel.app/downloads/app-prod-release.apk',
  }),
);
app.use(errorHandler);

export const api = onRequest(
  { region: 'europe-west1', cors: true },
  app,
);
