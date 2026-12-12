// ============================================================
//  Hardware ID detection for the License Creator.
//  IMPORTANT: this is the SAME code as pharmacy-app/backend/hardware.js
//  on purpose - both apps must calculate the ID in exactly the same
//  way, so an ID detected here matches the customer's app.
//  It detects the ID of the computer THIS tool is running on.
// ============================================================
//  Hardware ID - a code that identifies ONE computer.
//  The license is locked to this code: a license made for another
//  computer will not work here.
//
//  Windows : motherboard/product UUID + first disk serial (via PowerShell)
//  Linux   : /etc/machine-id
//  macOS   : IOPlatformUUID
//  The raw values are hashed (SHA-256) - the app never stores them plain.
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const { execFileSync } = require('child_process');

function rawMachineValues() {
  const parts = [];
  try {
    if (process.platform === 'win32') {
      // Run PowerShell (built into Windows) to read the hardware values.
      const uuid = execFileSync('powershell', ['-NoProfile', '-Command',
        '(Get-CimInstance Win32_ComputerSystemProduct).UUID'], { encoding: 'utf8', timeout: 15000 }).trim();
      if (uuid) parts.push('uuid:' + uuid);
      const disk = execFileSync('powershell', ['-NoProfile', '-Command',
        '(Get-CimInstance Win32_DiskDrive | Select-Object -First 1).SerialNumber'], { encoding: 'utf8', timeout: 15000 }).trim();
      if (disk) parts.push('disk:' + disk);
    } else if (process.platform === 'darwin') {
      const out = execFileSync('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], { encoding: 'utf8', timeout: 10000 });
      const m = out.match(/"IOPlatformUUID" = "([^"]+)"/);
      if (m) parts.push('uuid:' + m[1]);
    } else {
      // Linux
      for (const f of ['/etc/machine-id', '/var/lib/dbus/machine-id']) {
        if (fs.existsSync(f)) { parts.push('machine:' + fs.readFileSync(f, 'utf8').trim()); break; }
      }
    }
  } catch (e) {
    // If every read fails, fall back to hostname + platform so the app still works.
    parts.push('fallback:' + require('os').hostname() + ':' + process.platform);
  }
  if (!parts.length) parts.push('fallback:' + require('os').hostname() + ':' + process.platform);
  return parts.join('|');
}

let cached = null;
function getHardwareId() {
  if (cached) return cached;
  const hash = crypto.createHash('sha256').update(rawMachineValues()).digest('hex').toUpperCase();
  // Friendly format: XXXX-XXXX-XXXX-XXXX-XXXX-XXXX (first 24 hex chars)
  cached = hash.slice(0, 24).match(/.{4}/g).join('-');
  return cached;
}

module.exports = { getHardwareId };
