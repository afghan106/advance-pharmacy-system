import { useEffect, useState } from 'react';
import { api } from '../api';
import { useLang } from '../i18n.jsx';

// Suppliers and Customers share the same simple pattern:
// a form to add, a table to view, and a delete button.
// The title arrives as a translation key ('Suppliers' / 'Customers').
function PeoplePage({ titleKey, endpoint, extraFields }) {
  const { t } = useLang();
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '' });
  const [error, setError] = useState('');

  function load() { api(endpoint).then(setRows).catch(e => setError(e.message)); }
  useEffect(load, []);

  async function add(e) {
    e.preventDefault(); setError('');
    try {
      await api(endpoint, { method: 'POST', body: form });
      setForm({ name: '', phone: '', email: '', address: '' });
      load();
    } catch (err) { setError(err.message); }
  }
  async function remove(id) { await api(endpoint + '/' + id, { method: 'DELETE' }); load(); }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <h2>{t(titleKey)}</h2>
      {error && <div className="err">{error}</div>}
      <div className="card">
        <form className="inline" onSubmit={add}>
          <input placeholder={t('Name *')} value={form.name} onChange={set('name')} required />
          <input placeholder={t('Phone')} value={form.phone} onChange={set('phone')} />
          {extraFields.includes('email') && <input placeholder={t('Email')} value={form.email} onChange={set('email')} />}
          <input placeholder={t('Address')} value={form.address} onChange={set('address')} />
          <button className="btn">{t('Add')}</button>
        </form>
      </div>
      <div className="card">
        <table><thead><tr><th>{t('Name')}</th><th>{t('Phone')}</th>{extraFields.includes('email') && <th>{t('Email')}</th>}<th>{t('Address')}</th><th></th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.id}><td><b>{r.name}</b></td><td>{r.phone}</td>
            {extraFields.includes('email') && <td>{r.email}</td>}<td>{r.address}</td>
            <td><button className="btn danger" onClick={() => remove(r.id)}>{t('Delete')}</button></td></tr>)}</tbody></table>
        {!rows.length && <p>{t('Nothing here yet.')}</p>}
      </div>
    </div>
  );
}

export function SuppliersPage() { return <PeoplePage titleKey="Suppliers" endpoint="/suppliers" extraFields={['email']} />; }
export function CustomersPage() { return <PeoplePage titleKey="Customers" endpoint="/customers" extraFields={[]} />; }
