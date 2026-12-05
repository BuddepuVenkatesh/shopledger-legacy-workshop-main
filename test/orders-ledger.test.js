const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const mixedDateDb = {
  orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' }
  ]
};

test('CURRENT BEHAVIOUR: order history sorts mixed DD/MM/YYYY dates newest first', () => {
  assert.deepEqual(orders.list(mixedDateDb).map((order) => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: date picker from/to filters include the selected dates', () => {
  assert.deepEqual(
    orders.list(mixedDateDb, { from: '2022-01-01' }).map((order) => order.id),
    [1008, 1004]
  );
  assert.deepEqual(
    orders.list(mixedDateDb, { to: '2022-01-30' }).map((order) => order.id),
    [1004, 1001]
  );
  assert.deepEqual(
    orders.list(mixedDateDb, { from: '2022-01-01', to: '2022-01-30' }).map((order) => order.id),
    [1004]
  );
});

test('CURRENT BEHAVIOUR: normalizeDateKey validates and normalizes both supported formats', () => {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-01-30'), '2022-01-30');
  assert.equal(dates.normalizeDateKey('31/02/2022'), '');
  assert.equal(dates.normalizeDateKey(''), '');
});

function makeCustomerDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

for (const [label, amount] of [['numeric 500', 500], ['JSON string "500"', '500']]) {
  test(`CURRENT BEHAVIOUR: ${label} settlement updates Meera's balance`, () => {
    const db = makeCustomerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'test settlement');

    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
    assert.match(result.settlement.date, /^\d{2}\/\d{2}\/\d{4}$/);
    assert.equal(db.settlements.length, 1);
    assert.equal(db.nextSettlementId, 502);
  });
}

for (const [label, amount] of [['zero', 0], ['negative', -500], ['non-numeric', 'not-a-number']]) {
  test(`CURRENT BEHAVIOUR: ${label} settlement amount is rejected without mutation`, () => {
    const db = makeCustomerDb();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'invalid test');

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.deepEqual(db, before);
  });
}

test('Correct behaviour: ISO date range returns the inclusive chronological matches', () => {
  assert.deepEqual(
    orders.list(mixedDateDb, { from: '2022-01-01', to: '2022-01-30' }).map((order) => order.id),
    [1004]
  );
});

test('Correct behaviour: JSON string settlement is numeric and leaves Meera ₹732.01 due', () => {
  const db = makeCustomerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'correct behaviour check');

  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});
