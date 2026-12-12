import { useEffect, useRef, useState } from 'react';
import { api, money } from '../api';
import { useLang } from '../i18n.jsx';

// Barcode / QR scanner page - a PAID option.
// It only works when the license includes the "scanner" feature.
// A USB/Bluetooth scanner acts like a keyboard: it types the code and
// presses Enter, so this page listens for that. You can also use a
// camera app and paste/type the code by hand.
export default function ScannerPage() {
  const { t } = useLang();
  const [code, setCode] = useState('');
  const [med, setMed] = useState(null);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const [sold, setSold] = useState('');
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  async function lookup(e) {
    e.preventDefault();
    setError(''); setMed(null); setSold('');
    try {
      setMed(await api('/scanner/lookup/' + encodeURIComponent(code.trim())));
    } catch (err) {
      if (err.code === 'FEATURE_NOT_LICENSED') setLocked(true);
      setError(err.message);
    }
    setCode('');
    inputRef.current?.focus();
  }

  async function sellOne() {
    setError(''); setSold('');
    try {
      const sale = await api('/sales', { method: 'POST', body: { items: [{ medicine_id: med.id, quantity: 1 }], paid: med.sale_price } });
      setSold(t('Sold') + ' 1 × ' + med.name + ' (#' + sale.id + ')');
      setMed({ ...med, stock: med.stock - 1 });
    } catch (err) { setError(err.message); }
  }

  if (locked) return (
    <div>
      <h2>📷 {t('Barcode / QR Scanner')}</h2>
      <div className="warn">{t('This option is locked. It is not included in your license. Contact the developer and ask them to activate the scanner option in your license — you will get a new license key, paste it on the License page, and this page will open. No reinstall needed.')}</div>
      {error && <div className="err">{error}</div>}
    </div>
  );

  return (
    <div>
      <h2>📷 {t('Barcode / QR Scanner')}</h2>
      <div className="card">
        <form onSubmit={lookup}>
          <input ref={inputRef} style={{ width: '100%', fontSize: 18 }} placeholder={t('Scan the barcode / QR code, or type it and press Enter')}
            value={code} onChange={e => setCode(e.target.value)} />
        </form>
        <p className="hint">{t('Tip: click in the box, then scan with your USB/Bluetooth scanner. It types the code and presses Enter by itself.')}</p>
        {error && <div className="err">{error}</div>}
        {sold && <div className="ok">{sold}</div>}
        {med && <div className="ok">
          <b>{med.name}</b> — {money(med.sale_price)} — {t('Stock')}: {med.stock} {med.unit}
          <p><button className="btn" disabled={med.stock <= 0} onClick={sellOne}>{t('Sell 1 now')}</button></p>
        </div>}
      </div>
    </div>
  );
}
