import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { only } from '../middleware/roles';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { notifyUser } from '../utils/notify';

export const productsRouter = Router();
productsRouter.use(requireAuth);

const mapProduct = (id: string, d: FirebaseFirestore.DocumentData) => ({
  id: (d.id ?? Number(id)) || 0,
  seller_id: d.sellerId,
  name: d.name,
  description: d.description ?? '',
});

productsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const sellerId = Number(req.query.user_id ?? 0);
    const snap = await db
      .collection('products')
      .where('sellerId', '==', sellerId)
      .orderBy('createdAt', 'desc')
      .get();
    ok(res, { data: snap.docs.map((doc) => mapProduct(doc.id, doc.data())) });
  }),
);

productsRouter.post(
  '/',
  only('salesEngineer'),
  asyncRoute(async (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    if (!name) return fail(res, 'اسم المنتج مطلوب', 422);
    const productId = Date.now();
    await db.collection('products').doc(String(productId)).set({
      id: productId,
      sellerId: Number(req.profile?.id ?? 0),
      sellerUid: req.uid,
      name,
      description: req.body.description ?? '',
      createdAt: now(),
    });
    ok(res, { data: { id: productId, name } }, 201);
  }),
);

productsRouter.post(
  '/:id/orders',
  asyncRoute(async (req, res) => {
    const quantity = Number(req.body?.quantity ?? 0);
    if (!Number.isInteger(quantity) || quantity < 1) {
      return fail(res, 'العدد مطلوب', 422);
    }
    const productSnap = await db.collection('products').doc(req.params.id).get();
    if (!productSnap.exists) return fail(res, 'المنتج غير موجود', 404);
    const product = productSnap.data()!;
    const orderRef = db.collection('productOrders').doc();
    await orderRef.set({
      productId: req.params.id,
      userId: req.uid,
      quantity,
      status: 'requested',
      createdAt: now(),
    });
    await notifyUser(
      product.sellerUid ?? product.sellerId,
      {
        type: 'product_order',
        productId: req.params.id,
        orderId: orderRef.id,
        quantity,
      },
      'طلب عدد جديد',
      `تم طلب ${quantity} من ${product.name}`,
    );
    ok(res, { data: { id: orderRef.id, quantity, status: 'requested' } }, 201);
  }),
);

