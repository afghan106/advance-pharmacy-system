// ============================================================
//  All API routes for Advance Pharmacy.
//  Order matters:
//   1. license routes   (always open - the app starts locked)
//   2. login            (always open)
//   3. everything else  (needs login + active license)
//   4. scanner routes   (also need the "scanner" license feature)
//   5. sync routes      (also need the "cloudSync" license feature)
// ============================================================
const express = require('express');
const { db, getSetting, setSetting, logSync, stockOf } = require('./db');
const { checkPassword, makeToken, requireAuth } = require('./auth');
const { getHardwareId } = require('./hardware');
const { getActiveLicense, activateLicense, requireLicense, requireFeature } = require('./license');

const router = express.Router();
const wrap = (fn) => (req, res) => { try { fn(req, res); } catch (e) { res.status(500).json({ error: e.message }); } };

// ---------- 1) License (open, no login needed) ----------
router.get('/license/hardware-id', wrap((req, res) => {
  res.json({ hardwareId: getHardwareId() });
}));

router.get('/license/status', wrap((req, res) => {
  const lic = getActiveLicense();
  res.json({ locked: !lic, license: lic, hardwareId: getHardwareId() });
}));

router.post('/license/activate', wrap((req, res) => {
  const result = activateLicense(String(req.body.licenseKey || ''));
  if (!result.ok) return res.status(400).json({ error: result.error });
  res.json({ ok: true, license: getActiveLicense() });
}));

// ---------- 2) Login (open) ----------
router.post('/auth/login', wrap((req, res) => {
  const { username, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username || ''));
  if (!user || !checkPassword(String(password || ''), user.password_hash)) {
    return res.status(401).json({ error: 'Wrong username or password.' });
  }
  res.json({ token: makeToken(user), user: { id: user.id, username: user.username, role: user.role } });
}));

// Everything below needs a login AND an active license.
router.use(requireAuth, requireLicense);

