// ============================================================
//  License checking.
//  A license key looks like:  <payload>.<signature>
//   - payload   = base64url JSON: { customer, hwid, plan, features,
//                                   issuedAt, expiresAt }
//   - signature = Ed25519 signature made with the developer PRIVATE key.
//  This app only has the PUBLIC key, so it can verify a key but
//  nobody can create a fake key without the developer's private key.
// ============================================================
const crypto = require('crypto');
const { db } = require('./db');
const { DEVELOPER_PUBLIC_KEY } = require('./config');
const { getHardwareId } = require('./hardware');

const PLANS = ['trial', 'standard', 'lifetime', 'branch'];
const KNOWN_FEATURES = ['scanner', 'cloudSync'];

function b64urlToBuffer(s) {
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

// Check a key's signature + contents. Returns { ok, payload?, error? }
function verifyLicenseKey(key) {
  if (!key || typeof key !== 'string' || !key.includes('.')) {
    return { ok: false, error: 'This is not a valid license key.' };
  }
  const [payloadPart, signaturePart] = key.trim().split('.');
  let payload;
  try {
    payload = JSON.parse(b64urlToBuffer(payloadPart).toString('utf8'));
  } catch {
    return { ok: false, error: 'The license key is damaged (payload cannot be read).' };
  }
  // 1) Signature must be real (made by the developer).
  let signatureOk = false;
  try {
    signatureOk = crypto.verify(null, Buffer.from(payloadPart), DEVELOPER_PUBLIC_KEY, b64urlToBuffer(signaturePart));
  } catch { signatureOk = false; }
  if (!signatureOk) return { ok: false, error: 'License signature is not valid. This key was not made by the developer.' };

  // 2) It must be made for THIS computer (hardware lock).
  if (payload.hwid !== getHardwareId()) {
    return { ok: false, error: 'This license was made for a different computer (hardware ID does not match).' };
  }
  // 3) It must not be expired.
  if (payload.expiresAt && new Date(payload.expiresAt).getTime() < Date.now()) {
    return { ok: false, error: 'This license has expired. Please contact the developer for a new license.' };
  }
  if (!PLANS.includes(payload.plan)) return { ok: false, error: 'Unknown license plan.' };
  payload.features = Array.isArray(payload.features) ? payload.features.filter(f => KNOWN_FEATURES.includes(f)) : [];
  return { ok: true, payload };
}

// The license stored in the database (activated earlier), re-checked live.
function getActiveLicense() {
  const row = db.prepare('SELECT * FROM license WHERE id = 1').get();
  if (!row) return null;
  const check = verifyLicenseKey(row.license_key);
  if (!check.ok) return null; // e.g. expired since activation
  return {
    customer: row.customer,
    plan: row.plan,
    features: JSON.parse(row.features || '[]'),
    hardwareId: row.hardware_id,
    expiresAt: row.expires_at,
    activatedAt: row.activated_at,
  };
}

function activateLicense(key) {
  const check = verifyLicenseKey(key);
  if (!check.ok) return check;
  const p = check.payload;
  db.prepare(`INSERT INTO license (id, license_key, customer, plan, features, hardware_id, expires_at)
              VALUES (1, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET license_key=excluded.license_key, customer=excluded.customer,
                plan=excluded.plan, features=excluded.features, hardware_id=excluded.hardware_id,
                expires_at=excluded.expires_at, activated_at=datetime('now')`)
    .run(key.trim(), p.customer, p.plan, JSON.stringify(p.features), p.hwid, p.expiresAt || null);
  return { ok: true, payload: p };
}

function hasFeature(name) {
  const lic = getActiveLicense();
  return !!lic && lic.features.includes(name);
}

// ---------- Express middleware ----------
function requireLicense(req, res, next) {
  if (!getActiveLicense()) {
    return res.status(423).json({
      error: 'App is locked. No active license. Activate a license first.',
      code: 'NO_LICENSE',
    });
  }
  next();
}

function requireFeature(name) {
  return (req, res, next) => {
    if (!hasFeature(name)) {
      return res.status(403).json({
        error: `The "${name}" option is not included in your license. Contact the developer to activate it.`,
        code: 'FEATURE_NOT_LICENSED',
        feature: name,
      });
    }
    next();
  };
}

module.exports = { verifyLicenseKey, getActiveLicense, activateLicense, hasFeature, requireLicense, requireFeature, PLANS, KNOWN_FEATURES };
