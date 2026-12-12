// ============================================================
//  License Creator - Electron shell (developer-only tool).
//  Opens the simple form in ui/index.html. When the developer clicks
//  "Generate license key", the form calls the 'create-license' channel
//  below, which uses the same signing code as the CLI (lib/sign.js).
//  Build the installer on Windows:  npm run dist
// ============================================================
const path = require('path');
const { app, BrowserWindow, ipcMain } = require('electron');
const { createLicense } = require('../lib/sign');
const { getHardwareId } = require('../lib/hardware');
const { parseRequest } = require('../lib/request');

ipcMain.handle('create-license', (event, input) => {
  try {
    return { ok: true, ...createLicense(input) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// Auto-detect the Hardware ID of the computer THIS tool runs on.
// (Same calculation as the pharmacy app, so the IDs match.)
ipcMain.handle('detect-hardware-id', () => {
  try {
    return { ok: true, hwid: getHardwareId() };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// Read a customer's activation request code -> { customer, hwid }
ipcMain.handle('read-request', (event, code) => {
  try {
    return { ok: true, ...parseRequest(code) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 760,
    height: 860,
    title: 'Advance Pharmacy - License Creator (Developer only)',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  win.loadFile(path.join(__dirname, '..', 'ui', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
