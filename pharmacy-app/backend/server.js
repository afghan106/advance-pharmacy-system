// ============================================================
//  Advance Pharmacy - local API server (Express + SQLite).
//  Run in dev:   node backend/server.js
//  Electron starts this same file inside the desktop app.
//  It also serves the built React frontend (frontend/dist) so the
//  whole system runs from one place: http://localhost:4747
// ============================================================
const path = require('path');
const fs = require('fs');
const express = require('express');
const { PORT } = require('./config');
const { seedOwner } = require('./auth');
const routes = require('./routes');

function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  // Health check first: it must stay open (no login / license needed).
  app.get('/api/health', (req, res) => res.json({ status: 'ok', app: 'Advance Pharmacy' }));
  app.use('/api', routes);

  // Serve the React production build when it exists.
  const dist = path.join(__dirname, '..', 'frontend', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  return app;
}

function start(port = PORT) {
  seedOwner();
  const app = createApp();
  return app.listen(port, () => {
    console.log(`[server] Advance Pharmacy API listening on http://localhost:${port}`);
  });
}

// Only listen right away when this file is run directly (not by Electron/tests).
if (require.main === module) start();

module.exports = { createApp, start };
