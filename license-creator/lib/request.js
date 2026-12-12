// ============================================================
//  Activation request codes.
//
//  The customer's pharmacy app creates a short "request code" that
//  contains their Hardware ID. The customer sends this code to the
//  developer (WhatsApp, email, USB - any way). The developer pastes
//  it into the License Creator and the customer name + Hardware ID
//  fill in AUTOMATICALLY - no typing, no copy mistakes.
//
//  Format:  AP-REQ. + base64url(JSON { app, kind, customer, hwid, createdAt })
//  It is NOT a license and it is not secret - it only carries the
//  Hardware ID the app already shows on screen.
// ============================================================

const PREFIX = 'AP-REQ.';

function parseRequest(code) {
  const text = String(code || '').trim();
  if (!text.startsWith(PREFIX)) {
    throw new Error('This is not an activation request code. It must start with "AP-REQ." - ask the customer to copy the full request code from the License page of their app.');
  }
  let data;
  try {
    data = JSON.parse(Buffer.from(text.slice(PREFIX.length), 'base64url').toString('utf8'));
  } catch {
    throw new Error('The request code is damaged or incomplete. Ask the customer to copy it again, fully.');
  }
  if (data.kind !== 'activation-request' || !data.hwid) {
    throw new Error('The request code does not contain a Hardware ID. Ask the customer to copy it again from their app.');
  }
  return { customer: data.customer || '', hwid: String(data.hwid).trim().toUpperCase() };
}

// Build a request code (used in tests; the pharmacy app builds the same format).
function buildRequest({ customer = '', hwid }) {
  const data = { app: 'advance-pharmacy', kind: 'activation-request', customer, hwid, createdAt: new Date().toISOString() };
  return PREFIX + Buffer.from(JSON.stringify(data)).toString('base64url');
}

module.exports = { parseRequest, buildRequest, PREFIX };
