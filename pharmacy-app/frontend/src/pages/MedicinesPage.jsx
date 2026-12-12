import { useEffect, useState } from 'react';
import { api, money } from '../api';
import { useLang } from '../i18n.jsx';

const EMPTY = { name: '', generic_name: '', barcode: '', category: '', unit: 'tablet', buy_price: '', sale_price: '', supplier_id: '' };

export default function MedicinesPage() {
  const { t } = useLang();
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  function load() {
    api('/medicines').then(setRows).catch(e => setError(e.message));
    api('/suppliers').then(setSuppliers).catch(() => {});
  }
  useEffect(load, []);

  async function add(e) {
    e.preventDefault(); setError('');
    try {
      await api('/medicines', { method: 'POST', body: { ...form, supplier_id: form.supplier_id || null } });
      setForm(EMPTY);
      load();
    } catch (err) { setError(err.message); }
  }
  async function remove(id) {
    if (!confirm(t('Delete this medicine and its batches?'))) return;
    await api('/medicines/' + id, { method: 'DELETE' }); load();
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // The list search: name, generic name, barcode or category.
  const q = query.trim().toLowerCase();
  const shown = q ? rows.filter(m => [m.name, m.generic_name, m.barcode, m.category]
    .some(v => String(v || '').toLowerCase().includes(q))) : rows;

  return (
    <div>
      <h2>{t('Medicines')}</h2>
      {error && <div className="err">{error}</div>}
      <div className="card">
        <form className="inline" onSubmit={add}>
          <input placeholder={t('Name *')} value={form.name} onChange={set('name')} required />
          <input placeholder={t('Generic name')} value={form.generic_name} onChange={set('generic_name')} />
          <input placeholder={t('Barcode / QR code')} value={form.barcode} onChange={set('barcode')} />
          <input placeholder={t('Category')} value={form.category} onChange={set('category')} />
          <input placeholder={t('Unit')} value={form.unit} onChange={set('unit')} />
          <input placeholder={t('Buy price')} type="number" step="0.01" min="0" value={form.buy_price} onChange={set('buy_price')} />
          <input placeholder={t('Sell price')} type="number" step="0.01" min="0" value={form.sale_price} onChange={set('sale_price')} />
          <select value={form.supplier_id} onChange={set('supplier_id')}>
            <option value="">{t('Supplier…')}</option>
            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button className="btn">{t('Add medicine')}</button>
        </form>
      </div>
      <div className="card">
        <input className="search-big" placeholder={'🔍 ' + t('Search medicines…')} value={query} onChange={e => setQuery(e.target.value)} />
        <table><thead><tr><th>{t('Name')}</th><th>{t('Barcode')}</th><th>{t('Category')}</th><th>{t('Buy price')}</th><th>{t('Sell price')}</th><th>{t('Profit')}</th><th>{t('Stock')}</th><th></th></tr></thead>
          <tbody>{shown.map(m => {
            const profit = Number(m.sale_price) - Number(m.buy_price);
            const pct = Number(m.buy_price) > 0 ? Math.round(profit / Number(m.buy_price) * 100) : null;
            return <tr key={m.id}>
              <td><b>{m.name}</b><br /><small>{m.generic_name}</small></td>
              <td>{m.barcode || '—'}</td><td>{m.category}</td>
              <td>{money(m.buy_price)}</td><td>{money(m.sale_price)}</td>
              <td>{money(profit)}{pct !== null && <small> ({pct}%)</small>}</td>
              <td>{m.stock} {m.unit}</td>
              <td><button className="btn danger" onClick={() => remove(m.id)}>{t('Delete')}</button></td>
            </tr>;
          })}</tbody></table>
        {!rows.length && <p>{t('No medicines yet. Add the first one above.')}</p>}
        {rows.length > 0 && !shown.length && <p>{t('No medicines match your search.')}</p>}
      </div>
    </div>
  );
}