// ---------- Dashboard ----------
// One call gives the dashboard page everything: today's numbers, a
// 7-day sales chart series, top medicines, stock values and warnings.
router.get('/dashboard', wrap((req, res) => {
  const today = db.prepare("SELECT COALESCE(SUM(total),0) AS t, COUNT(*) AS c FROM sales WHERE date(created_at) = date('now')").get();
  // Money given back today for returned products. Today's sales number
  // below is NET: gross sales minus today's refunds.
  const returnsToday = db.prepare("SELECT COALESCE(SUM(amount),0) AS t FROM returns WHERE date(created_at) = date('now')").get();

  // Sales of the last 7 days, oldest -> newest, days with no sales = 0.
  // (SQLite date('now') is UTC, and toISOString() is UTC too, so they match.)
  const byDay = {};
  for (const r of db.prepare(`SELECT date(created_at) AS day, COALESCE(SUM(total),0) AS total, COUNT(*) AS count
                              FROM sales WHERE date(created_at) >= date('now','-6 days') GROUP BY day`).all()) {
    byDay[r.day] = r;
  }
  const salesLast7Days = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    salesLast7Days.push({ date: day, total: byDay[day]?.total || 0, count: byDay[day]?.count || 0 });
  }

  const last30 = db.prepare("SELECT COALESCE(SUM(total),0) AS t FROM sales WHERE date(created_at) >= date('now','-29 days')").get();

  // Top 5 medicines by quantity sold in the last 30 days.
  const topMedicines = db.prepare(`SELECT m.name AS name, SUM(si.quantity) AS qty, COALESCE(SUM(si.quantity * si.price),0) AS total
                                   FROM sale_items si JOIN medicines m ON m.id = si.medicine_id
                                   JOIN sales s ON s.id = si.sale_id
                                   WHERE date(s.created_at) >= date('now','-29 days')
                                   GROUP BY si.medicine_id ORDER BY qty DESC LIMIT 5`).all();

  // Money value of the stock on the shelves, at buy price and at sell price.
  const stockValues = db.prepare(`SELECT COALESCE(SUM(b.quantity * m.buy_price),0) AS buy,
                                         COALESCE(SUM(b.quantity * m.sale_price),0) AS sell
                                  FROM batches b JOIN medicines m ON m.id = b.medicine_id`).get();

  // Estimated profit of the last 30 days: money in - cost of what was sold.
  // sale_items do not store the cost, so we use each medicine's CURRENT
  // buy_price - that is why this is an estimate, not an exact number.
  const cost30 = db.prepare(`SELECT COALESCE(SUM(si.quantity * m.buy_price),0) AS c
                             FROM sale_items si JOIN medicines m ON m.id = si.medicine_id
                             JOIN sales s ON s.id = si.sale_id
                             WHERE date(s.created_at) >= date('now','-29 days')`).get();
  const profitEstimate = Math.round((last30.t - cost30.c) * 100) / 100;

  // Warning lists for the dashboard tables (max 8 rows each).
  const lowStockRows = db.prepare(`SELECT m.id, m.name FROM medicines m
                                   WHERE (SELECT COALESCE(SUM(quantity),0) FROM batches b WHERE b.medicine_id = m.id) <= 10
                                   ORDER BY m.name`).all()
    .map(m => ({ id: m.id, name: m.name, qty: stockOf(m.id) }));
  const expiring = expiringSoon(30);

  res.json({
    todaySalesTotal: Math.round((today.t - returnsToday.t) * 100) / 100, todaySalesCount: today.c,
    returnsTodayTotal: returnsToday.t,
    medicineCount: db.prepare('SELECT COUNT(*) AS c FROM medicines').get().c,
    lowStockCount: lowStockRows.length, expiringCount: expiring.length,
    salesLast7Days,
    salesLast30DaysTotal: last30.t,
    topMedicines,
    stockValueBuy: stockValues.buy, stockValueSell: stockValues.sell,
    profitEstimate,
    lowStock: lowStockRows.slice(0, 8),
    expiring: expiring.slice(0, 8).map(b => ({ medicine: b.medicine_name, batch: b.batch_no, expiry: b.expiry_date, qty: b.quantity })),
    license: getActiveLicense(),
  });
}));

function expiringSoon(days) {
  return db.prepare(`SELECT b.*, m.name AS medicine_name FROM batches b JOIN medicines m ON m.id = b.medicine_id
                     WHERE b.quantity > 0 AND date(b.expiry_date) <= date('now', ?) ORDER BY b.expiry_date`)
    .all('+' + days + ' days');
}

// ---------- Medicines ----------
// A medicine row is returned as stored (snake_case, like sale_price),
// plus camelCase copies buyPrice / salePrice for convenience.
// Creating/updating accepts buy_price (or buyPrice) and sale_price.
function medOut(m) {
  return { ...m, stock: stockOf(m.id), buyPrice: m.buy_price, salePrice: m.sale_price };
}

router.get('/medicines', wrap((req, res) => {
  // ?q= searches name, generic name and barcode (used by the POS search).
  const q = String(req.query.q || '').trim();
  let rows;
  if (q) {
    const like = '%' + q + '%';
    rows = db.prepare(`SELECT * FROM medicines
                       WHERE name LIKE ? OR generic_name LIKE ? OR barcode LIKE ?
                       ORDER BY name`).all(like, like, like);
  } else {
    rows = db.prepare('SELECT * FROM medicines ORDER BY name').all();
  }
  res.json(rows.map(medOut));
}));

router.post('/medicines', wrap((req, res) => {
  const b = req.body;
  const info = db.prepare('INSERT INTO medicines (name, generic_name, barcode, category, unit, buy_price, sale_price, supplier_id) VALUES (?,?,?,?,?,?,?,?)')
    .run(b.name, b.generic_name || '', b.barcode || '', b.category || '', b.unit || 'tablet',
         Number(b.buy_price ?? b.buyPrice) || 0, Number(b.sale_price ?? b.salePrice) || 0, b.supplier_id || null);
  const row = db.prepare('SELECT * FROM medicines WHERE id = ?').get(info.lastInsertRowid);
  logSync('medicines', row.id, 'create', row);
  res.status(201).json(medOut(row));
}));

