const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function checkFigures(order, expectedTotals, expectedRows) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const { rows, ...totals } = invoice.computeInvoiceFigures(order);
  assert.deepEqual(totals, expectedTotals);
  const { subtotal, discount, tax, cgst, sgst, total } = checkout;
  assert.deepEqual(totals, { subtotal, discount, tax, cgst, sgst, total });
  assert.deepEqual(rows.map(({ hsn, gstPercent, line, lineTax, discount }) =>
    ({ hsn, gstPercent, line, lineTax, discount })), expectedRows);
}

const mixedItems = [
  { name: 'Rice', price: 300, qty: 2, hsn: '1006', gstRate: 0.05 },
  { name: 'Ghee', price: 400, qty: 1, hsn: '0405', gstRate: 0.12 }
];

test('CURRENT BEHAVIOUR: #1001 uses 5% and 12% GST without a coupon', () => {
  checkFigures({ id: 1001, items: mixedItems, coupon: '' },
    { subtotal: 1000, discount: 0, tax: 78, cgst: 39, sgst: 39, total: 1078 },
    [
      { hsn: '1006', gstPercent: 5, line: 600, lineTax: 30, discount: 0 },
      { hsn: '0405', gstPercent: 12, line: 400, lineTax: 48, discount: 0 }
    ]);
});

test('CURRENT BEHAVIOUR: #1002 applies SAVE10 before GST', () => {
  checkFigures({ id: 1002, items: mixedItems, coupon: 'SAVE10' },
    { subtotal: 1000, discount: 100, tax: 70.2, cgst: 35.1, sgst: 35.1, total: 970.2 },
    [
      { hsn: '1006', gstPercent: 5, line: 600, lineTax: 27, discount: 60 },
      { hsn: '0405', gstPercent: 12, line: 400, lineTax: 43.2, discount: 40 }
    ]);
});

test('CURRENT BEHAVIOUR: #1004 caps SAVE10 at 150 before GST', () => {
  const items = mixedItems.map(item => ({ ...item, price: 1120 / item.qty }));
  checkFigures({ id: 1004, items, coupon: 'SAVE10' },
    { subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65 },
    [
      { hsn: '1006', gstPercent: 5, line: 1120, lineTax: 52.25, discount: 75 },
      { hsn: '0405', gstPercent: 12, line: 1120, lineTax: 125.4, discount: 75 }
    ]);
});

test('CURRENT BEHAVIOUR: #1008 uses 18% GST without a coupon', () => {
  const items = [
    { name: 'Tea', price: 100, qty: 2, hsn: '0902', gstRate: 0.18 },
    { name: 'Coffee', price: 100, qty: 1, hsn: '0901', gstRate: 0.18 }
  ];
  checkFigures({ id: 1008, items, coupon: '' },
    { subtotal: 300, discount: 0, tax: 54, cgst: 27, sgst: 27, total: 354 },
    [
      { hsn: '0902', gstPercent: 18, line: 200, lineTax: 36, discount: 0 },
      { hsn: '0901', gstPercent: 18, line: 100, lineTax: 18, discount: 0 }
    ]);
});

test('renders capped SAVE10 and per-line GST exactly as charged at checkout', () => {
  const items = mixedItems.map(item => ({ ...item, price: 1120 / item.qty }));
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const html = invoice.render({ id: 1004, items, coupon, total: checkout.total });

  assert.ok(html.includes('Gross Subtotal</td><td class="r">₹2240.00'));
  assert.ok(html.includes('Coupon Discount (SAVE10)</td><td class="r" style="color:#16a34a">-₹150.00'));
  assert.ok(html.includes('CGST + SGST (Total GST)</td><td class="r">₹177.65'));
  assert.ok(html.includes('Invoice Total</td><td class="r">₹2267.65'));
  assert.match(html, /1006<\/td>.*5%<\/td><td class="r">₹52\.25<\/td>/);
  assert.match(html, /0405<\/td>.*12%<\/td><td class="r">₹125\.40<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
