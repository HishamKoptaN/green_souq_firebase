import { Router } from 'express';
import { asyncRoute, ok } from '../utils/http';
import { db, toMillis } from '../utils/db';
import { metaOf, numberOr, slicePage, text } from '../utils/format';

export const jobsRouter = Router();

const PER_PAGE = 10;

const mapJob = (id: string, d: FirebaseFirestore.DocumentData) => ({
  id: String(d.id ?? id),
  title: d.title ?? '',
  description: d.description ?? '',
  location: d.location ?? '',
  companyName: d.companyName ?? '',
  status: d.status ?? 'open',
});

jobsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const page = numberOr(req.query.page, 1) ?? 1;
    const search = text(req.query.query).toLowerCase();
    const snap = await db.collection('jobs').limit(200).get();

    let docs = snap.docs;
    if (search) {
      docs = docs.filter((doc) =>
        [doc.data().title, doc.data().companyName, doc.data().location].some(
          (value) => String(value ?? '').toLowerCase().includes(search),
        ),
      );
    }
    docs.sort(
      (a, b) => toMillis(b.data().createdAt) - toMillis(a.data().createdAt),
    );

    ok(res, {
      data: slicePage(docs, page, PER_PAGE).map((doc) =>
        mapJob(doc.id, doc.data()),
      ),
      meta: metaOf(docs.length, page, PER_PAGE),
    });
  }),
);