router.put('/medicines/:id', wrap((req, res) => {
  const b = req.body;
  db.prepare('UPDATE medicines SET name=?, generic_name=?, barcode=?, category=?, unit=?, buy_price=?, sale_price=?, supplier_id=? WHERE id=?')
    .run(b.name, b.generic_name || '', b.barcode || '', b.category || '', b.unit || 'tablet',
         Number(b.buy_price ?? b.buyPrice) || 0, Number(b.sale_price ?? b.salePrice) || 0, b.supplier_id || null, req.params.id);
  const row = db.prepare('SELECT * FROM medicines WHERE id = ?').get(req.params.id);
  logSync('medicines', row.id, 'update', row);
  res.json(medOut(row));
}));

router.delete('/medicines/:id', wrap((req, res) => {
  db.prepare('DELETE FROM batches WHERE medicine_id = ?').run(req.params.id);
  db.prepare('DELETE FROM medicines WHERE id = ?').run(req.params.id);
  logSync('medicines', req.params.id, 'delete', { id: Number(req.params.id) });
  res.json({ ok: true });
}));

// ---------- Batches / stock ----------
router.get('/batches', wrap((req, res) => {
  res.json(db.prepare(`SELECT b.*, m.name AS medicine_name, m.barcode AS medicine_barcode FROM batches b JOIN medicines m ON m.id = b.medicine_id ORDER BY b.expiry_date`).all());
}));

router.post('/batches', wrap((req, res) => {
  const b = req.body;
  const info = db.prepare('INSERT INTO batches (medicine_id, batch_no, quantity, cost_price, expiry_date) VALUES (?,?,?,?,?)')
    .run(b.medicine_id, b.batch_no || '', Number(b.quantity) || 0, Number(b.cost_price) || 0, b.expiry_date);
  const row = db.prepare('SELECT * FROM batches WHERE id = ?').get(info.lastInsertRowid);
  logSync('batches', row.id, 'create', row);
  res.status(201).json(row);
}));

router.get('/stock/expiring', wrap((req, res) => {
  res.json(expiringSoon(Number(req.query.days) || 30));
}));

