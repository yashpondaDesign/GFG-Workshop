var express = require('express');
var store = require('../lib/store');
var inventory = require('../lib/inventory');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

var router = express.Router();

router.get('/orders', function (req, res) {
  var db = store.read();
  var filters = {
    status: req.query.status || 'all',
    search: req.query.search || '',
    from: req.query.from || '',
    to: req.query.to || ''
  };
  res.json(orders.list(db, filters));
});

router.get('/orders/:id', function (req, res) {
  var db = store.read();
  var o = orders.get(db, req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  res.json(o);
});

router.post('/orders', function (req, res) {
  var db = store.read();
  var body = req.body || {};
  var items = [];
  var quantitiesByProduct = {};

  if (!Array.isArray(body.items) || !body.items.length) {
    return res.status(400).json({ error: 'Pick at least one item to place an order' });
  }

  for (var i = 0; i < body.items.length; i++) {
    var submitted = body.items[i] || {};
    var p = inventory.find(db.products, submitted.id);
    if (!p) {
      return res.status(400).json({ error: 'Unknown product ID ' + body.items[i].id });
    }
    var q = Number(submitted.qty);
    if (!Number.isSafeInteger(q) || q < 1) {
      return res.status(400).json({ error: 'Quantity must be a positive whole number' });
    }

    // Note: hsn is stored on line items; tax slab is resolved via lib/tax.js
    items.push({
      id: p.id,
      sku: p.sku,
      name: p.name,
      hsn: p.hsn,
      price: p.price,
      qty: q
    });
    var productKey = String(p.id);
    quantitiesByProduct[productKey] = (quantitiesByProduct[productKey] || 0) + q;
  }

  items = items.filter(function (item, index) {
    for (var previous = 0; previous < index; previous++) {
      if (String(items[previous].id) === String(item.id)) return false;
    }
    item.qty = quantitiesByProduct[String(item.id)];
    return true;
  });

  var stock = inventory.check(db.products, items);
  if (!stock.ok) {
    return res.status(409).json({ error: stock.msg });
  }

  var sub = pricing.subtotal(items);
  var rawCoupon = coupons.normalizeCode(body.coupon);
  if (rawCoupon) {
    var checkCoupon = coupons.validate(rawCoupon, sub);
    if (!checkCoupon.valid) {
      return res.status(400).json({ error: checkCoupon.error });
    }
  }

  var totals = pricing.computeTotals(items, rawCoupon);
  var paymentMode = (body.paymentMode || 'cash').toLowerCase();
  if (paymentMode !== 'cash' && paymentMode !== 'card' && paymentMode !== 'upi' && paymentMode !== 'khata') {
    return res.status(400).json({ error: 'Unsupported payment mode' });
  }
  var customerName = (body.customer || '').trim() || 'Walk-in';
  var customerId = body.customerId ? Number(body.customerId) : null;

  if (body.customerId != null && (!Number.isSafeInteger(customerId) || customerId < 1)) {
    return res.status(400).json({ error: 'Invalid customer ID' });
  }
  if (customerId) {
    var custObj = ledger.findCustomer(db, customerId);
    if (!custObj) return res.status(400).json({ error: 'Customer account not found' });
    customerName = custObj.name;
  }

  if (paymentMode === 'khata') {
    if (!customerId) {
      return res.status(400).json({ error: 'Select a registered Khata customer account for credit billing' });
    }
    var khataRes = ledger.chargeOrderToKhata(db, customerId, totals.total);
    if (!khataRes.ok) {
      return res.status(409).json({ error: khataRes.error });
    }
  }

  inventory.reserve(db.products, items);

  var order = orders.add(db, {
    customer: customerName,
    customerId: customerId,
    paymentMode: paymentMode,
    status: body.status || 'completed',
    items: items,
    coupon: rawCoupon,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  });

  store.appendAudit(db, 'ORDER_CREATED', 'Order #' + order.id + ' (' + customerName + ') ₹' + order.total.toFixed(2));
  try {
    store.write(db);
  } catch (err) {
    inventory.restore(db.products, items);
    if (paymentMode === 'khata' && customerId) ledger.reverseOrderDebit(db, customerId, totals.total);
    db.orders.pop();
    db.nextOrderId--;
    throw err;
  }

  res.status(201).json(order);
});

router.post('/orders/:id/cancel', function (req, res) {
  var db = store.read();
  var reason = (req.body && req.body.reason) ? req.body.reason : 'Cancelled from order desk';
  var result = orders.cancel(db, req.params.id, reason);

  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }

  store.appendAudit(db, 'ORDER_CANCELLED', 'Order #' + result.order.id + ' cancelled');
  store.write(db);

  res.json(result.order);
});

module.exports = router;
