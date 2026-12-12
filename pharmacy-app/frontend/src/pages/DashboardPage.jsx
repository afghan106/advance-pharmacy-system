import { useEffect, useState } from 'react';
import { api, money } from '../api';
import { useLang } from '../i18n.jsx';

// A small bar chart drawn with plain SVG (no chart library, so the
// app stays light and works fully offline). Colors come from the CSS
// variables, so the chart follows the light/dark theme.
function SalesBarChart({ data }) {
  const W = 640, H = 190, PAD_B = 24, PAD_T = 22;
  const max = Math.max(...data.map(d => d.total), 1);
  const step = W / data.length;
  const barW = Math.min(64, step * 0.6);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img">
      {data.map((d, i) => {
        const h = Math.max(2, (d.total / max) * (H - PAD_B - PAD_T));
        const x = i * step + (step - barW) / 2;
        const y = H - PAD_B - h;
        return (
          <g key={d.date}>
            <rect x={x} y={y} width={barW} height={h} rx="5" fill="var(--accent)" />
            <text x={x + barW / 2} y={y - 6} textAnchor="middle" fontSize="12" fill="var(--text)">{money(d.total)}</text>
            <text x={x + barW / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--muted)">{d.date.slice(5)}</text>
          </g>
        );
      })}
    </svg>
  );
}

// Top medicines as horizontal bars (bar length = quantity sold).
function TopMedicinesBars({ rows }) {
  const max = Math.max(...rows.map(r => r.qty), 1);
  return (
    <div>
      {rows.map(r => (
        <div className="topbar-row" key={r.name}>
          <span className="topbar-name">{r.name}</span>
          <span className="topbar-track"><span className="topbar-fill" style={{ display: 'block', width: (r.qty / max * 100) + '%' }} /></span>
          <span><b>{r.qty}</b> · {money(r.total)}</span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { t } = useLang();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/dashboard').then(setD).catch(e => setError(e.message)); }, []);
  if (error) return <div className="err">{error}</div>;
  if (!d) return <div className="card">{t('Loading…')}</div>;
  // Safety: if the backend is an older version it may not send the new
  // chart fields yet. Default every list to empty so the page can never
  // crash on a missing field - it just shows the empty messages.
  const sales7 = Array.isArray(d.salesLast7Days) ? d.salesLast7Days : [];
  const top = Array.isArray(d.topMedicines) ? d.topMedicines : [];
  const low = Array.isArray(d.lowStock) ? d.lowStock : [];
  const exp = Array.isArray(d.expiring) ? d.expiring : [];
  const licFeatures = (d.license && Array.isArray(d.license.features)) ? d.license.features : [];
  return (
    <div>
      <h2>{t('Dashboard')}</h2>

      <div className="grid">
        <div className="card"><div className="label">{t("Today's sales")}</div><div className="metric">{money(d.todaySalesTotal)}</div><div>{d.todaySalesCount} {t('sales')}</div></div>
        <div className="card"><div className="label">{t('Sales (last 30 days)')}</div><div className="metric">{money(d.salesLast30DaysTotal)}</div></div>
        <div className="card"><div className="label">{t('Estimated profit (30 days)')}</div><div className="metric">{money(d.profitEstimate)}</div></div>
        <div className="card"><div className="label">{t('Stock value (buy price)')}</div><div className="metric">{money(d.stockValueBuy)}</div></div>
        <div className="card"><div className="label">{t('Stock value (sell price)')}</div><div className="metric">{money(d.stockValueSell)}</div></div>
        <div className="card"><div className="label">{t('Medicines')}</div><div className="metric">{d.medicineCount}</div></div>
        <div className="card"><div className="label">{t('Low stock (≤10)')}</div><div className="metric">{d.lowStockCount}</div></div>
        <div className="card"><div className="label">{t('Expiring in 30 days')}</div><div className="metric">{d.expiringCount}</div></div>
      </div>

      <div className="card">
        <h3>{t('Sales — last 7 days')}</h3>
        {sales7.length ? <SalesBarChart data={sales7} /> : <p>{t('No sales yet.')}</p>}
      </div>

      <div className="card">
        <h3>{t('Top medicines (last 30 days)')}</h3>
        {top.length ? <TopMedicinesBars rows={top} /> : <p>{t('No sales yet.')}</p>}
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <div className="card">
          <h3>{t('Low stock')}</h3>
          {low.length ? (
            <table><thead><tr><th>{t('Medicine')}</th><th>{t('Qty')}</th></tr></thead>
              <tbody>{low.map(m => <tr key={m.id}><td>{m.name}</td><td><b>{m.qty}</b></td></tr>)}</tbody></table>
          ) : <p>{t('Nothing is low. Good.')}</p>}
        </div>
        <div className="card">
          <h3>{t('Expiring soon')}</h3>
          {exp.length ? (
            <table><thead><tr><th>{t('Medicine')}</th><th>{t('Batch')}</th><th>{t('Expiry')}</th><th>{t('Qty')}</th></tr></thead>
              <tbody>{exp.map((b, i) => <tr key={i}><td>{b.medicine}</td><td>{b.batch}</td><td>{b.expiry}</td><td>{b.qty}</td></tr>)}</tbody></table>
          ) : <p>{t('Nothing expiring soon.')}</p>}
        </div>
      </div>

      {d.license && <div className="card"><span className="label">{t('License:')} </span>
        <b>{d.license.customer}</b> — {d.license.plan} {t('plan')}
        {d.license.expiresAt ? ' — ' + t('expires') + ' ' + String(d.license.expiresAt).slice(0, 10) : ' — ' + t('never expires')}
        <div style={{ marginTop: 6 }}>
          <span className={'tag' + (licFeatures.includes('scanner') ? '' : ' off')}>📷 {t('Scanner')} {licFeatures.includes('scanner') ? t('ON') : t('OFF')}</span>
          <span className={'tag' + (licFeatures.includes('cloudSync') ? '' : ' off')}>☁️ {t('Cloud Sync')} {licFeatures.includes('cloudSync') ? t('ON') : t('OFF')}</span>
        </div>
      </div>}
    </div>
  );
}
