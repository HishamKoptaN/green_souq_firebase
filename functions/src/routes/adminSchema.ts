export const resourceKey = (resource: string) => {
  if (resource === 'product-orders') return 'productOrders';
  if (resource === 'support-tickets') return 'supportTickets';
  if (resource === 'tickets') return 'supportTickets';
  if (resource === 'productOrders') return 'productOrders';
  return resource;
};

const FIELDS: Record<string, Set<string>> = {
  products: new Set(['id', 'seller_id', 'sellerId', 'sellerUid', 'name', 'description']),
  productOrders: new Set(['id', 'product_id', 'productId', 'user_id', 'userId', 'quantity', 'status', 'reason']),
  jobs: new Set(['id', 'title', 'description', 'location', 'company_name', 'companyName', 'contact_phone', 'contactPhone', 'contact_email', 'contactEmail', 'status']),
  supportTickets: new Set(['id', 'subject', 'type', 'description', 'status', 'userId']),
  shops: new Set(['id', 'name', 'phone', 'address', 'latitude', 'longitude', 'user_type', 'userType', 'verified', 'is_active']),
  tickets: new Set(['id', 'subject', 'type', 'description', 'status', 'userId']),
  complaints: new Set(['id', 'title', 'description', 'status', 'userId']),
  reports: new Set(['id', 'post_id', 'postId', 'reason', 'status', 'userId']),
  ratings: new Set(['id', 'evaluatorId', 'evaluator_id', 'rateableType', 'rateable_type', 'rateableId', 'rateable_id', 'rating', 'comment', 'createdAt']),
  suggestions: new Set(['id', 'title', 'description', 'status', 'userId']),
  notifications: new Set(['id', 'title', 'body', 'type', 'userId', 'isRead']),
};

const REQUIRED: Record<string, string[]> = {
  products: ['name'],
  productOrders: ['quantity'],
  jobs: ['title', 'description'],
  shops: ['name'],
  supportTickets: ['subject', 'description'],
  complaints: ['title', 'description'],
  reports: ['reason'],
  ratings: ['rating'],
  suggestions: ['title', 'description'],
  notifications: ['title'],
};

const STRING_MAX = 1000;
const validString = (value: unknown, max = STRING_MAX) =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

export const sanitizeBody = (
  resource: string,
  body: unknown,
  partial: boolean,
): Record<string, unknown> => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('بيانات غير صالحة');
  }
  const key = resourceKey(resource);
  const allowed = FIELDS[key];
  if (!allowed) throw new Error('مورد غير صالح');
  const output: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(body)) {
    if (!allowed.has(field)) continue;
    if (field === '__proto__' || field === 'constructor' || field === 'prototype') continue;
    output[field] = value;
  }

  for (const field of ['name', 'title', 'description', 'body']) {
    const value = output[field];
    if (value !== undefined && (typeof value !== 'string' || value.length > STRING_MAX)) {
      throw new Error(`حقل غير صالح: ${field}`);
    }
  }
  if (output.name !== undefined && !validString(output.name, 255)) throw new Error('الاسم غير صالح');
  if (output.title !== undefined && !validString(output.title, 255)) throw new Error('العنوان غير صالح');
  if (output.description !== undefined && typeof output.description !== 'string') throw new Error('الوصف غير صالح');
  if (output.quantity !== undefined &&
      (!Number.isInteger(Number(output.quantity)) || Number(output.quantity) < 1)) {
    throw new Error('العدد غير صالح');
  }
  if (output.status !== undefined) {
    const valid = key === 'productOrders'
      ? ['requested', 'accepted', 'fulfilled', 'rejected']
      : ['open', 'closed', 'new', 'pending', 'reviewed'];
    if (typeof output.status !== 'string' || !valid.includes(output.status)) throw new Error('الحالة غير صالحة');
  }

  if (!partial) {
    for (const field of REQUIRED[key] ?? []) {
      const value = output[field];
      if (value === undefined || value === null || value === '') throw new Error(`الحقل مطلوب: ${field}`);
    }
    if (key === 'products') {
      if (output.seller_id === undefined && output.sellerId === undefined) {
        throw new Error('الحقل مطلوب: seller_id');
      }
    }
    if (key === 'productOrders') {
      if (output.product_id === undefined && output.productId === undefined) {
        throw new Error('الحقل مطلوب: product_id');
      }
      if (output.user_id === undefined && output.userId === undefined) {
        throw new Error('الحقل مطلوب: user_id');
      }
    }
  }
  return output;
};
