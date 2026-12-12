// ============================================================
//  License signing - shared by the License Creator UI and the CLI.
//  Only the DEVELOPER has the private key, so only the developer
//  can create license keys. The pharmacy app only checks them.
//
//  Key format:  base64url(payload JSON) + "." + base64url(Ed25519 signature)
//  Plans (from the project Space):
//    trial    -> 14 days,  no paid features by default
//    standard -> 365 days
//    lifetime -> never expires
//    branch   -> 365 days, for an extra branch computer
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const KEYS_DIR = path.join(__dirname, '..', 'keys');
const PRIVATE_KEY_PATH = path.join(KEYS_DIR, 'developer-private-key.pem');

const PLANS = {
  trial: { days: 14 },
  standard: { days: 365 },
  lifetime: { days: null }, // never expires
  branch: { days: 365 },
};
const KNOWN_FEATURES = ['scanner', 'cloudSync'];

function loadPrivateKey() {
  if (!fs.existsSync(PRIVATE_KEY_PATH)) {
    throw new Error('Private key not found at ' + PRIVATE_KEY_PATH +
      ' - the License Creator cannot work without keys/developer-private-key.pem');
  }
  return fs.readFileSync(PRIVATE_KEY_PATH, 'utf8');
}

// Create one signed license key.
// input: { customer, hwid, plan, features: [], days?: number|null }
function createLicense({ customer, hwid, plan = 'standard', features = [], days }) {
  if (!customer) throw new Error('Customer name is required.');
  if (!hwid) throw new Error('Customer hardware ID is required.');
  if (!PLANS[plan]) throw new Error('Unknown plan "' + plan + '". Use: ' + Object.keys(PLANS).join(', '));
  const cleanFeatures = features.filter(f => KNOWN_FEATURES.includes(f));

  const planDays = days !== undefined ? days : PLANS[plan].days;
  const expiresAt = planDays === null ? null : new Date(Date.now() + planDays * 24 * 60 * 60 * 1000).toISOString();

  const payload = {
    customer,
    hwid: String(hwid).trim().toUpperCase(),
    plan,
    features: cleanFeatures,
    issuedAt: new Date().toISOString(),
    expiresAt,
  };
  const payloadPart = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.sign(null, Buffer.from(payloadPart), loadPrivateKey());
  const key = payloadPart + '.' + signature.toString('base64url');
  return { key, payload };
}

// Read a key back (used by the UI to show what was generated).
function decodeLicense(key) {
  const [payloadPart] = String(key).split('.');
  return JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
}

module.exports = { createLicense, decodeLicense, PLANS, KNOWN_FEATURES };
