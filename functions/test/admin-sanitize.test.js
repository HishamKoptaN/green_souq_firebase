const test = require('node:test');
const assert = require('node:assert/strict');
const { sanitizeBody } = require('../lib/routes/adminSchema.js');

test('drops fields outside per-resource allowlist', () => {
  const result = sanitizeBody('products', {
    name: 'سماد', seller_id: 1, __proto__: 'x', constructor: 'x', admin: true,
  }, true);
  assert.equal(result.name, 'سماد');
  assert.equal(result.admin, undefined);
  assert.equal(Object.hasOwn(result, 'constructor'), false);
});

test('rejects invalid strings and quantities', () => {
  assert.throws(() => sanitizeBody('products', { name: '' }, true));
  assert.throws(() => sanitizeBody('productOrders', { quantity: 0 }, true));
  assert.throws(() => sanitizeBody('productOrders', { quantity: 1.5 }, true));
});

test('requires product order links and seller when creating', () => {
  assert.throws(() => sanitizeBody('product-orders', { quantity: 1, product_id: 1 }, false));
  assert.throws(() => sanitizeBody('products', { name: 'x' }, false));
  assert.doesNotThrow(() => sanitizeBody('products', { name: 'x', seller_id: 1 }, false));
});

test('partial update accepts only valid supplied fields', () => {
  assert.doesNotThrow(() => sanitizeBody('products', {}, true));
  assert.doesNotThrow(() => sanitizeBody('product-orders', { status: 'accepted' }, true));
  assert.throws(() => sanitizeBody('product-orders', { status: 'deleted' }, true));
});
