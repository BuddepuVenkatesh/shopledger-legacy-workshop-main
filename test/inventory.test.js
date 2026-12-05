const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 11,
    sku: 'SPC-001',
    name: 'Byadgi Chilli Powder 500g',
    hsn: '0904',
    price: 220,
    stock,
    reserved
  };
}

function routeOrderItem(p, qty) {
  // Same fields assembled by routes/orders.js; there is no productId field.
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    hsn: p.hsn,
    price: p.price,
    qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check accepts qty 1 when sellable stock is 1', () => {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [routeOrderItem(p, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [routeOrderItem(p, 2)]), {
    ok: false,
    msg: 'Byadgi Chilli Powder 500g is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts a direct qty 0 request', () => {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [routeOrderItem(p, 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock 4 reserved 3 allows one and rejects two', () => {
  const p = product(4, 3);
  assert.deepEqual(inventory.check([p], [routeOrderItem(p, 1)]), { ok: true });
  assert.equal(inventory.check([p], [routeOrderItem(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: reserve then cancel a pending order restores physical stock only', () => {
  const p = product(4, 3);
  const item = routeOrderItem(p, 1);
  const db = {
    products: [p],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 220,
      items: [item]
    }]
  };
  const before = { stock: p.stock, reserved: p.reserved };

  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 1007, 'characterization test');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
});

test('CURRENT BEHAVIOUR: cancelling the same order twice does not release stock twice', () => {
  const p = product(4, 3);
  const item = routeOrderItem(p, 1);
  const db = {
    products: [p],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'cash', items: [item] }]
  };

  inventory.reserve(db.products, [item]);
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
  assert.deepEqual(orders.cancel(db, 1007), {
    ok: false,
    error: 'Order #1007 is already cancelled'
  });
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});

test('Correct behaviour: exactly the sellable quantity can be sold and no more', () => {
  const p = product(4, 3);
  const exactQuantity = routeOrderItem(p, 1);
  const excessQuantity = routeOrderItem(p, 2);

  assert.equal(inventory.check([p], [exactQuantity]).ok, true);
  assert.equal(inventory.check([p], [excessQuantity]).ok, false);
  inventory.reserve([p], [exactQuantity]);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });
});

test('Correct behaviour: cancelling returns a pending order quantity exactly once', () => {
  const p = product(4, 3);
  const item = routeOrderItem(p, 1);
  const db = {
    products: [p],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'cash', items: [item] }]
  };

  inventory.reserve(db.products, [item]);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});
