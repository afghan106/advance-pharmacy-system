import { useEffect, useState } from 'react';
import { api, money } from '../api';
import { useLang } from '../i18n.jsx';

export default function ReportsPage() {
  const { t } = useLang();
  const [r, setR] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/reports/summary').then(setR).catch(e => setError(e.message)); }, []);
  if (error) return <div className="err">{error}</div>;
  if (!r) return <div className="card">{t('Loading…')}</div>;
  return (
    <div>
      <h2>{t('Reports')}</h2>
      <div className="card"><h3>{t('Daily sales (last 14 days)')}</h3>
        <table><thead><tr><th>{t('Day')}</th><th>{t('Sales')}</th><th>{t('Total')}</th></tr></thead>
          <tbody>{r.daily.map(d => <tr key={d.day}><td>{d.day}</td><td>{d.sales}</td><td>{money(d.total)}</td></tr>)}</tbody></table>
        {!r.daily.length && <p>{t('No sales yet.')}</p>}
      </div>
      {r.returns && <div className="card"><h3>{t('Returns (refund total)')}</h3>
        <p>{t('Total')}: <b>{money(r.returns.total)}</b></p>
      </div>}
      <div className="card"><h3>{t('Low stock (≤ 10)')}</h3>
        {r.lowStock.map(m => <p key={m.id}>{m.name} — <b>{m.stock}</b> {t('left')}</p>)}
        {!r.lowStock.length && <p>{t('Nothing is low. Good.')}</p>}
      </div>
      <div className="card"><h3>{t('Expiring in 30 days')}</h3>
        {r.expiringSoon.map(b => <p key={b.id}>{b.medicine_name} — {t('Batch')} {b.batch_no}, {b.quantity} {t('left')}, {t('expires')} <b>{b.expiry_date}</b></p>)}
        {!r.expiringSoon.length && <p>{t('Nothing expiring soon.')}</p>}
      </div>
    </div>
  );
}
