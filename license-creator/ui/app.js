// License Creator form logic (runs in the Electron window).

// --- Automatic Hardware ID detection -------------------------------------
// When the app opens, it detects the Hardware ID of THIS computer
// (same calculation as the pharmacy app) and fills it in. If the
// customer is a different computer, paste their request code instead -
// that overwrites the fields with the customer's real ID.
let detectedHwid = '';
window.addEventListener('DOMContentLoaded', async () => {
  const note = document.getElementById('detected');
  if (!window.licenseCreator || !window.licenseCreator.detectHardwareId) return;
  const result = await window.licenseCreator.detectHardwareId();
  if (result.ok) {
    detectedHwid = result.hwid;
    note.textContent = 'Detected on this computer: ' + detectedHwid + ' (auto-filled below - replace it with the customer\u2019s request code if the customer is another computer)';
    const field = document.getElementById('hwid');
    if (!field.value) field.value = detectedHwid;
  } else {
    note.textContent = 'Auto-detection failed on this computer: ' + result.error;
  }
});

document.getElementById('useDetected').addEventListener('click', () => {
  if (detectedHwid) document.getElementById('hwid').value = detectedHwid;
});

// --- Activation request code ----------------------------------------------
// The customer copies a request code (AP-REQ.…) from their app and sends
// it to the developer. Reading it fills name + Hardware ID automatically.
document.getElementById('readReq').addEventListener('click', async () => {
  const msg = document.getElementById('reqMsg');
  msg.textContent = '';
  if (!window.licenseCreator) {
    msg.className = 'err';
    msg.textContent = 'This page must be opened inside the License Creator app (Electron), not a browser.';
    return;
  }
  const result = await window.licenseCreator.readRequest(document.getElementById('req').value);
  if (!result.ok) {
    msg.className = 'err';
    msg.textContent = result.error;
    return;
  }
  if (result.customer) document.getElementById('name').value = result.customer;
  document.getElementById('hwid').value = result.hwid;
  msg.className = 'ok';
  msg.textContent = 'Request read: Hardware ID filled automatically' + (result.customer ? ' for ' + result.customer : '') + '. Now choose the plan and options, then Generate.';
});
document.getElementById('go').addEventListener('click', async () => {
  const msg = document.getElementById('msg');
  const out = document.getElementById('out');
  msg.textContent = ''; out.value = '';

  const features = [];
  if (document.getElementById('featScanner').checked) features.push('scanner');
  if (document.getElementById('featSync').checked) features.push('cloudSync');

  const daysText = document.getElementById('days').value;
  const input = {
    customer: document.getElementById('name').value.trim(),
    hwid: document.getElementById('hwid').value.trim(),
    plan: document.getElementById('plan').value,
    features,
    days: daysText === '' ? undefined : Number(daysText),
  };

  if (!window.licenseCreator) {
    msg.className = 'err';
    msg.textContent = 'This page must be opened inside the License Creator app (Electron), not a browser.';
    return;
  }
  const result = await window.licenseCreator.createLicense(input);
  if (!result.ok) {
    msg.className = 'err';
    msg.textContent = result.error;
    return;
  }
  out.value = result.key;
  msg.className = 'ok';
  msg.textContent = 'Created for ' + result.payload.customer + ' — plan: ' + result.payload.plan +
    ', features: ' + (result.payload.features.join(', ') || 'none') +
    ', expires: ' + (result.payload.expiresAt ? result.payload.expiresAt.slice(0, 10) : 'never');
});

document.getElementById('copy').addEventListener('click', () => {
  const out = document.getElementById('out');
  out.select();
  navigator.clipboard.writeText(out.value);
});
