import { useEffect, useRef, useState } from 'react';
import { api, money } from '../api';
import { useLang } from '../i18n.jsx';

// Returns: a customer brings a product back. Find the sale three ways:
//  1. Scan the product barcode (scanner types it + Enter) - the most
//     recent sale that still has that medicine returnable opens.
//  2. Type the sale / receipt number and open it.
//  3. Click a sale in the recent sales list.
// Then choose how many of each item come back. Processing the return
// puts the stock back onto the ORIGINAL batch it was sold from and
// refunds quantity x the price it was sold at.
export default function ReturnsPage() {
  const { t } = useLang();
  const [recent, setRecent] = useState([]);
  const [recentReturns, setRecentReturns] = useState([]);
  const [sale, setSale] = useState(null);
  const [qtys, setQtys] = useState({});
  const [reason, setReason] = useState('');
  const [scan, setScan] = useState('');
  const [saleNo, setSaleNo] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const scanRef = useRef(null);

  const keyOf = (it) => it.medicine_id + '-' + (it.batch_id || 0);

  function loadLists() {
    api('/sales/recent').then(setRecent).catch(() => {});
    api('/returns').then(setRecentReturns).catch(() => {});
  }
  useEffect(() => { loadLists(); scanRef.current?.focus(); }, []);

  async function openSale(id) {
    setError('');
    try {
      const s = await api('/sales/' + id);
      setSale(s);
      const q = {};
      for (const it of s.items) q[keyOf(it)] = it.returnable;
      setQtys(q);
      setReason('');
    } catch (e) {
      setSale(null);
      setError(t('Sale not found'));
    }
  }

  async function onScan(e) {
    e.preventDefault();
    const code = scan.trim();
    if (!code) return;
    setDone('');
    try {
      const r = await api('/sales/find-by-barcode/' + encodeURIComponent(code));
      setScan('');
      await openSale(r.saleId);
    } catch (err) {
      setSale(null);
      setError(t('No sale found for this barcode'));
    }
    scanRef.current?.focus();
  }

  async function onOpenSaleNo(e) {
    e.preventDefault();
    const id = Number(saleNo);
    if (!id) return;
    setDone('');
    await openSale(id);
  }

  async function processReturn() {
    setError(''); setDone('');
    const items = sale.items
      .map(it => ({ medicineId: it.medicine_id, batchId: it.batch_id, quantity: Number(qtys[keyOf(it)]) || 0, reason }))
      .filter(i => i.quantity > 0);
    if (!items.length) { setError(t('Choose at least one item to return')); return; }
    try {
      const r = await api('/returns', { method: 'POST', body: { saleId: sale.id, items } });
      const saleId = sale.id;
      loadLists();
      await openSale(saleId); // refresh sold / returned / returnable numbers
      setDone(t('Return complete. Refund:') + ' ' + money(r.refundTotal));
    } catch (err) { setError(err.message); }
  }

  const anyReturnable = sale && sale.items.some(it => it.returnable > 0);

  return (
    <div>
      <h2>{t('Returns')}</h2>
      {error && <div className="err">{error}</div>}
      {done && <div className="ok">{done}</div>}

      <div className="card" style={{ marginBottom: 12 }}>
        <form onSubmit={onScan}>
          <input ref={scanRef} className="search-big" style={{ marginBottom: 0 }}
            placeholder={'📷 ' + t('Scan a product barcode to find its sale')}
            value={scan} onChange={e => setScan(e.target.value)} />
        </form>
        <form onSubmit={onOpenSaleNo} style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <input type="number" min="1" style={{ maxWidth: 220 }}
            placeholder={t('Sale number')}
            value={saleNo} onChange={e => setSaleNo(e.target.value)} />
          <button className="btn" type="submit">{t('Open sale')}</button>
        </form>
      </div>

      {sale && (
        <div className="card" style={{ marginBottom: 12 }}>
          <h3>{t('Sale')} #{sale.id} · {String(sale.created_at).slice(0, 16)}
            {sale.customer_name ? ' · ' + sale.customer_name : ''} · {t('Total')}: {money(sale.total)}</h3>
          <table>
            <thead><tr>
              <th>{t('Medicine')}</th><th>{t('Batch')}</th><th>{t('Sold')}</th>
              <th>{t('Already returned')}</th><th>{t('Returnable')}</th><th>{t('Return qty')}</th>
            </tr></thead>
            <tbody>
              {sale.items.map(it => (
                <tr key={keyOf(it)}>
                  <td>{it.medicine_name}{it.barcode ? <small style={{ display: 'block' }}>{it.barcode}</small> : ''}</td>
                  <td>{it.batch_no || ''}</td>
                  <td>{it.quantity}</td>
                  <td>{it.returned}</td>
                  <td><b>{it.returnable}</b></td>
                  <td>
                    <input type="number" min="0" max={it.returnable} style={{ maxWidth: 90 }}
                      value={qtys[keyOf(it)] ?? 0}
                      onChange={e => setQtys(q => ({ ...q, [keyOf(it)]: e.target.value }))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <input style={{ flex: '1 1 220px' }} placeholder={t('Reason (optional)')}
              value={reason} onChange={e => setReason(e.target.value)} />
            <button className="btn" disabled={!anyReturnable} onClick={processReturn}>{t('Process return')}</button>
          </div>
        </div>
      )}

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
        <div className="card">
          <h3>{t('Recent sales')}</h3>
          {recent.map(s => (
            <button type="button" key={s.id} className="pos-item" onClick={() => { setDone(''); openSale(s.id); }}>
              <span><b>{t('Sale')} #{s.id}</b><small>{String(s.created_at).slice(0, 16)}{s.customer_name ? ' · ' + s.customer_name : ''}</small></span>
              <span>{money(s.total)} · {s.item_count} {t('items')}</span>
            </button>
          ))}
          {!recent.length && <p>{t('No recent sales yet.')}</p>}
        </div>
        <div className="card">
          <h3>{t('Recent returns')}</h3>
          {recentReturns.map(r => (
            <p key={r.id}>{r.medicine_name} × {r.quantity} — {t('Refund')}: <b>{money(r.amount)}</b>
              <small style={{ display: 'block' }}>{t('Sale')} #{r.sale_id} · {String(r.created_at).slice(0, 16)}{r.reason ? ' · ' + r.reason : ''}</small></p>
          ))}
          {!recentReturns.length && <p>{t('Nothing here yet.')}</p>}
        </div>
      </div>
    </div>
  );
}
