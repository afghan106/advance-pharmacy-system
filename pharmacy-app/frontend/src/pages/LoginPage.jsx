import { useState } from 'react';
import { api, setToken } from '../api';
import { useLang } from '../i18n.jsx';

// Login page. Default owner account (from the README): owner / owner123
export default function LoginPage({ onLogin }) {
  const { t } = useLang();
  const [username, setUsername] = useState('owner');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      const data = await api('/auth/login', { method: 'POST', body: { username, password } });
      setToken(data.token);
      onLogin(data.user);
    } catch (err) { setError(err.message); }
  }

  return (
    <div className="center card">
      <h2>💊 Advance Pharmacy</h2>
      <p className="label">{t('Sign in to your pharmacy')}</p>
      {error && <div className="err">{error}</div>}
      <form onSubmit={submit}>
        <p><input style={{ width: '100%' }} placeholder={t('Username')} value={username} onChange={e => setUsername(e.target.value)} /></p>
        <p><input style={{ width: '100%' }} type="password" placeholder={t('Password')} value={password} onChange={e => setPassword(e.target.value)} /></p>
        <button className="btn" style={{ width: '100%' }}>{t('Log in')}</button>
      </form>
      <p className="hint">{t('First time? Default login is owner / owner123 — change it after you log in.')}</p>
    </div>
  );
}
