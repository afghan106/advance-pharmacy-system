// ============================================================
//  Languages: English and Pashto (پښتو).
//  - The English text is the key: t('Dashboard') -> "Dashboard"
//    in English, "ډشبورډ" in Pashto.
//  - Only app words are translated. Names that come from the
//    database (medicine names, customer names...) stay as typed.
//  - The choice is saved in localStorage ('ap-lang').
//  - Pashto is a right-to-left language, so when it is chosen we
//    also set the page direction to RTL.
// ============================================================
import { createContext, useContext, useEffect, useState } from 'react';

// Every English phrase the app can show. The English dictionary is
// built from this list automatically (each phrase means itself).
const PHRASES = [
  // Navigation / app shell
  'Dashboard', 'Medicines', 'Stock / Batches', 'Point of Sale', 'Returns', 'Scanner',
  'Suppliers', 'Customers', 'Reports', 'Cloud Sync', 'License', 'Log out',
  'No license', 'Loading…', 'The app is locked. Activate a license first.',
  'Dark mode', 'Light mode',
  // Common words
  'Delete', 'Add', 'Save', 'Name', 'Phone', 'Email', 'Address', 'Total',
  'Stock', 'Qty', 'Batch', 'Expiry', 'Medicine', 'ON', 'OFF', 'plan', 'expires',
  // Login page
  'Sign in to your pharmacy', 'Username', 'Password', 'Log in',
  'First time? Default login is owner / owner123 — change it after you log in.',
  // Dashboard
  "Today's sales", 'sales', 'Sales (last 30 days)', 'Estimated profit (30 days)',
  'Stock value (buy price)', 'Stock value (sell price)', 'Low stock (≤10)',
  'Expiring in 30 days', 'Sales — last 7 days', 'Top medicines (last 30 days)',
  'Low stock', 'Expiring soon', 'Nothing is low. Good.', 'Nothing expiring soon.',
  'License:',
  // Medicines page
  'Add medicine', 'Name *', 'Generic name', 'Barcode / QR code', 'Category',
  'Unit', 'Buy price', 'Sell price', 'Supplier…', 'Barcode', 'Profit',
  'Search medicines…', 'No medicines yet. Add the first one above.',
  'Delete this medicine and its batches?', 'No medicines match your search.',
  // Stock / Batches page
  'Add stock', 'Medicine…', 'Batch no', 'Quantity', 'Cost price', 'Qty left',
  'Cost', 'expiring soon', 'Search stock…',
  'No stock yet. Add a batch above when medicines arrive.',
  'No batches match your search.',
  // Point of Sale
  'Point of Sale (POS)', 'Search medicine by name, generic or barcode…',
  'Bill', 'Walk-in customer', 'Complete sale', 'Receipt — sale', 'Total paid:',
  'No medicines yet.', 'No medicine found.', 'out of stock',
  'Scan barcode to add to cart', 'Added:', 'Barcode not found',
  // Returns page
  'Returns', 'Scan a product barcode to find its sale',
  'No sale found for this barcode', 'Sale number', 'Open sale',
  'Recent sales', 'Sale', 'Sale not found', 'Already returned', 'Returnable',
  'Return qty', 'Reason (optional)', 'Process return',
  'Return complete. Refund:', 'No recent sales yet.', 'Recent returns',
  'Refund', 'items', 'Choose at least one item to return',
  // Scanner page
  'Barcode / QR Scanner', 'Scan the barcode / QR code, or type it and press Enter',
  'Tip: click in the box, then scan with your USB/Bluetooth scanner. It types the code and presses Enter by itself.',
  'Sell 1 now', 'Sold',
  'This option is locked. It is not included in your license. Contact the developer and ask them to activate the scanner option in your license — you will get a new license key, paste it on the License page, and this page will open. No reinstall needed.',
  // Suppliers / Customers pages
  'Nothing here yet.',
  // Reports page
  'Daily sales (last 14 days)', 'Day', 'Sales', 'No sales yet.',
  'Low stock (≤ 10)', 'left', 'Returns (refund total)',
  // Cloud Sync page
  'Cloud server URL', 'Changes waiting to sync:', 'last sync:', 'never',
  'Push changes to cloud', 'Pull / check cloud', 'Cloud URL saved.',
  'This option is locked. It is not included in your license. Contact the developer to activate the cloudSync option in your license.',
  'For testing on your own computer, the project includes a small cloud server in the cloud-server folder — run it and use http://localhost:4750 here.',
  // License page
  "This computer's Hardware ID",
  'Send this ID to the developer. Your license only works on this computer.',
  'Faster way — your activation request code', 'Copy activation request',
  'Send this code to the developer instead of typing the ID. Their License Creator reads it and fills your Hardware ID automatically.',
  'Active license:', 'never expires', 'This app is locked.',
  'There is no active license yet — paste a license key below to unlock it.',
  'Paste the license key from the developer here', 'Activate license',
  'Activation request copied. Send it to the developer (WhatsApp, email, USB - any way).',
  'Copy failed - select the request code text and copy it manually.',
  'License activated for',
];

