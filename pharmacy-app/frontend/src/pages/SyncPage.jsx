import { useEffect, useState } from 'react';
import { api } from '../api';
import { useLang } from '../i18n.jsx';

// Cloud database synchronization - a PAID option (feature "cloudSync").
// The app is local-first: everything is saved in the local SQLite file
// and works with no internet. Sync copies the changes (sync_log) to a
// cloud server when the pharmacy wants a backup / a second branch.
export default function SyncPage() {
  const { t } = useLang();
  const [s, setS] = useState(null);
  const [cloudUrl, setCloudUrl] = useState('');
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const [msg, setMsg] = useState('');

  function load() {
    api('/sync/settings').then(data => { setS(data); setCloudUrl(data.cloudUrl || ''); })
      .catch(e => { if (e.code === 'FEATURE_NOT_LICENSED') setLocked(true); setError(e.message); });
  }
  useEffect(load, []);

  if (locked) return (
    <div>
      <h2>☁️ {t('Cloud Sync')}</h2>
      <div className="warn">{t('This option is locked. It is not included in your license. Contact the developer to activate the cloudSync option in your license.')}</div>
    </div>
  );

  async function save() {
    setError(''); setMsg('');
    try { await api('/sync/settings', { method: 'PUT', body: { cloudUrl } }); setMsg(t('Cloud URL saved.')); load(); }
    catch (e) { setError(e.message); }
  }
  async function push() {
    setError(''); setMsg('');
    try { const r = await api('/sync/push', { method: 'POST' }); setMsg('⬆ ' + r.pushed + ' ✓'); load(); }
    catch (e) { setError(e.message); }
  }
  async function pull() {
    setError(''); setMsg('');
    try { const r = await api('/sync/pull', { method: 'POST' }); setMsg(r.message + ' (' + r.cloudRecords + ')'); }
    catch (e) { setError(e.message); }
  }

  return (
    <div>
      <h2>☁️ {t('Cloud Sync')}</h2>
      {error && <div className="err">{error}</div>}
      {msg && <div className="ok">{msg}</div>}
      <div className="card">
        <p className="label">{t('Cloud server URL')}</p>
        <form className="inline" onSubmit={e => { e.preventDefault(); save(); }}>
          <input style={{ minWidth: 340 }} placeholder="http://localhost:4750" value={cloudUrl} onChange={e => setCloudUrl(e.target.value)} />
          <button className="btn">{t('Save')}</button>
        </form>
        {s && <p>{t('Changes waiting to sync:')} <b>{s.pending}</b> — {t('last sync:')} {s.lastSync || t('never')}</p>}
        <p>
          <button className="btn" onClick={push}>⬆ {t('Push changes to cloud')}</button>{' '}
          <button className="btn secondary" onClick={pull}>⬇ {t('Pull / check cloud')}</button>
        </p>
        <p className="hint">{t('For testing on your own computer, the project includes a small cloud server in the cloud-server folder — run it and use http://localhost:4750 here.')}</p>
      </div>
    </div>
  );
}
