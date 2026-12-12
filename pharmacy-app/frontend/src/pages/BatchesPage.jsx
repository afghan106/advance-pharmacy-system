import { useEffect, useState } from 'react';
import { api, money } from '../api';
import { useLang } from '../i18n.jsx';

// Stock is kept in batches, each with its own expiry date.
// Selling always uses the batch that expires first (FEFO).
// Note: each batch also has its own cost_price (what that delivery
// cost). The medicine itself has a buy_price too (see Medicines page).
export default function BatchesPage() {
  const { t } = useLang();
  const [batches, setBatches] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [form, setForm] = useState({ medicine_id: '', batch_no: '', quantity: '', cost_price: '', expiry_date: '' });
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  function load() {
    api('/batches').then(setBatches).catch(e => setError(e.message));
    api('/medicines').then(setMedicines).catch(() => {});
  }
  useEffect(load, []);

  async function add(e) {
    e.preventDefault(); setError('');
    try { await api('/batches', { method: 'POST', body: form }); load(); }
    catch (err) { setError(err.message); }
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const soon = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);

  // Search: medicine name, medicine barcode, or batch number.
  const q = query.trim().toLowerCase();
  const shown = q ? batches.filter(b => [b.medicine_name, b.medicine_barcode, b.batch_no]
    .some(v => String(v || '').toLowerCase().includes(q))) : batches;

  return (
    <div>
      <h2>{t('Stock / Batches')}</h2>
      {error && <div className="err">{error}</div>}
      <div className="card">
        <form className="inline" onSubmit={add}>
          <select value={form.medicine_id} onChange={set('medicine_id')} required>
            <option value="">{t('Medicine…')}</option>
            {medicines.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <input placeholder={t('Batch no')} value={form.batch_no} onChange={set('batch_no')} />
          <input placeholder={t('Quantity')} type="number" value={form.quantity} onChange={set('quantity')} required />
          <input placeholder={t('Cost price')} type="number" step="0.01" value={form.cost_price} onChange={set('cost_price')} />
          <label>{t('Expiry')} <input type="date" value={form.expiry_date} onChange={set('expiry_date')} required /></label>
          <button className="btn">{t('Add stock')}</button>
        </form>
      </div>
      <div className="card">
        <input className="search-big" placeholder={'🔍 ' + t('Search stock…')} value={query} onChange={e => setQuery(e.target.value)} />
        <table><thead><tr><th>{t('Medicine')}</th><th>{t('Batch')}</th><th>{t('Qty left')}</th><th>{t('Cost')}</th><th>{t('Expiry')}</th></tr></thead>
          <tbody>{shown.map(b => <tr key={b.id} className={b.expiry_date <= soon ? 'row-warn' : ''}>
            <td>{b.medicine_name}</td><td>{b.batch_no}</td><td>{b.quantity}</td><td>{money(b.cost_price)}</td>
            <td>{b.expiry_date}{b.expiry_date <= soon && ' ⚠️ ' + t('expiring soon')}</td>
          </tr>)}</tbody></table>
        {!batches.length && <p>{t('No stock yet. Add a batch above when medicines arrive.')}</p>}
        {batches.length > 0 && !shown.length && <p>{t('No batches match your search.')}</p>}
      </div>
    </div>
  );
}