// ---------- Suppliers & Customers (same simple CRUD pattern) ----------
function simpleCrud(table) {
  const r = express.Router();
  r.get('/', wrap((req, res) => res.json(db.prepare(`SELECT * FROM ${table} ORDER BY name`).all())));
  r.post('/', wrap((req, res) => {
    const cols = table === 'suppliers' ? ['name', 'phone', 'email', 'address'] : ['name', 'phone', 'address'];
    const info = db.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`)
      .run(...cols.map(c => req.body[c] || ''));
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(info.lastInsertRowid);
    logSync(table, row.id, 'create', row);
    res.status(201).json(row);
  }));
  r.delete('/:id', wrap((req, res) => {
    db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(req.params.id);
    logSync(table, req.params.id, 'delete', { id: Number(req.params.id) });
    res.json({ ok: true });
  }));
  return r;
}
router.use('/suppliers', simpleCrud('suppliers'));
router.use('/customers', simpleCrud('customers'));

// ---------- POS / Sales ----------
// Selling uses the oldest-expiring batch first (FEFO), like real pharmacies.
router.post('/sales', wrap((req, res) => {
  const { items, customer_id, discount = 0, paid = 0 } = req.body || {};
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'No items to sell.' });

  let total = 0;
  const lines = [];
  for (const item of items) {
    const med = db.prepare('SELECT * FROM medicines WHERE id = ?').get(item.medicine_id);
    if (!med) return res.status(400).json({ error: 'Medicine not found: ' + item.medicine_id });
    if (stockOf(med.id) < item.quantity) return res.status(400).json({ error: `Not enough stock for ${med.name}.` });
    total += med.sale_price * item.quantity;
    lines.push({ med, quantity: item.quantity });
  }
  total = Math.max(0, total - Number(discount || 0));

  const saleInfo = db.prepare('INSERT INTO sales (customer_id, total, discount, paid, user_id) VALUES (?,?,?,?,?)')
    .run(customer_id || null, total, Number(discount) || 0, Number(paid) || total, req.user.id);
  const saleId = saleInfo.lastInsertRowid;

  for (const line of lines) {
    let remaining = line.quantity;
    const batches = db.prepare('SELECT * FROM batches WHERE medicine_id = ? AND quantity > 0 ORDER BY expiry_date').all(line.med.id);
    for (const batch of batches) {
      if (remaining <= 0) break;
      const take = Math.min(batch.quantity, remaining);
      db.prepare('UPDATE batches SET quantity = quantity - ? WHERE id = ?').run(take, batch.id);
      db.prepare('INSERT INTO sale_items (sale_id, medicine_id, batch_id, quantity, price) VALUES (?,?,?,?,?)')
        .run(saleId, line.med.id, batch.id, take, line.med.sale_price);
      remaining -= take;
    }
  }
  const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(saleId);
  sale.items = db.prepare('SELECT si.*, m.name AS medicine_name FROM sale_items si JOIN medicines m ON m.id = si.medicine_id WHERE si.sale_id = ?').all(saleId);
  logSync('sales', sale.id, 'create', sale);
  res.status(201).json(sale);
}));

router.get('/sales', wrap((req, res) => {
  res.json(db.prepare('SELECT * FROM sales ORDER BY id DESC LIMIT 100').all());
}));

// ---------- Returns ----------
// Last 20 sales for the Returns page list (registered BEFORE /sales/:id).
router.get('/sales/recent', wrap((req, res) => {
  res.json(db.prepare(`SELECT s.id, s.total, s.created_at, c.name AS customer_name,
                              (SELECT COALESCE(SUM(quantity),0) FROM sale_items si WHERE si.sale_id = s.id) AS item_count
                       FROM sales s LEFT JOIN customers c ON c.id = s.customer_id
                       ORDER BY s.id DESC LIMIT 20`).all());
}));

// Returns page scan flow: scan a product barcode -> the most recent sale
// that still has some of that medicine returnable (sold - already returned > 0).
router.get('/sales/find-by-barcode/:code', wrap((req, res) => {
  const med = db.prepare('SELECT * FROM medicines WHERE barcode = ?').get(req.params.code);
  if (!med) return res.status(404).json({ error: 'No medicine with this barcode.' });
  const salesRows = db.prepare(`SELECT s.id FROM sales s
                                WHERE EXISTS (SELECT 1 FROM sale_items si WHERE si.sale_id = s.id AND si.medicine_id = ?)
                                ORDER BY s.id DESC`).all(med.id);
  for (const row of salesRows) {
    const sold = db.prepare('SELECT COALESCE(SUM(quantity),0) AS q FROM sale_items WHERE sale_id = ? AND medicine_id = ?').get(row.id, med.id).q;
    const returned = db.prepare('SELECT COALESCE(SUM(quantity),0) AS q FROM returns WHERE sale_id = ? AND medicine_id = ?').get(row.id, med.id).q;
    if (sold - returned > 0) return res.json({ saleId: row.id, medicineId: med.id });
  }
  res.status(404).json({ error: 'No sale with returnable items for this barcode.' });
}));

// One sale with its items, including how many of each were already
// returned, so the Returns page can show returnable = sold - returned.
router.get('/sales/:id', wrap((req, res) => {
  const sale = db.prepare(`SELECT s.*, c.name AS customer_name FROM sales s
                           LEFT JOIN customers c ON c.id = s.customer_id WHERE s.id = ?`).get(req.params.id);
  if (!sale) return res.status(404).json({ error: 'Sale not found.' });
  const items = db.prepare(`SELECT si.medicine_id, m.name AS medicine_name, m.barcode, si.batch_id,
                                   b.batch_no, SUM(si.quantity) AS quantity, si.price
                            FROM sale_items si JOIN medicines m ON m.id = si.medicine_id
                            LEFT JOIN batches b ON b.id = si.batch_id
                            WHERE si.sale_id = ? GROUP BY si.medicine_id, si.batch_id`).all(sale.id)
    .map(it => {
      // "batch_id IS ?" also matches NULL = NULL, unlike "=".
      const returned = db.prepare('SELECT COALESCE(SUM(quantity),0) AS q FROM returns WHERE sale_id = ? AND medicine_id = ? AND batch_id IS ?')
        .get(sale.id, it.medicine_id, it.batch_id).q;
      return { ...it, returned, returnable: it.quantity - returned };
    });
  res.json({ ...sale, items });
}));

// Process a return: validate everything inside one transaction, put the
// stock back onto the ORIGINAL batch it was sold from, and record the
// refund (quantity x the price at the moment of sale).
router.post('/returns', wrap((req, res) => {
  const { saleId, items } = req.body || {};
  if (!saleId || !Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Nothing to return.' });
  const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(Number(saleId));
  if (!sale) return res.status(404).json({ error: 'Sale not found.' });

  let refundTotal = 0;
  let processed = 0;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const item of items) {
      const qty = Number(item.quantity) || 0;
      if (qty <= 0) continue;
      const batchId = item.batchId ?? null;
      const med = db.prepare('SELECT name FROM medicines WHERE id = ?').get(item.medicineId);
      const name = med ? med.name : ('medicine #' + item.medicineId);
      const soldRow = db.prepare('SELECT COALESCE(SUM(quantity),0) AS q, MAX(price) AS price FROM sale_items WHERE sale_id = ? AND medicine_id = ? AND batch_id IS ?')
        .get(sale.id, item.medicineId, batchId);
      if (!soldRow.q) {
        const e = new Error(`${name} was not sold in sale #${sale.id}.`); e.status = 400; throw e;
      }
      const returned = db.prepare('SELECT COALESCE(SUM(quantity),0) AS q FROM returns WHERE sale_id = ? AND medicine_id = ? AND batch_id IS ?')
        .get(sale.id, item.medicineId, batchId).q;
      const returnable = soldRow.q - returned;
      if (qty > returnable) {
        const e = new Error(`Only ${returnable} of ${name} can still be returned from sale #${sale.id}.`); e.status = 400; throw e;
      }
      const amount = Math.round(qty * soldRow.price * 100) / 100;
      refundTotal += amount;
      processed++;
      if (batchId) db.prepare('UPDATE batches SET quantity = quantity + ? WHERE id = ?').run(qty, batchId);
      db.prepare('INSERT INTO returns (sale_id, medicine_id, batch_id, quantity, amount, reason) VALUES (?,?,?,?,?,?)')
        .run(sale.id, item.medicineId, batchId, qty, amount, item.reason || '');
    }
    if (!processed) { const e = new Error('Nothing to return.'); e.status = 400; throw e; }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    return res.status(e.status || 500).json({ error: e.message });
  }
  refundTotal = Math.round(refundTotal * 100) / 100;
  logSync('returns', sale.id, 'create', { saleId: sale.id, refundTotal });
  res.status(201).json({ ok: true, refundTotal });
}));

