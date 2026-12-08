import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { asyncRoute, ok, fail } from '../utils/http';
import { db, now } from '../utils/db';
import { notifyUser } from '../utils/notify';

export const productOrdersRouter = Router();
productOrdersRouter.use(requireAuth);

const mapOrder = (id: string, d: FirebaseFirestore.DocumentData) => ({
  id: d.id ?? id,
  product_id: d.productId,
  user_id: d.userId,
  quantity: d.quantity ?? 0,
  status: d.status ?? 'requested',
  reason: d.reason ?? '',
});

productOrdersRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const productId = String(req.query.product_id ?? '');
    let query: FirebaseFirestore.Query = db.collection('productOrders');
    if (productId) query = query.where('productId', '==', productId);
    const snap = await query.orderBy('createdAt', 'desc').get();
    ok(res, { data: snap.docs.map((doc) => mapOrder(doc.id, doc.data())) });
  }),
);

productOrdersRouter.post(
  '/:id/status',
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
    if (String(product?.sellerUid ?? product?.sellerId) !== req.uid) {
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
