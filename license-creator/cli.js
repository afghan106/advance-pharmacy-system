// ============================================================
//  License Creator - command line version (same logic as the app).
//
//  Example:
//   node cli.js --name "City Pharmacy" --hwid AAAA-BBBB-CCCC-DDDD-EEEE-FFFF \
//               --plan standard --features scanner,cloudSync --days 365
//
//  --days is optional: trial=14, standard=365, branch=365, lifetime=never.
// ============================================================
const { createLicense, PLANS } = require('./lib/sign');
const { getHardwareId } = require('./lib/hardware');
const { parseRequest } = require('./lib/request');

function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

// --detect : print THIS computer's Hardware ID and stop.
if (process.argv.includes('--detect')) {
  console.log(getHardwareId());
  process.exit(0);
}

try {
  // --request "AP-REQ.…" : fill customer + Hardware ID automatically
  // from the request code the customer sent (explicit --name/--hwid win).
  let requestData = {};
  const requestCode = arg('request', undefined);
  if (requestCode) requestData = parseRequest(requestCode);

  const features = (arg('features', '') || '').split(',').map(s => s.trim()).filter(Boolean);
  const daysArg = arg('days', undefined);
  const { key, payload } = createLicense({
    customer: arg('name', requestData.customer || undefined),
    hwid: arg('hwid', requestData.hwid),
    plan: arg('plan', 'standard'),
    features,
    days: daysArg === undefined ? undefined : (daysArg === 'never' ? null : Number(daysArg)),
  });
  console.log('\nLicense created for:', payload.customer);
  console.log('Plan:', payload.plan, '| Features:', payload.features.join(', ') || '(none)', '| Expires:', payload.expiresAt || 'never');
  console.log('\n--- LICENSE KEY (send this to the customer) ---\n');
  console.log(key);
  console.log('\n------------------------------------------------\n');
} catch (e) {
  console.error('Error:', e.message);
  console.error('Plans:', Object.keys(PLANS).join(', '), '| Features: scanner, cloudSync');
  process.exit(1);
}
