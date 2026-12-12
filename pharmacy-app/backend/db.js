// ============================================================
//  Database layer - one local SQLite file (local-first).
//  Uses Node's built-in node:sqlite (Node 22.5+ / 24+), so the
//  backend needs almost no downloaded packages.
// ============================================================
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

// The database file lives in pharmacy-app/data/pharmacy.db
// Electron can override the folder with the PHARMACY_DATA_DIR env var.
const DATA_DIR = process.env.PHARMACY_DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'pharmacy.db');

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// ---------- Tables ----------
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,          -- "salt:hash" made with scrypt (see auth.js)
  role TEXT NOT NULL DEFAULT 'staff',   -- 'owner' or 'staff'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  address TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS medicines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  generic_name TEXT DEFAULT '',
  barcode TEXT DEFAULT '',              -- barcode / QR code printed on the pack
  category TEXT DEFAULT '',
  unit TEXT DEFAULT 'tablet',           -- tablet, bottle, strip, box...
  buy_price REAL NOT NULL DEFAULT 0,    -- what the pharmacy pays for it
  sale_price REAL NOT NULL DEFAULT 0,   -- what the customer pays for it
  supplier_id INTEGER REFERENCES suppliers(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  medicine_id INTEGER NOT NULL REFERENCES medicines(id),
  batch_no TEXT DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 0,  -- stock left in this batch
  cost_price REAL NOT NULL DEFAULT 0,
  expiry_date TEXT NOT NULL,            -- 'YYYY-MM-DD'
  received_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER REFERENCES customers(id),
  total REAL NOT NULL DEFAULT 0,
  discount REAL NOT NULL DEFAULT 0,
  paid REAL NOT NULL DEFAULT 0,
  user_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sale_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  medicine_id INTEGER NOT NULL REFERENCES medicines(id),
  batch_id INTEGER REFERENCES batches(id),
  quantity INTEGER NOT NULL,
  price REAL NOT NULL                 -- price at the moment of sale
);

-- Products a customer brought back. Each row is one medicine from one
-- batch of one sale; amount = quantity x the price it was sold at.
-- Stock goes back onto the ORIGINAL batch (batch_id) when returned.
CREATE TABLE IF NOT EXISTS returns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  medicine_id INTEGER NOT NULL REFERENCES medicines(id),
  batch_id INTEGER REFERENCES batches(id),
  quantity INTEGER NOT NULL,
  amount REAL NOT NULL DEFAULT 0,
  reason TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- The activated license for THIS computer (only ever 1 row, id = 1).
CREATE TABLE IF NOT EXISTS license (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  license_key TEXT NOT NULL,
  customer TEXT NOT NULL,
  plan TEXT NOT NULL,                   -- trial | standard | lifetime | branch
  features TEXT NOT NULL DEFAULT '[]',  -- JSON list, e.g. ["scanner","cloudSync"]
  hardware_id TEXT NOT NULL,
  expires_at TEXT,                      -- NULL = never expires (lifetime)
  activated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Every create/update/delete that should go to the cloud is logged here.
-- Cloud sync pushes rows where synced = 0, then marks them synced = 1.
CREATE TABLE IF NOT EXISTS sync_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,                 -- medicines, customers, sales, ...
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,                 -- create | update | delete
  payload TEXT NOT NULL,                -- JSON copy of the row
  synced INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

// ---------- Migrations (for databases made by older versions) ----------
// Older databases do not have the medicines.buy_price column.
// CREATE TABLE IF NOT EXISTS does not change a table that already exists,
// so we check the real columns and add buy_price when it is missing.
// The user's old data stays exactly as it was.
(function migrate() {
  const cols = db.prepare('PRAGMA table_info(medicines)').all().map(c => c.name);
  if (!cols.includes('buy_price')) {
    db.exec('ALTER TABLE medicines ADD COLUMN buy_price REAL NOT NULL DEFAULT 0');
    console.log('[db] Migration: added medicines.buy_price column to the existing database.');
  }
})();

// ---------- Small helpers ----------
function getSetting(key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}
function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, value);
}

// Write one row change into the sync_log (used by the cloud sync).
function logSync(entity, entityId, action, payloadObject) {
  db.prepare('INSERT INTO sync_log (entity, entity_id, action, payload) VALUES (?, ?, ?, ?)')
    .run(entity, String(entityId), action, JSON.stringify(payloadObject));
}

// Total stock of one medicine = sum of all its batches.
function stockOf(medicineId) {
  const row = db.prepare('SELECT COALESCE(SUM(COALESCE(quantity,0)),0) AS q FROM batches WHERE medicine_id = ?').get(medicineId);
  return row.q;
}

module.exports = { db, DB_PATH, DATA_DIR, getSetting, setSetting, logSync, stockOf };
