import { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';
import { useLang, Switchers } from './i18n.jsx';
import LoginPage from './pages/LoginPage.jsx';
import LicensePage from './pages/LicensePage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import MedicinesPage from './pages/MedicinesPage.jsx';
import BatchesPage from './pages/BatchesPage.jsx';
import POSPage from './pages/POSPage.jsx';
import ReturnsPage from './pages/ReturnsPage.jsx';
import ScannerPage from './pages/ScannerPage.jsx';
import { SuppliersPage, CustomersPage } from './pages/PeoplePages.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import SyncPage from './pages/SyncPage.jsx';

// Simple page switching with state (no router needed for a desktop app).
// The label is a translation key - it is shown in English or Pashto.
const NAV = [
  ['dashboard', '🏠', 'Dashboard'],
  ['medicines', '💊', 'Medicines'],
  ['batches', '📦', 'Stock / Batches'],
  ['pos', '🧾', 'Point of Sale'],
  ['returns', '↩️', 'Returns'],
  ['scanner', '📷', 'Scanner', 'scanner'],
  ['suppliers', '🚚', 'Suppliers'],
  ['customers', '👥', 'Customers'],
  ['reports', '📊', 'Reports'],
  ['sync', '☁️', 'Cloud Sync', 'cloudSync'],
  ['license', '🔑', 'License'],
];

export default function App() {
  const { t } = useLang();
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('dashboard');
  const [license, setLicense] = useState(null);
  const [ready, setReady] = useState(false);
  // Theme: 'light' or 'dark', remembered in localStorage ('ap-theme').
  const [theme, setTheme] = useState(() => localStorage.getItem('ap-theme') || 'light');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('ap-theme', theme);
  }, [theme]);
  const toggleTheme = () => setTheme(th => (th === 'dark' ? 'light' : 'dark'));

  // On start: if we already have a token, check the license state.
  useEffect(() => {
    if (!getToken()) { setReady(true); return; }
    api('/license/status')
      .then(s => { setUser({ username: 'staff' }); setLicense(s.license); if (s.locked) setPage('license'); })
      .catch(() => setToken(''))
      .finally(() => setReady(true));
  }, []);

  if (!ready) return <div className="center card">{t('Loading…')}</div>;
  if (!user) return (
    <div>
      <div className="switchers-float"><Switchers theme={theme} onToggleTheme={toggleTheme} /></div>
      <LoginPage onLogin={(u) => {
        setUser(u);
        api('/license/status').then(s => { setLicense(s.license); if (s.locked) setPage('license'); }).catch(() => {});
      }} />
    </div>
  );

  const locked = !license;
  const features = license?.features || [];

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>💊 Advance Pharmacy</h1>
        <p className="sub">{license ? license.customer + ' — ' + license.plan : t('No license')}</p>
        <Switchers theme={theme} onToggleTheme={toggleTheme} />
        {NAV.map(([id, icon, labelKey, feature]) => {
          const featureOff = feature && !features.includes(feature);
          const disabled = locked && id !== 'license';
          return (
            <button key={id} className={'nav' + (page === id ? ' active' : '')} disabled={disabled}
              onClick={() => setPage(id)}>
              {icon} {t(labelKey)}{(featureOff || disabled) && <span className="lock">🔒</span>}
            </button>
          );
        })}
        <button className="nav" onClick={() => { setToken(''); setUser(null); }}>🚪 {t('Log out')}</button>
      </aside>
      <main className="main">
        {page === 'license' && <LicensePage onActivated={(lic) => { setLicense(lic); setPage('dashboard'); }} />}
        {!locked && page === 'dashboard' && <DashboardPage />}
        {!locked && page === 'medicines' && <MedicinesPage />}
        {!locked && page === 'batches' && <BatchesPage />}
        {!locked && page === 'pos' && <POSPage />}
        {!locked && page === 'returns' && <ReturnsPage />}
        {!locked && page === 'scanner' && <ScannerPage />}
        {!locked && page === 'suppliers' && <SuppliersPage />}
        {!locked && page === 'customers' && <CustomersPage />}
        {!locked && page === 'reports' && <ReportsPage />}
        {!locked && page === 'sync' && <SyncPage />}
        {locked && page !== 'license' && <div className="warn">{t('The app is locked. Activate a license first.')}</div>}
      </main>
    </div>
  );
}
