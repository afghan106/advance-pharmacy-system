// ============================================================
//  Advance Pharmacy - CLOUD sync server (reference version).
//  A tiny Express + SQLite server. The pharmacy app pushes its
//  sync_log entries here; other branches can pull them back.
//  Run:  node server.js        (listens on port 4750 by default)
//  In real life you would put this on a small VPS / cloud host and
//  add a secret key check - see the README for the note about that.
// ============================================================
const path = require('path');
const express = require('express');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.CLOUD_PORT || 4750;
const db = new DatabaseSync(path.join(__dirname, 'cloud.db'));
db.exec(`
CREATE TABLE IF NOT EXISTS sync_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  payload TEXT NOT NULL,
  source_log_id INTEGER,
  received_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(entity, entity_id, source_log_id)
);
`);

const app = express();
app.use(express.json({ limit: '5mb' }));

app.get('/health', (req, res) => res.json({ status: 'ok', app: 'Advance Pharmacy Cloud' }));

// The pharmacy app sends its not-yet-synced sync_log rows here.
app.post('/sync/push', (req, res) => {
  const entries = Array.isArray(req.body.entries) ? req.body.entries : [];
  const insert = db.prepare(`INSERT OR IGNORE INTO sync_records (entity, entity_id, action, payload, source_log_id)
                             VALUES (?, ?, ?, ?, ?)`);
  let stored = 0;
  for (const e of entries) {
    const info = insert.run(e.entity, String(e.entity_id), e.action, e.payload, e.id);
    stored += Number(info.changes);
  }
  res.json({ received: entries.length, stored });
});

// Another branch/app can ask: what records does the cloud hold?
app.get('/sync/pull', (req, res) => {
  const records = db.prepare('SELECT * FROM sync_records ORDER BY id').all();
  res.json({ records });
});

app.listen(PORT, () => console.log(`[cloud] Advance Pharmacy cloud sync server on http://localhost:${PORT}`));
