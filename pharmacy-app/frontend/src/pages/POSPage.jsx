import { useEffect, useRef, useState } from 'react';
import { api, money } from '../api';
import { useLang } from '../i18n.jsx';

// Point of Sale: two ways to add a medicine to the bill.
//  1. The big SCAN box at the top: a USB/Bluetooth scanner types the
//     barcode and presses Enter - the medicine goes into the cart at
//     once, with an "Added:" confirmation line. Typing a barcode by
//     hand + Enter works the same way.
//  2. The search box below it: search by name, generic name or
//     barcode, click a result - or press Enter - to add it.
// Selling itself is unchanged: stock goes down automatically
// (oldest-expiry batch first, FEFO) and a receipt is shown.
export default function POSPage() {
  const { t } = useLang();
  const [medicines, setMedicines] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [cart, setCart] = useState([]); // [{medicine_id, name, price, quantity}]
  const [customerId, setCustomerId] = useState('');
  const [query, setQuery] = useState('');
  const [scan, setScan] = useState('');
  const [scanMsg, setScanMsg] = useState(null); // { type: 'ok'|'err', text }
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const searchRef = useRef(null);
  const scanRef = useRef(null);

  function load() {
    api('/medicines').then(setMedicines).catch(e => setError(e.message));
    api('/customers').then(setCustomers).catch(() => {});
  }
  // The scan box is the main input on this page: focus it on open.
  useEffect(() => { load(); scanRef.current?.focus(); }, []);

  function addToCart(m) {
    if (!m || m.stock <= 0) return;
    setReceipt(null);
    setCart(c => {
      const found = c.find(i => i.medicine_id === m.id);
      if (found) return c.map(i => i.medicine_id === m.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...c, { medicine_id: m.id, name: m.name, price: m.sale_price, quantity: 1 }];
    });
  }
  function removeFromCart(id) { setCart(c => c.filter(i => i.medicine_id !== id)); }

  // The search filters the list already loaded in this page, so it is
  // instant while typing. (The backend also supports /medicines?q= .)
  const q = query.trim().toLowerCase();
  const results = (q
    ? medicines.filter(m => [m.name, m.generic_name, m.barcode]
        .some(v => String(v || '').toLowerCase().includes(q)))
    : medicines).slice(0, 30);

  // Scan box: the code must match a barcode EXACTLY. Add 1 to the cart
  // and say what happened, then clear the box and focus it again so the
  // next scan can come straight away.
  function onScan(e) {
    e.preventDefault();
    const code = scan.trim().toLowerCase();
    if (!code) return;
    const m = medicines.find(x => String(x.barcode || '').toLowerCase() === code);
    if (!m) {
      setScanMsg({ type: 'err', text: t('Barcode not found') });
    } else if (m.stock <= 0) {
      setScanMsg({ type: 'err', text: m.name + ' — ' + t('out of stock') });
    } else {
      addToCart(m);
      setScanMsg({ type: 'ok', text: t('Added:') + ' ' + m.name });
    }
    setScan('');
    scanRef.current?.focus();
  }

  // Enter: an exact barcode match wins (that is what a scanner sends),
  // otherwise the first result is added.
  function onSearchEnter(e) {
    e.preventDefault();
    if (!q) return;
    const byBarcode = medicines.find(m => String(m.barcode || '').toLowerCase() === q);
    addToCart(byBarcode || results[0]);
    setQuery('');
    searchRef.current?.focus();
  }

  async function sell() {
    setError('');
    try {
      const sale = await api('/sales', {
        method: 'POST',
        body: { items: cart.map(i => ({ medicine_id: i.medicine_id, quantity: i.quantity })), customer_id: customerId || null, paid: total },
      });
      setReceipt(sale); setCart([]); load();
      scanRef.current?.focus();
    } catch (err) { setError(err.message); }
  }

  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  return (
    <div>
      <h2>{t('Point of Sale (POS)')}</h2>
      {error && <div className="err">{error}</div>}
      <div className="card" style={{ marginBottom: 12 }}>
        <form onSubmit={onScan}>
          <input ref={scanRef} className="search-big" style={{ marginBottom: 0 }}
            placeholder={'📷 ' + t('Scan barcode to add to cart')}
            value={scan} onChange={e => setScan(e.target.value)} />
        </form>
        {scanMsg && <div className={scanMsg.type === 'ok' ? 'ok' : 'err'} style={{ marginBottom: 0 }}>{scanMsg.text}</div>}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        <div className="card">
          <form onSubmit={onSearchEnter}>
            <input ref={searchRef} className="search-big" style={{ marginBottom: 0 }}
              placeholder={'🔍 ' + t('Search medicine by name, generic or barcode…')}
              value={query} onChange={e => setQuery(e.target.value)} />
          </form>
          <div className="pos-results">
            {results.map(m => (
              <button type="button" key={m.id} className="pos-item" disabled={m.stock <= 0} onClick={() => addToCart(m)}>
                <span><b>{m.name}</b><small>{m.generic_name || ''}{m.barcode ? ' · ' + m.barcode : ''}</small></span>
                <span>{money(m.sale_price)} · {t('Stock')}: {m.stock <= 0 ? t('out of stock') : m.stock}</span>
              </button>
            ))}
            {q && !results.length && <p>{t('No medicine found.')}</p>}
            {!medicines.length && <p>{t('No medicines yet.')}</p>}
          </div>
        </div>
        <div className="card">
          <h3>{t('Bill')}</h3>
          <select value={customerId} onChange={e => setCustomerId(e.target.value)}>
            <option value="">{t('Walk-in customer')}</option>
            {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <table><tbody>
            {cart.map(i => <tr key={i.medicine_id}>
              <td>{i.name} × {i.quantity}</td><td>{money(i.price * i.quantity)}</td>
              <td><button className="btn danger" onClick={() => removeFromCart(i.medicine_id)}>✕</button></td>
            </tr>)}
          </tbody></table>
          <p><b>{t('Total')}: {money(total)}</b></p>
          <button className="btn" disabled={!cart.length} onClick={sell}>{t('Complete sale')}</button>
          {receipt && <div className="ok">
            <b>{t('Receipt — sale')} #{receipt.id}</b><br />
            {receipt.items?.map((it, ix) => <span key={ix}>{it.medicine_name} × {it.quantity} = {money(it.price * it.quantity)}<br /></span>)}
            {t('Total paid:')} <b>{money(receipt.total)}</b>
          </div>}
        </div>
      </div>
    </div>
  );
}
