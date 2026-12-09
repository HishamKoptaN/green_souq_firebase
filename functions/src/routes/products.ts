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
    const name = text(req.body?.name);
    if (!name) return fail(res, 'اسم المنتج مطلوب', 422);
    const id = numericId();
    await db.collection('products').doc(String(id)).set({
      id,
      sellerId: viewerNumericId(req.profile),
      sellerUid: req.uid,
      name,
      description: text(req.body?.description),
      createdAt: now(),
    });
    ok(res, { data: { id, seller_id: viewerNumericId(req.profile), name } }, 201);
  }),
);

productsRouter.post(
  '/:id/orders',
  asyncRoute(async (req, res) => {
    const productId = numberOr(req.params.id);
    const quantity = numberOr(req.body?.quantity);
    if (productId === null) return fail(res, 'المنتج غير موجود', 404);
    if (quantity === null || quantity < 1) {
      return fail(res, 'العدد مطلوب', 422);
    }

    const productSnap = await db.collection('products').doc(String(productId)).get();
    if (!productSnap.exists) return fail(res, 'المنتج غير موجود', 404);
    const product = productSnap.data()!;

    const id = numericId();
    await db.collection('productOrders').doc(String(id)).set({
      id,
      productId,
      userId: viewerNumericId(req.profile),
      userUid: req.uid,
      quantity,
      status: 'requested',
      createdAt: now(),
    });

    const seller = await findUserByNumericId(Number(product.sellerId ?? 0));
    const sellerUid = String(product.sellerUid ?? seller?.uid ?? '');
    if (sellerUid) {
      await notifyUser(
        sellerUid,
        { type: 'product_order', productId, orderId: id, quantity },
        'طلب عدد جديد',
        `تم طلب ${quantity} من ${product.name}`,
      );
    }

    ok(res, { data: { id, quantity, status: 'requested' } }, 201);
  }),
);

productOrdersRouter.get(
  '/',
  asyncRoute(async (req, res) => {
    const productId = numberOr(req.query.product_id);
    if (productId === null) return ok(res, { data: [] });
    const snap = await db
      .collection('productOrders')
      .where('productId', '==', productId)
      .limit(100)
      .get();
    ok(res, { data: snap.docs.map((doc) => mapOrder(doc.data(), doc.id)) });
  }),
);

productOrdersRouter.post(
  '/:id/status',
  asyncRoute(async (req, res) => {
    const orderId = numberOr(req.params.id);
    const status = text(req.body?.status);
    if (orderId === null) return fail(res, 'الطلب غير موجود', 404);
    if (!STATUSES.includes(status)) return fail(res, 'حالة غير صالحة', 422);

    const ref = db.collection('productOrders').doc(String(orderId));
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'الطلب غير موجود', 404);
    const order = snap.data()!;

    const product = (
      await db.collection('products').doc(String(order.productId ?? '')).get()
    ).data();
    const sellerUid = String(product?.sellerUid ?? '');
    if (sellerUid && sellerUid !== req.uid) {
      return fail(res, 'غير مسموح', 403);
    }

    await ref.set(
      { status, reason: text(req.body?.reason), updatedAt: now() },
      { merge: true },
    );

    const buyerUid = String(order.userUid ?? '');
    if (buyerUid) {
      await notifyUser(
        buyerUid,
        {
          type: 'product_order_status',
          productId: order.productId,
          orderId,
          quantity: order.quantity,
          status,
          reason: text(req.body?.reason),
        },
        'تحديث حالة طلبك',
        `${product?.name ?? 'منتج'} — ${status}`,
      );
    }

    ok(res, { data: { id: orderId, status } });
  }),
);