// Last 50 returns, newest first (Returns page history + reports).
router.get('/returns', wrap((req, res) => {
  res.json(db.prepare(`SELECT r.*, m.name AS medicine_name FROM returns r
                       JOIN medicines m ON m.id = r.medicine_id ORDER BY r.id DESC LIMIT 50`).all());
}));

// ---------- Reports ----------
router.get('/reports/summary', wrap((req, res) => {
  const daily = db.prepare(`SELECT date(created_at) AS day, COUNT(*) AS sales, COALESCE(SUM(total),0) AS total
                            FROM sales GROUP BY day ORDER BY day DESC LIMIT 14`).all();
  const lowStock = db.prepare('SELECT * FROM medicines ORDER BY name').all()
    .map(m => ({ ...m, stock: stockOf(m.id) })).filter(m => m.stock <= 10);
  // Refunds given in the same window the daily table covers (14 days).
  const returns = db.prepare(`SELECT COALESCE(SUM(amount),0) AS total, COUNT(*) AS count FROM returns
                              WHERE date(created_at) >= date('now','-13 days')`).get();
  res.json({ daily, lowStock, expiringSoon: expiringSoon(30), returns });
}));

// ---------- 4) Scanner (needs the "scanner" license feature) ----------
// Works with a USB/Bluetooth scanner (it types the barcode + Enter),
// a camera reader in the browser, or typing the code by hand.
router.get('/scanner/lookup/:code', requireFeature('scanner'), wrap((req, res) => {
  const med = db.prepare('SELECT * FROM medicines WHERE barcode = ?').get(req.params.code);
  if (!med) return res.status(404).json({ error: 'No medicine with this barcode.' });
  res.json({ ...med, stock: stockOf(med.id) });
}));

