# Test results — Advance Pharmacy

Tested on: 2026-11-30, in a Linux VM with **Node v24.22.1** (uses the
built-in `node:sqlite`, no native database packages needed).
Method: the real backend and the real cloud server were started, and a
script drove the real HTTP APIs end to end. License keys were created
with the real License Creator CLI for this machine's real Hardware ID
(`7C94-4FA0-3B3C-6E0B-04EA-6823`).

## End-to-end API tests — ALL 24 PASSED

```
PASS  Backend health endpoint
PASS  Hardware ID endpoint returns an ID  -> 7C94-4FA0-3B3C-6E0B-04EA-6823
PASS  App starts LOCKED (no license)
PASS  Owner login (owner/owner123)
PASS  Wrong password rejected
PASS  Business API blocked while locked (423)
PASS  Activate license WITHOUT scanner
PASS  App unlocked after activation
PASS  Create supplier
PASS  Create customer
PASS  Create medicine with barcode
PASS  Add batch qty 50
PASS  Scanner endpoint 403 without scanner feature
      -> "The "scanner" option is not included in your license..."
PASS  Activate license WITH scanner+cloudSync
PASS  Scanner lookup works with feature  -> stock=50
PASS  Tampered license key rejected
      -> "License signature is not valid. This key was not made by the developer."
PASS  POS sale of 5 units  -> total=12.5
PASS  Stock decreased 50 -> 45
PASS  Report daily total matches sale (12.5)
PASS  Save cloud URL
PASS  Sync has pending changes  -> pending=5
PASS  Push to cloud server  -> pushed=5
PASS  Cloud server received the rows  -> cloud records=5 (incl. the sale)
PASS  No pending changes after push
```

## Other checks

- **Frontend production build: PASSED.** `npm run build` (Vite) completed:
  `dist/assets/index-*.js` ≈ 164 kB (51 kB gzip), no errors.
- **Backend serves the frontend build: PASSED.** With the backend running,
  `GET http://localhost:4747/` returned the built React app (HTTP 200).
- **License Creator CLI: PASSED** (used for every license in the tests
  above; it prints the payload summary and the signed key).
- **License Creator Electron window: NOT run** in this VM (no display /
  Electron GUI here). It uses the exact same signing code (`lib/sign.js`)
  as the tested CLI, and the same code path the backend verified.
- **Two bugs found by the tests and fixed before delivery:**
  1. `/api/health` was being blocked by the login middleware — the health
     route is now registered before the API router.
  2. (Test-harness only, not app code: an early test grabbed the wrong
     token from the CLI output; the CLI itself was correct.)

## Windows .exe builds — NOT built here

- This Linux VM has **no Wine**, and electron-builder needs Wine to make
  Windows NSIS installers from Linux, so **no `.exe` file exists** and
  none is claimed.
- Build them on your Windows PC, one command per app:
  - Pharmacy app: `cd pharmacy-app && npm install && npm run dist`
    → installer in `pharmacy-app/dist/`
  - License Creator: `cd license-creator && npm install && npm run dist`
    → installer in `license-creator/dist/`
- The Electron shells and electron-builder configs are included and
  follow the standard electron-builder layout, but the packaged apps
  themselves could only be verified once built on Windows.

## Update 2026-11-30 — Automatic Hardware ID detection

- License Creator `--detect` and the pharmacy app return the SAME Hardware ID for the same machine (verified identical: both use the same hardware.js code).
- Pharmacy app License page now creates an activation request code (AP-REQ.…); License Creator CLI created a license from that code alone (`--request`, no typed HWID) for "City Pharmacy" with scanner+cloudSync.
- That license activated the real backend: status before = locked:true, after = locked:false, features [scanner, cloudSync].
- A damaged request code is rejected with a clear message. Frontend production build passed after the License page change.
- License Creator window: on open it auto-detects this computer's ID and fills it in; "Read request" fills customer + HWID from a pasted request code (same tested lib/request.js + lib/hardware.js code paths via IPC).

## Update 2026-11-30 — Language/theme switchers, buy+sell prices, advanced POS + search, dashboard charts

New in this update: English/Pashto switcher (RTL for Pashto), light/dark
theme switcher, medicines buy price + sell price, POS fast search,
search on Stock/Batches (and Medicines), dashboard with charts.

### Migration test — PASSED

- A database was created with the OLD medicines schema (no buy_price
  column, one old row with sale_price 9.99), then the new backend code
  was loaded against it.
- Result: the migration log printed "added medicines.buy_price column",
  `PRAGMA table_info(medicines)` shows buy_price, and the old row still
  loads unchanged (sale_price 9.99, buy_price defaults to 0).
- So an existing user database upgrades itself on first start — no
  manual SQL needed.

### API tests — ALL 22 PASSED (real backend, real license from the CLI)

