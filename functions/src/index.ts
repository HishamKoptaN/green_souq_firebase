import { onRequest } from 'firebase-functions/v2/https';
import cors from 'cors';
import express from 'express';
import { errorHandler, ok } from './utils/http';
import { profileRouter } from './routes/profile';
import { jobsRouter } from './routes/jobs';
import { productsRouter } from './routes/products';
import { notificationsRouter } from './routes/notifications';
import { postsRouter } from './routes/posts';
import { shopSuggestionsRouter } from './routes/shopSuggestions';
import { authRouter } from './routes/auth';
import { feedbackRouter } from './routes/feedback';
import { devicesRouter } from './routes/devices';
import { adminRouter } from './routes/admin';
import { adminAuthRouter } from './routes/adminAuth';

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());
app.get('/health', (_req, res) => ok(res, { ok: true }));
app.use('/api/auth', authRouter);
app.use('/api/user/profile', profileRouter);
app.use('/api/user/jobs', jobsRouter);
app.use('/api/user/products', productsRouter);
app.use('/api/user/product-orders', productsRouter);
app.use('/api/user/notifications', notificationsRouter);
app.use('/api/user/posts', postsRouter);
app.use('/api/user/shops/suggestions', shopSuggestionsRouter);
app.use('/api/user/feedback', feedbackRouter);
app.use('/api/user/devices', devicesRouter);
app.use('/api/admin', adminAuthRouter);
app.use('/api/admin', adminRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/user/profile', profileRouter);
app.use('/api/v1/user/posts', postsRouter);
app.use('/api/v1/user/products', productsRouter);
app.use('/api/v1/user/product-orders', productsRouter);
app.use('/api/v1/user/notifications', notificationsRouter);
app.use('/api/v1/user/jobs', jobsRouter);
app.use('/api/v1/user/devices', devicesRouter);
app.use('/api/v1/user/feedback', feedbackRouter);
app.use('/api/v1/user/shops/suggestions', shopSuggestionsRouter);
app.use('/api/v1/admin', adminAuthRouter);
app.use('/api/v1/admin', adminRouter);
app.use(errorHandler);

export const api = onRequest(
  { region: 'europe-west1', cors: true },
  app,
);
