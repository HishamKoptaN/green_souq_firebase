import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { notifyUser } from '../utils/notify';

export const jobAlertsRouter = Router();
jobAlertsRouter.use(requireAuth);

jobAlertsRouter.get('/', asyncRoute(async (req, res) => {
  const snap = await db.collection('jobAlerts').where('userId', '==', req.uid).get();
  ok(res, snap.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
}));

jobAlertsRouter.post('/', asyncRoute(async (req, res) => {
  const specialization = String(req.body?.specialization ?? '').trim();
  if (!specialization) return fail(res, 'التخصص مطلوب', 422);
  const ref = await db.collection('jobAlerts').add({
    userId: req.uid,
    specialization,
    isActive: req.body?.is_active ?? true,
    createdAt: now(),
  });
  ok(res, { id: ref.id, specialization }, 201);
}));

jobAlertsRouter.put('/:id', asyncRoute(async (req, res) => {
  const ref = db.collection('jobAlerts').doc(req.params.id);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.userId !== req.uid) return fail(res, 'غير موجود', 404);
  const patch: Record<string, unknown> = {};
  if (req.body?.specialization !== undefined) patch.specialization = String(req.body.specialization).trim();
  if (req.body?.is_active !== undefined) patch.isActive = Boolean(req.body.is_active);
  await ref.update(patch);
  ok(res, { id: ref.id, ...(await ref.get()).data() });
}));

jobAlertsRouter.delete('/:id', asyncRoute(async (req, res) => {
  const ref = db.collection('jobAlerts').doc(req.params.id);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.userId !== req.uid) return fail(res, 'غير موجود', 404);
  await ref.delete();
  ok(res, { ok: true });
}));

const matches = (jobText: string, specialization: string) => {
  const haystack = jobText.toLowerCase();
  const terms = specialization.toLowerCase().split(/[،,\s]+/).filter(Boolean);
  return terms.some((term) => haystack.includes(term));
};

export const notifyOnJobCreated = async (jobId: string, job: Record<string, unknown>) => {
  const snap = await db.collection('jobAlerts').where('isActive', '==', true).get();
  const haystack = [
    job.title, job.description, job.company_name, job.companyName, job.location,
  ].map((v) => String(v ?? '')).join(' ');
  await Promise.all(
    snap.docs
      .map((doc): FirebaseFirestore.DocumentData & { id: string } => ({ id: doc.id, ...doc.data() }))
      .filter((alert) => matches(haystack, String(alert.specialization ?? '')))
      .map((alert) =>
        notifyUser(
          String(alert.userId),
          { type: 'job_alert', jobId },
          'فرصة عمل جديدة في تخصصك',
          String(job.title ?? ''),
        ),
      ),
  );
};
