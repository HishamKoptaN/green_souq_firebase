import { Router } from 'express';
import { asyncRoute, ok } from '../utils/http';
import { db } from '../utils/db';

export const jobsRouter = Router();

jobsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    let query: FirebaseFirestore.Query = db
      .collection('jobs')
      .where('status', '==', 'open');
    const search = String(req.query.query ?? '').trim().toLowerCase();
    const snap = await query.orderBy('createdAt', 'desc').limit(50).get();
    let jobs = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    if (search) {
      jobs = jobs.filter((job: any) =>
        [job.title, job.companyName, job.location].some((v) =>
          String(v ?? '').toLowerCase().includes(search),
        ),
      );
    }
    ok(res, jobs);
  }),
);