// Pashto translations, one per phrase above (same order is NOT needed -
// each line says: 'English phrase': 'Pashto text').
const ps = {
  // Navigation / app shell
  'Dashboard': 'ډشبورډ',
  'Medicines': 'درمل',
  'Stock / Batches': 'زیرمه / بستې',
  'Point of Sale': 'د خرڅلاو ځای',
  'Returns': 'بېرته ورکول',
  'Scanner': 'سکېنر',
  'Suppliers': 'عرضه کوونکي',
  'Customers': 'پېرودونکي',
  'Reports': 'راپورونه',
  'Cloud Sync': 'کلاوډ همغږي',
  'License': 'جواز',
  'Log out': 'وتل',
  'No license': 'جواز نشته',
  'Loading…': 'بارېږي…',
  'The app is locked. Activate a license first.': 'اپ تړل شوی دی. لومړی جواز فعال کړئ.',
  'Dark mode': 'تیاره بڼه',
  'Light mode': 'روښانه بڼه',
  // Common words
  'Delete': 'ړنګول',
  'Add': 'زیات کړئ',
  'Save': 'خوندي کړئ',
  'Name': 'نوم',
  'Phone': 'ټیلیفون',
  'Email': 'برېښنالیک',
  'Address': 'پته',
  'Total': 'ټول',
  'Stock': 'زیرمه',
  'Qty': 'شمېر',
  'Batch': 'بسته',
  'Expiry': 'د ختمېدو نېټه',
  'Medicine': 'درمل',
  'ON': 'فعال',
  'OFF': 'بند',
  'plan': 'پلان',
  'expires': 'ختمېږي',
  // Login page
  'Sign in to your pharmacy': 'خپل درملتون ته ننوځئ',
  'Username': 'کارن نوم',
  'Password': 'پټنوم',
  'Log in': 'ننوتل',
  'First time? Default login is owner / owner123 — change it after you log in.': 'لومړی ځل؟ اصلي ننوتل owner / owner123 دي — له ننوتلو وروسته یې بدل کړئ.',
  // Dashboard
  "Today's sales": 'د نن خرڅلاو',
  'sales': 'خرڅلاو',
  'Sales (last 30 days)': 'خرڅلاو (تېرې ۳۰ ورځې)',
  'Estimated profit (30 days)': 'اټکلي ګټه (۳۰ ورځې)',
  'Stock value (buy price)': 'د زیرمې ارزښت (د اخیستو بیه)',
  'Stock value (sell price)': 'د زیرمې ارزښت (د خرڅلاو بیه)',
  'Low stock (≤10)': 'کمه زیرمه (≤۱۰)',
  'Expiring in 30 days': 'په ۳۰ ورځو کې ختمېدونکي',
  'Sales — last 7 days': 'خرڅلاو — تېرې ۷ ورځې',
  'Top medicines (last 30 days)': 'غوره درمل (تېرې ۳۰ ورځې)',
  'Low stock': 'کمه زیرمه',
  'Expiring soon': 'ژر ختمېدونکي',
  'Nothing is low. Good.': 'هېڅ شی کم نه دی. ښه ده.',
  'Nothing expiring soon.': 'ژر هېڅ شی نه ختمېږي.',
  'License:': 'جواز:',
  // Medicines page
  'Add medicine': 'درمل زیات کړئ',
  'Name *': 'نوم *',
  'Generic name': 'جنریک نوم',
  'Barcode / QR code': 'بارکوډ / QR کوډ',
  'Category': 'کټګوري',
  'Unit': 'واحد',
  'Buy price': 'د اخیستو بیه',
  'Sell price': 'د خرڅلاو بیه',
  'Supplier…': 'عرضه کوونکی…',
  'Barcode': 'بارکوډ',
  'Profit': 'ګټه',
  'Search medicines…': 'درمل ولټوئ…',
  'No medicines yet. Add the first one above.': 'تر اوسه درمل نشته. لومړی یې پورته زیات کړئ.',
  'Delete this medicine and its batches?': 'دا درمل او بستې یې ړنګې کړئ؟',
  'No medicines match your search.': 'ستاسو لټون سره سم درمل ونه موندل شول.',
  // Stock / Batches page
  'Add stock': 'زیرمه زیاته کړئ',
  'Medicine…': 'درمل…',
  'Batch no': 'د بستې شمېره',
  'Quantity': 'شمېر',
  'Cost price': 'د لګښت بیه',
  'Qty left': 'پاتې شمېر',
  'Cost': 'لګښت',
  'expiring soon': 'ژر ختمېږي',
  'Search stock…': 'زیرمه ولټوئ…',
  'No stock yet. Add a batch above when medicines arrive.': 'تر اوسه زیرمه نشته. کله چې درمل راشي، پورته یوه بسته زیاته کړئ.',
  'No batches match your search.': 'ستاسو لټون سره سم بسته ونه موندل شوه.',
  // Point of Sale
  'Point of Sale (POS)': 'د خرڅلاو ځای (POS)',
  'Search medicine by name, generic or barcode…': 'درمل د نوم، جنریک نوم یا بارکوډ په واسطه ولټوئ…',
  'Bill': 'بیل',
  'Walk-in customer': 'عام پېرودونکی',
  'Complete sale': 'خرڅلاو بشپړ کړئ',
  'Receipt — sale': 'رسید — خرڅلاو',
  'Total paid:': 'ټول ورکړل شوي:',
  'No medicines yet.': 'تر اوسه درمل نشته.',
  'No medicine found.': 'درمل ونه موندل شو.',
  'out of stock': 'زیرمه نشته',
  'Scan barcode to add to cart': 'بارکوډ سکېن کړئ تر څو بیل ته یې زیات کړئ',
  'Added:': 'زیات شو:',
  'Barcode not found': 'بارکوډ ونه موندل شو',
  // Returns page
  'Scan a product barcode to find its sale': 'د محصول بارکوډ سکېن کړئ تر څو یې خرڅلاو ومومئ',
  'No sale found for this barcode': 'د دې بارکوډ لپاره خرڅلاو ونه موندل شو',
  'Sale number': 'د خرڅلاو شمېره',
  'Open sale': 'خرڅلاو پرانیزئ',
  'Recent sales': 'وروستي خرڅلاوونه',
  'Sale': 'خرڅلاو',
  'Sale not found': 'خرڅلاو ونه موندل شو',
  'Already returned': 'دمخه بېرته ورکړل شوي',
  'Returnable': 'د بېرته ورکولو وړ',
  'Return qty': 'د بېرته ورکولو شمېر',
  'Reason (optional)': 'علت (اختیاري)',
  'Process return': 'بېرته ورکول بشپړ کړئ',
  'Return complete. Refund:': 'بېرته ورکول بشپړ شو. بېرته ورکړل شوې پیسې:',
  'No recent sales yet.': 'تر اوسه وروستي خرڅلاوونه نشته.',
  'Recent returns': 'وروستي بېرته ورکول',
  'Refund': 'بېرته ورکړل شوې پیسې',
  'items': 'توکي',
  'Choose at least one item to return': 'لږ تر لږه یو توکی د بېرته ورکولو لپاره وټاکئ',
  // Scanner page
  'Barcode / QR Scanner': 'بارکوډ / QR سکېنر',
  'Scan the barcode / QR code, or type it and press Enter': 'بارکوډ / QR کوډ سکېن کړئ، یا یې ولیکئ او Enter ووهئ',
  'Tip: click in the box, then scan with your USB/Bluetooth scanner. It types the code and presses Enter by itself.': 'لارښوونه: په بکس کې کلیک وکړئ، بیا په خپل USB/Bluetooth سکېنر سکېن کړئ. دا پخپله کوډ لیکي او Enter وهي.',
  'Sell 1 now': 'همدا اوس ۱ وپلورئ',
  'Sold': 'وپلورل شو',
  'This option is locked. It is not included in your license. Contact the developer and ask them to activate the scanner option in your license — you will get a new license key, paste it on the License page, and this page will open. No reinstall needed.': 'دا اختیار تړل شوی دی. دا ستاسو په جواز کې نشته. له پراختیا ورکوونکي سره اړیکه ونیسئ او ورته ووایئ چې ستاسو په جواز کې د سکېنر اختیار فعال کړي — تاسو ته به نوې کیلي درکړي، هغه د جواز په پاڼه کې پېسټ کړئ، او دا پاڼه به خلاصه شي. بیا نصبولو ته اړتیا نشته.',
  // Suppliers / Customers pages
  'Nothing here yet.': 'تر اوسه دلته څه نشته.',
  // Reports page
  'Daily sales (last 14 days)': 'ورځنی خرڅلاو (تېرې ۱۴ ورځې)',
  'Day': 'ورځ',
  'Sales': 'خرڅلاو',
  'No sales yet.': 'تر اوسه خرڅلاو نشته.',
  'Low stock (≤ 10)': 'کمه زیرمه (≤ ۱۰)',
  'left': 'پاتې',
  'Returns (refund total)': 'بېرته ورکول (د بېرته ورکړل شویو پیسو ټول)',
  // Cloud Sync page
  'Cloud server URL': 'د کلاوډ سرور پته',
  'Changes waiting to sync:': 'بدلونونه چې همغږۍ ته منتظر دي:',
  'last sync:': 'وروستی همغږي:',
  'never': 'هېڅکله',
  'Push changes to cloud': 'بدلونونه کلاوډ ته واستوئ',
  'Pull / check cloud': 'کلاوډ راوباسئ / وګورئ',
  'Cloud URL saved.': 'د کلاوډ پته خوندي شوه.',
  'This option is locked. It is not included in your license. Contact the developer to activate the cloudSync option in your license.': 'دا اختیار تړل شوی دی. دا ستاسو په جواز کې نشته. له پراختیا ورکوونکي سره اړیکه ونیسئ تر څو ستاسو په جواز کې د کلاوډ همغږي اختیار فعال کړي.',
  'For testing on your own computer, the project includes a small cloud server in the cloud-server folder — run it and use http://localhost:4750 here.': 'په خپل کمپیوټر کې د ازموینې لپاره، په دې پروژې کې یو کوچنی کلاوډ سرور د cloud-server په فولډر کې شته — هغه چل کړئ او دلته http://localhost:4750 وکاروئ.',
  // License page
  "This computer's Hardware ID": 'د دې کمپیوټر هارډویر ID',
  'Send this ID to the developer. Your license only works on this computer.': 'دا ID پراختیا ورکوونکي ته واستوئ. ستاسو جواز یوازې په دې کمپیوټر کار کوي.',
  'Faster way — your activation request code': 'ګړندۍ لار — ستاسو د فعالولو غوښتنې کوډ',
  'Copy activation request': 'د فعالولو غوښتنه کاپي کړئ',
  'Send this code to the developer instead of typing the ID. Their License Creator reads it and fills your Hardware ID automatically.': 'دا کوډ د ID لیکلو پر ځای پراختیا ورکوونکي ته واستوئ. د هغه د جواز جوړوونکی یې لولي او ستاسو هارډویر ID پخپله ډکوي.',
  'Active license:': 'فعال جواز:',
  'never expires': 'هېڅکله نه ختمېږي',
  'This app is locked.': 'دا اپ تړل شوی دی.',
  'There is no active license yet — paste a license key below to unlock it.': 'تر اوسه فعال جواز نشته — د خلاصولو لپاره لاندې د جواز کیلي پېسټ کړئ.',
  'Paste the license key from the developer here': 'د پراختیا ورکوونکي د جواز کیلي دلته پېسټ کړئ',
  'Activate license': 'جواز فعال کړئ',
  'Activation request copied. Send it to the developer (WhatsApp, email, USB - any way).': 'د فعالولو غوښتنه کاپي شوه. پراختیا ورکوونکي ته یې واستوئ (WhatsApp، برېښنالیک، USB — هره لار).',
  'Copy failed - select the request code text and copy it manually.': 'کاپي ناکامه شوه — د غوښتنې کوډ متن وټاکئ او په لاس یې کاپي کړئ.',
  'License activated for': 'جواز فعال شو د',
};