```
PASS  License key created by CLI (lifetime, scanner+cloudSync)
PASS  Owner login
PASS  License activated
PASS  Create medicine returns buy+sell   -> buy_price=8 sale_price=12.5
PASS  Create medicine returns camelCase copies (buyPrice/salePrice)
PASS  ?q=para finds by partial name      -> hits=1
PASS  ?q= finds by generic name (case-insensitive)
PASS  ?q=555001 finds by barcode
PASS  ?q= with no match returns empty list
PASS  Batch added (qty 50, expiry +10 days)
PASS  Dashboard stock values BEFORE sale -> buy=400 sell=625
PASS  POS sale of 5                      -> total=62.5
PASS  salesLast7Days has exactly 7 entries
PASS  7-day series oldest->newest, today last (total=62.5, count=1)
PASS  Zero-filled older days
PASS  salesLast30DaysTotal = 62.5
PASS  todaySalesTotal still works (62.5, 1 sale)
PASS  topMedicines[0] is the sold medicine (qty=5, total=62.5)
PASS  Stock values AFTER sale (45 left)  -> buy=360 sell=562.5
PASS  profitEstimate = 62.5 - 5*8 = 22.5 (estimate, uses current buy_price)
PASS  Expiring list contains the batch (qty 45 after the sale)
PASS  Low stock list present (empty here, stock=45)
```

### Other checks

- **Frontend production build: PASSED** (Vite, 43 modules,
  ≈181 kB JS / 56 kB gzip). One fix was needed: `src/i18n.js` contains
  a small React component, so `vite.config.js` now parses `.js` files
  under `src/` as JSX.
- **Backend serves the new build: PASSED** (`GET /` -> HTTP 200,
  `/api/health` OK).
- **Scanner gate regression check: PASSED** — with the scanner feature
  in the license, `/api/scanner/lookup/555001` returned the medicine
  (stock 45). Licensing, POS FEFO sale flow and sync code paths were
  not changed by this update.
- **Pashto dictionary check: PASSED** — a script cross-checked every
  `t('...')` key used in App + all pages against the Pashto dictionary:
  122 keys used, 125 Pashto entries, 0 missing. All nav items and all
  dashboard strings confirmed present in Pashto.
- **Batches note:** batches keep their own per-delivery `cost_price`
  (unchanged). The new medicine-level `buy_price` is what the Medicines
  page, profit margin and dashboard stock values use.
- **NOT visually verified:** the RTL layout and the dark theme were
  checked in code (logical CSS properties, `dir="rtl"` switching,
  CSS variables everywhere, charts use `var(--accent)`/`var(--text)`),
  but no browser screenshot was taken in this VM. Please open the app,
  switch to پښتو and to 🌙 once and confirm it looks right on Windows.
- **Windows .exe: NOT rebuilt** (same as before — build on Windows
  with `npm run dist` when wanted; the user is running in dev).

---

## Update 2026-11-30 — Scanner selling in POS + Returns section

### Upgrade 1: scan-to-cart on the POS page
- The POS page now opens with a dedicated big **scan box** at the top
  (📷 "Scan barcode to add to cart"), auto-focused, re-focused after
  every scan. A USB/Bluetooth scanner (types barcode + Enter) — or a
  hand-typed barcode + Enter — adds 1 of the exact-barcode medicine to
  the cart immediately and shows a feedback line: green "Added: <name>",
  or red "Barcode not found" / "<name> — out of stock".
- The existing name/generic search box below it works exactly as
  before (type, click or Enter to add). POS scanning is NOT gated
  behind the scanner license feature; the separate Scanner page still
  is, as before.

### Upgrade 2: Returns section (new page, nav right after Point of Sale)
- New `returns` table (sale, medicine, original batch, qty, refund
  amount, reason) — created automatically on old databases too.
- Find the sale three ways: scan the product barcode (opens the most
  recent sale that still has that medicine returnable), type the sale
  number, or click a recent sale. The opened sale shows per item: sold,
  already returned, returnable, and a return-qty box (default =
  returnable) plus an optional reason.
- Processing a return (one transaction, validated): stock goes back
  onto the ORIGINAL batch, refund = qty × the price it was sold at.
  Returning more than returnable is rejected with a clear error.
- Dashboard "Today's sales" is now NET of today's refunds, with a new
  `returnsTodayTotal` field; Reports shows the refund total of the
  last 14 days.

### Test results
- **Backend API test: 23/23 PASSED** (fresh temp database): login,
  license activation (CLI key for the backend Hardware ID, lifetime +
  scanner + cloudSync), medicine with barcode + batch of 50 @ 2.50,
  sale of 5 → stock 45; return 2 → refund 5.00, stock back to 47;
  return 4 more → **rejected 400** (only 3 returnable), stock stays 47;
  sale detail shows returned=2 / returnable=3; returns list correct;
  dashboard todaySalesTotal = 7.50 net with returnsTodayTotal = 5.00;
  reports returns total = 5.00 (count 1); medicines list and scanner
  lookup regressions pass.
- **Frontend build: PASSED** (Vite, 188.59 kB JS).
- **Headless Chrome (puppeteer): PASSED** — login, dashboard renders
  with real numbers (today's sales shown net: 12.50 − 7.50 returns =
  5.00); on POS, typing the barcode in the scan box + Enter shows
  "Added: TestMed" and the item in the cart; a wrong barcode shows
  "Barcode not found"; the old search + click still adds; on the
  Returns page, scanning the same barcode opens Sale #1, and
  processing a return of 1 from the UI completes with
  "Return complete. Refund: 2.50". Only console noise: the pre-existing
  /favicon.ico 404.
- **Pashto check: 0 missing** — every `t()` key used in the app
  (including all new POS-scan and Returns strings) has a Pashto
  translation.
