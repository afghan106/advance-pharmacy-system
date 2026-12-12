import { useEffect, useState } from 'react';
import { api } from '../api';
import { useLang } from '../i18n.jsx';

// License activation page.
// Shows THIS computer's Hardware ID - the customer sends it to the
// developer, the developer makes a license key with the License Creator,
// and the customer pastes the key here.
export default function LicensePage({ onActivated }) {
  const { t } = useLang();
  const [status, setStatus] = useState(null);
  const [key, setKey] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  function load() { api('/license/status').then(setStatus).catch(e => setError(e.message)); }
  useEffect(load, []);

  async function activate(e) {
    e.preventDefault();
    setMsg(''); setError('');
    try {
      const data = await api('/license/activate', { method: 'POST', body: { licenseKey: key } });
      setMsg(t('License activated for') + ' ' + data.license.customer + ' (' + data.license.plan + ')');
      load();
      if (onActivated) onActivated(data.license);
    } catch (err) { setError(err.message); }
  }

  if (!status) return <div className="card">{t('Loading…')}</div>;
  const lic = status.license;

  // Activation request code: this computer's Hardware ID packed into one
  // short code. The customer sends it to the developer, whose License
  // Creator reads it and fills the Hardware ID in automatically.
  const requestCode = 'AP-REQ.' + btoa(JSON.stringify({
    app: 'advance-pharmacy', kind: 'activation-request', customer: '', hwid: status.hardwareId, createdAt: new Date().toISOString(),
  })).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  function copyRequest() {
    navigator.clipboard.writeText(requestCode)
      .then(() => setMsg(t('Activation request copied. Send it to the developer (WhatsApp, email, USB - any way).')))
      .catch(() => setError(t('Copy failed - select the request code text and copy it manually.')));
  }

  return (
    <div>
      <div className="card">
        <h2>🔑 {t('License')}</h2>
        <p className="label">{t("This computer's Hardware ID")}</p>
        <p style={{ fontSize: 20, fontWeight: 700, letterSpacing: 1 }}>{status.hardwareId}</p>
        <p className="hint">{t('Send this ID to the developer. Your license only works on this computer.')}</p>
        <p className="label" style={{ marginTop: 14 }}>{t('Faster way — your activation request code')}</p>
        <textarea style={{ width: '100%' }} rows={3} readOnly value={requestCode} onFocus={e => e.target.select()} />
        <p><button className="btn" type="button" onClick={copyRequest}>{t('Copy activation request')}</button></p>
        <p className="hint">{t('Send this code to the developer instead of typing the ID. Their License Creator reads it and fills your Hardware ID automatically.')}</p>
        {lic ? (
          <div className="ok">
            {t('Active license:')} <b>{lic.customer}</b> — {lic.plan} {t('plan')}
            {lic.expiresAt ? <> — {t('expires')} {String(lic.expiresAt).slice(0, 10)}</> : <> — {t('never expires')}</>}
            <div style={{ marginTop: 8 }}>
              <span className={'tag' + (lic.features.includes('scanner') ? '' : ' off')}>📷 {t('Scanner')} {lic.features.includes('scanner') ? t('ON') : t('OFF')}</span>
              <span className={'tag' + (lic.features.includes('cloudSync') ? '' : ' off')}>☁️ {t('Cloud Sync')} {lic.features.includes('cloudSync') ? t('ON') : t('OFF')}</span>
            </div>
          </div>
        ) : (
          <div className="warn">{t('This app is locked.')} {t('There is no active license yet — paste a license key below to unlock it.')}</div>
        )}
        {msg && <div className="ok">{msg}</div>}
        {error && <div className="err">{error}</div>}
        <form onSubmit={activate}>
          <textarea style={{ width: '100%' }} rows={4} placeholder={t('Paste the license key from the developer here')} value={key} onChange={e => setKey(e.target.value)} />
          <p><button className="btn">{t('Activate license')}</button></p>
        </form>
      </div>
    </div>
  );
}