export const translations = {
  en: Object.fromEntries(PHRASES.map(p => [p, p])),
  ps,
};

const LanguageContext = createContext({ lang: 'en', setLang: () => {}, t: (k) => k });

// Wrap the whole app in this (see main.jsx). It remembers the language
// and switches the page direction: Pashto reads right-to-left.
export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('ap-lang') || 'en');

  useEffect(() => {
    localStorage.setItem('ap-lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ps' ? 'rtl' : 'ltr';
  }, [lang]);

  const t = (key) => translations[lang]?.[key] ?? translations.en[key] ?? key;
  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

// Any page uses it like:  const { t } = useLang();
export function useLang() {
  return useContext(LanguageContext);
}

// The two small switchers shown in the sidebar (and on the login page):
// language  EN | پښتو   and theme  ☀️ / 🌙
export function Switchers({ theme, onToggleTheme }) {
  const { lang, setLang, t } = useLang();
  return (
    <div className="switchers">
      <div className="lang-switch">
        <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
        <button type="button" className={lang === 'ps' ? 'on' : ''} onClick={() => setLang('ps')}>پښتو</button>
      </div>
      <button type="button" className="theme-btn" onClick={onToggleTheme}
        title={theme === 'dark' ? t('Light mode') : t('Dark mode')}>
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
    </div>
  );
}
