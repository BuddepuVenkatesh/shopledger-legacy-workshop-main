const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'order #1001, mixed 5% and 12% GST, no coupon',
    coupon: '',
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: 0.05, price: 640, qty: 1 },
      { id: 6, name: 'Ghee', sku: 'DRY-001', hsn: '0405', gstRate: 0.12, price: 450, qty: 1 }
    ],
    expected: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      rows: [
        { gstPercent: 5, discount: 0, taxable: 640, lineTax: 32 },
        { gstPercent: 12, discount: 0, taxable: 450, lineTax: 54 }
      ]
    }
  },
  {
    name: 'order #1002, SAVE10 coupon',
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: 0.05, price: 640, qty: 1 },
      { id: 4, name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', gstRate: 0.05, price: 190, qty: 2 }
    ],
    expected: {
      subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
      rows: [
        { gstPercent: 5, discount: 64, taxable: 576, lineTax: 28.8 },
        { gstPercent: 5, discount: 38, taxable: 342, lineTax: 17.1 }
      ]
    }
  },
  {
    name: 'order #1004, SAVE10 capped at ₹150',
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', gstRate: 0.05, price: 1120, qty: 2 }
    ],
    expected: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [
        { gstPercent: 5, discount: 150, taxable: 2090, lineTax: 104.5 }
      ]
    }
  },
  {
    name: 'order #1008, all 18% GST, no coupon',
    coupon: '',
    items: [
      { id: 8, name: 'Tea', sku: 'BEV-001', hsn: '0902', gstRate: 0.18, price: 140, qty: 1 },
      { id: 12, name: 'Sherbet', sku: 'BEV-003', hsn: '2106', gstRate: 0.18, price: 180, qty: 2 }
    ],
    expected: {
      subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
      rows: [
        { gstPercent: 18, discount: 0, taxable: 140, lineTax: 25.2 },
        { gstPercent: 18, discount: 0, taxable: 360, lineTax: 64.8 }
      ]
    }
  }
];

for (const scenario of cases) {
  test(`CURRENT BEHAVIOUR: ${scenario.name}`, () => {
    const checkout = pricing.computeTotals(scenario.items, scenario.coupon);
    const figures = invoice.computeInvoiceFigures({ items: scenario.items, coupon: scenario.coupon });
    const expectedTotals = (({ subtotal, discount, tax, cgst, sgst, total }) => ({
      subtotal, discount, tax, cgst, sgst, total
    }))(scenario.expected);

    assert.deepEqual({
      subtotal: figures.subtotal,
      discount: figures.discount,
      tax: figures.tax,
      cgst: figures.cgst,
      sgst: figures.sgst,
      total: figures.total
    }, expectedTotals);
    assert.deepEqual(figures.rows.map(({ gstPercent, discount, taxable, lineTax }) => ({
      gstPercent, discount, taxable, lineTax
    })), scenario.expected.rows);

    assert.deepEqual({
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    }, expectedTotals);
  });
}

test('Invoice GST and total match checkout for all four modeled orders', () => {
  for (const scenario of cases) {
    const checkout = pricing.computeTotals(scenario.items, scenario.coupon);
    const figures = invoice.computeInvoiceFigures({ items: scenario.items, coupon: scenario.coupon });

    assert.deepEqual({
      subtotal: figures.subtotal,
      discount: figures.discount,
      tax: figures.tax,
      cgst: figures.cgst,
      sgst: figures.sgst,
      total: figures.total
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    }, scenario.name);

    assert.deepEqual(figures.rows.map((row) => ({
      gstPercent: row.gstPercent,
      gross: row.line,
      discount: row.discount,
      taxable: row.taxable,
      tax: row.lineTax
    })), checkout.lines.map((line) => ({
      gstPercent: line.gstPercent,
      gross: line.gross,
      discount: line.discount,
      taxable: line.taxable,
      tax: line.tax
    })), scenario.name);
  }
});

test('Invoice matches checkout subtotal rounding for fractional line values', () => {
  const items = [
    { id: 1, name: 'First Rice Line', sku: 'GRN-001', hsn: '1006', gstRate: 0.05, price: 10.005, qty: 1 },
    { id: 2, name: 'Second Rice Line', sku: 'GRN-002', hsn: '1006', gstRate: 0.05, price: 10.005, qty: 1 }
  ];
  const checkout = pricing.computeTotals(items, '');
  const figures = invoice.computeInvoiceFigures({ items, coupon: '' });

  assert.equal(checkout.subtotal, 20.01);
  assert.equal(checkout.tax, 1);
  assert.equal(checkout.total, 21.01);
  assert.deepEqual({
    subtotal: figures.subtotal,
    tax: figures.tax,
    total: figures.total
  }, {
    subtotal: checkout.subtotal,
    tax: checkout.tax,
    total: checkout.total
  });
});
