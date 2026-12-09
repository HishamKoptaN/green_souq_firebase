import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { only } from '../middleware/roles';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { findUserByNumericId, numberOr, numericId, text, viewerNumericId } from '../utils/format';
import { notifyUser } from '../utils/notify';

export const productsRouter = Router();
productsRouter.use(requireAuth);

export const productOrdersRouter = Router();
productOrdersRouter.use(requireAuth);

const STATUSES = ['requested', 'accepted', 'fulfilled', 'rejected'];

const mapProduct = (d: FirebaseFirestore.DocumentData, id: string) => ({
  id: Number(d.id ?? id) || 0,
  seller_id: Number(d.sellerId ?? 0) || 0,
  name: d.name ?? '',
  description: d.description ?? '',
});

const mapOrder = (d: FirebaseFirestore.DocumentData, id: string) => ({
  id: Number(d.id ?? id) || 0,
  product_id: Number(d.productId ?? 0) || 0,
  user_id: Number(d.userId ?? 0) || 0,
  quantity: Number(d.quantity ?? 0),
  status: d.status ?? 'requested',
});

productsRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const sellerId = numberOr(req.query.user_id);
    if (sellerId === null) return ok(res, { data: [] });
    const snap = await db
      .collection('products')
      .where('sellerId', '==', sellerId)
      .limit(100)
      .get();
    ok(res, { data: snap.docs.map((doc) => mapProduct(doc.data(), doc.id)) });
  }),
);

productsRouter.post(
  '/',
  only('salesEngineer'),
  asyncRoute(async (req, res) => {
    const name = String(req.body?.name ?? '').trim();
    if (!name) return fail(res, 'اسم المنتج مطلوب', 422);
    const id = db.collection('products').doc().id;
    await db.collection('products').doc(id).set({
      id: Number(id) || Date.now(),
      sellerId: req.uid,
      name,
      description: req.body.description ?? '',
      createdAt: now(),
    });
    ok(res, { data: { id: Number(id) || Date.now(), name } }, 201);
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
      product.sellerId,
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

productsRouter.post(
  '/product-orders/:id/status',
  asyncRoute(async (req, res) => {
    const status = String(req.body?.status ?? '');
    if (!['requested', 'accepted', 'fulfilled', 'rejected'].includes(status)) {
      return fail(res, 'حالة غير صالحة', 422);
    }
    const ref = db.collection('productOrders').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'الطلب غير موجود', 404);
    const order = snap.data()!;
    const product = (
      await db.collection('products').doc(String(order.productId)).get()
    ).data();
    if (String(product?.sellerId) !== req.uid) {
      return fail(res, 'غير مسموح', 403);
    }
    await ref.update({ status, reason: req.body?.reason ?? null, updatedAt: now() });
    await notifyUser(
      order.userId,
      {
        type: 'product_order_status',
        productId: order.productId,
        orderId: req.params.id,
        quantity: order.quantity,
        status,
        reason: req.body?.reason ?? '',
      },
      'تحديث حالة طلبك',
      `${product?.name ?? 'منتج'} — ${status}`,
    );
    ok(res, { data: { id: req.params.id, status } });
  }),
);