// ---------- 5) Cloud sync (needs the "cloudSync" license feature) ----------
// Local-first: the app always works offline. Sync only copies changes.
router.get('/sync/settings', requireFeature('cloudSync'), wrap((req, res) => {
  res.json({ cloudUrl: getSetting('cloud_url', ''), lastSync: getSetting('last_sync', null),
             pending: db.prepare('SELECT COUNT(*) AS c FROM sync_log WHERE synced = 0').get().c });
}));

router.put('/sync/settings', requireFeature('cloudSync'), wrap((req, res) => {
  setSetting('cloud_url', String(req.body.cloudUrl || '').replace(/\/$/, ''));
  res.json({ ok: true });
}));

router.post('/sync/push', requireFeature('cloudSync'), wrap(async (req, res) => {
  const cloudUrl = getSetting('cloud_url', '');
  if (!cloudUrl) return res.status(400).json({ error: 'Set the cloud server URL first.' });
  const pending = db.prepare('SELECT * FROM sync_log WHERE synced = 0 ORDER BY id').all();
  if (!pending.length) return res.json({ pushed: 0, message: 'Nothing to push.' });
  try {
    const r = await fetch(cloudUrl + '/sync/push', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries: pending }),
    });
    if (!r.ok) throw new Error('Cloud server answered ' + r.status);
    const ids = pending.map(p => p.id);
    db.prepare(`UPDATE sync_log SET synced = 1 WHERE id IN (${ids.map(() => '?').join(',')})`).run(...ids);
    setSetting('last_sync', new Date().toISOString());
    res.json({ pushed: ids.length });
  } catch (e) {
    res.status(502).json({ error: 'Could not reach the cloud server: ' + e.message });
  }
}));

router.post('/sync/pull', requireFeature('cloudSync'), wrap(async (req, res) => {
  const cloudUrl = getSetting('cloud_url', '');
  if (!cloudUrl) return res.status(400).json({ error: 'Set the cloud server URL first.' });
  try {
    const r = await fetch(cloudUrl + '/sync/pull');
    if (!r.ok) throw new Error('Cloud server answered ' + r.status);
    const data = await r.json();
    // Simple reference behaviour: count what the cloud has. A multi-branch
    // version would merge these rows into the local tables here.
    res.json({ cloudRecords: data.records.length, message: 'Pulled the list of records stored in the cloud.' });
  } catch (e) {
    res.status(502).json({ error: 'Could not reach the cloud server: ' + e.message });
  }
}));

module.exports = router;
