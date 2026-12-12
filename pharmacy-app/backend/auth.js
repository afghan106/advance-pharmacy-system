// ============================================================
//  Simple login for the pharmacy staff.
//  - Passwords are hashed with scrypt (built into Node) + a random salt.
//  - A login returns a small signed token (HMAC) - no extra packages.
// ============================================================
const crypto = require('crypto');
const { db, getSetting, setSetting } = require('./db');

// A secret for signing login tokens. Created once, stored in settings.
function tokenSecret() {
  let s = getSetting('token_secret');
  if (!s) { s = crypto.randomBytes(32).toString('hex'); setSetting('token_secret', s); }
  return s;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return salt + ':' + hash;
}

function checkPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}

function makeToken(user) {
  const payload = Buffer.from(JSON.stringify({
    id: user.id, username: user.username, role: user.role,
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', tokenSecret()).update(payload).digest('base64url');
  return payload + '.' + sig;
}

function readToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', tokenSecret()).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.exp < Date.now()) return null;
    return data;
  } catch { return null; }
}

// Create the first owner account if there are no users yet.
// Default login:  owner / owner123   (change it after first login!)
function seedOwner() {
  const row = db.prepare('SELECT COUNT(*) AS c FROM users').get();
  if (row.c === 0) {
    db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)')
      .run('owner', hashPassword('owner123'), 'owner');
    console.log('[auth] First owner account created -> username: owner  password: owner123 (change it!)');
  }
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const user = readToken(header.replace('Bearer ', ''));
  if (!user) return res.status(401).json({ error: 'Please log in first.' });
  req.user = user;
  next();
}

module.exports = { hashPassword, checkPassword, makeToken, seedOwner, requireAuth };
