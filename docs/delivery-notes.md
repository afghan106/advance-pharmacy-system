# Advance Pharmacy — full project

A pharmacy management system that runs on the pharmacy's own computer
(local-first), with:

- **React + Node.js + Express + SQLite** — the whole system in `pharmacy-app/`
- **A Windows `.exe` installer** for the pharmacy app
- **Hardware-ID lock** — the app only works on the computer it was licensed for
- **Developer-issued licenses** — you (the developer) create license keys with
  the **License Creator** app in `license-creator/` (also an `.exe`)
- **Paid options inside the license** — barcode/QR **scanner** and **cloud
  database synchronization** only work when the customer's license includes them
- **Cloud sync (optional)** — a small reference cloud server in `cloud-server/`
- **Two languages** — English and Pashto (پښتو) switcher in the sidebar
  (Pashto also switches the app to right-to-left), saved automatically
- **Light / dark theme** — ☀️/🌙 switcher next to the language switcher
- **Buy price + sell price** for every medicine, with the profit shown
- **Fast POS search** — type a name, generic name or barcode and press
  Enter (a barcode scanner works the same way); search boxes also on
  the Medicines and Stock/Batches pages
- **Dashboard with charts** — 7-day sales chart, top medicines, stock
  value at buy/sell price, estimated profit, low-stock and expiring lists

Default owner login for the pharmacy app: **owner / owner123**
(change it after the first login — it is only a starting password).

---

## Folder map

```
advance-pharmacy/
  pharmacy-app/          <- the system the pharmacy uses
    backend/             <- Express API + SQLite database code
      server.js          <- starts the API (also used by Electron)
      db.js              <- all database tables
      license.js         <- license checking (Ed25519 verify, feature gates)
      hardware.js        <- reads this computer's Hardware ID
      auth.js            <- staff login (scrypt password hashing)
      routes.js          <- every API endpoint
    frontend/            <- React app (Vite)
      src/pages/         <- Dashboard, Medicines, Batches, POS, Scanner,
                            Suppliers, Customers, Reports, Sync, License
    electron/main.js     <- desktop shell: starts the backend, opens a window
    data/                <- the SQLite database file appears here (created at run)
  license-creator/       <- YOUR tool, developer only. Never give this to customers.
    ui/                  <- the form window (customer, hardware ID, plan, features)
    electron/            <- desktop shell for the form
    cli.js               <- same tool for the command line
    lib/sign.js          <- the license-signing code
    keys/                <- your Ed25519 keys. THE PRIVATE KEY IS SECRET.
  cloud-server/          <- tiny reference cloud server for sync testing
  TEST-RESULTS.md        <- what was tested, with the real results
```

## How licensing works (step by step)

1. The customer installs the pharmacy app and opens it. The app is **locked**.
2. The app shows the computer's **Hardware ID** (License page), for example
   `7C94-4FA0-3B3C-6E0B-04EA-6823`. The customer sends this ID to you.
3. You open the **License Creator**, type the customer's name and Hardware ID,
   choose a plan (Trial 14 days / Standard 1 year / Lifetime / Branch),
   and switch on the paid options they bought (**scanner**, **cloudSync**).
4. You click **Generate** and send the customer the license key.
5. The customer pastes the key into the app. The app checks:
   - the signature is really yours (Ed25519 — nobody can fake a key),
   - the Hardware ID matches this computer,
   - the license is not expired.
   Then the app unlocks, with exactly the features in that license.
6. Later, if the customer buys the scanner option, you just generate a **new
   key** with the scanner switched on and send it. They paste it — the option
   opens. **No reinstall needed.**

### Automatic Hardware ID (no typing)

The License Creator detects Hardware IDs automatically, in two ways:

1. **Request code (for a customer on another computer).** The customer's
   app (License page) creates an **activation request code** (`AP-REQ.…`)
   with one Copy button. The customer sends that code to you (WhatsApp,
   email, USB). In the License Creator, paste it into the request box and
   click **Read request** — the customer's name area and Hardware ID fill
   in automatically, with no typing mistakes. CLI version:
   `node license-creator/cli.js --request "AP-REQ.…" --plan standard --features scanner`
2. **Same computer.** When the License Creator opens, it detects the
   Hardware ID of the computer it is running on and fills it in
   automatically (button: **Use this computer's Hardware ID**). Useful
   when you test on your own PC, or the customer brings their PC to you.
   CLI version: `node license-creator/cli.js --detect`

One honest limit: a program on your computer cannot reach inside a
customer's computer far away — that is why the request code exists.
The customer sends one code; everything after that is automatic.

Command-line version (same result, no window):

```
node license-creator/cli.js --name "City Pharmacy" --hwid AAAA-BBBB-CCCC-DDDD-EEEE-FFFF --plan standard --features scanner,cloudSync --days 365
```

## Run everything in dev (for checking the code)

You need Node.js 22.5 or newer (Node 24 is best — the database uses Node's
built-in `node:sqlite`, so there is almost nothing to install).

**1. Pharmacy backend + frontend**

```
cd pharmacy-app
npm install
npm run dev              <- API on http://localhost:4747
```
In a second terminal:
```
cd pharmacy-app/frontend
npm install
npm run dev              <- React app on http://localhost:5173
```
Or simpler: build the frontend once (`npm run build` inside `frontend/`),
then only run `npm run dev` in `pharmacy-app/` and open
**http://localhost:4747** — the backend serves the built app itself.

**2. License Creator (window)**

```
cd license-creator
npm install
npm start
```
(or use the CLI command above — no install needed for the CLI).

**3. Cloud sync server (only for testing sync)**

```
cd cloud-server
npm install
npm start                <- http://localhost:4750
```
Then in the pharmacy app: Cloud Sync page → set the cloud URL to
`http://localhost:4750` → Push. (The customer's license must include
the **cloudSync** feature, or the sync page stays locked.)

## Build the two `.exe` files (on your Windows PC)

The installers are built on Windows. On your Windows PC, for each app:

**Pharmacy app installer**
```
cd pharmacy-app
npm install
npm run dist
```
The installer appears in `pharmacy-app/dist/` (an NSIS `.exe`).

**License Creator installer**
```
cd license-creator
npm install
npm run dist
```
The installer appears in `license-creator/dist/`.

> These `.exe` files were **not** built in the Linux test machine used to
> write this code (it has no Windows/Wine), so no `.exe` is included in
> this zip. The two commands above are the exact one-command builds —
> see TEST-RESULTS.md for everything that *was* tested.

One honest note about the desktop build: the backend uses Node's built-in
SQLite. The Electron version in `package.json` is recent, and
`electron/main.js` asks for the SQLite flag when needed. If a future
Electron/Node change ever makes the database fail to open inside the
packaged app, the dev version (`npm run dev`) still works, and the fix is
to update Electron — the app code does not change.

## About the keys (important)

- `license-creator/keys/developer-private-key.pem` is **secret**. Only you
  may have it. Anyone who has it can create free licenses.
- The matching **public** key is written inside the pharmacy app
  (`pharmacy-app/backend/config.js`). It can only *check* licenses.
- A key pair for this project is already generated and set up in both
  apps, so licensing works out of the box. Read
  `license-creator/keys/README-KEYS.md` before you sell anything.

## About the cloud server

`cloud-server/` is a **reference** server so you can test sync on your own
computer. Before using sync with real customers on the internet, put it
behind HTTPS and add a secret/API key check — right now it accepts pushes
from anyone who knows its address, which is fine for local testing only.
