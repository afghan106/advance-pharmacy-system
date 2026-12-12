# Advance Pharmacy Management System

A complete, local-first pharmacy management system that runs on the pharmacy's own computer — no internet needed for daily work. It covers inventory, point-of-sale billing, profit tracking, and bilingual English/Pashto operation, and is packaged as a Windows desktop app with hardware-locked licensing.

## Key Features

- **Inventory & stock** — medicines with buy/sell prices, stock levels, expiry tracking
- **POS billing** — fast search, barcode/QR scan-to-cart (license add-on), returns handling
- **Profit & reports** — dashboard charts, daily/monthly sales and profit
- **Bilingual UI** — English / Pashto (پښتو) switcher with full right-to-left layout, dark theme
- **Licensing** — Ed25519-signed, hardware-ID-locked licenses with optional add-on features (scanner, cloud sync); developer License Creator tool included in `license-creator/` (signing keys are never committed to git)
- **Cloud sync (optional)** — reference sync server in `cloud-server/`
- **Windows desktop app** — Electron packaging with NSIS installer

## Tech Stack

React · Node.js · Express · SQLite (`node:sqlite`) · Electron

## Run Locally

```bash
cd pharmacy-app
npm install
npm start          # backend + app on http://localhost:4747
```

For frontend development, run the Vite dev server inside `pharmacy-app/frontend/` (`npm install`, then `npm run dev`).

Default first login (seeded): **owner / owner123** — change it after first login.

---

Developed by **Shakir Afghan** — Full Stack Web Developer
[LinkedIn](https://www.linkedin.com/in/shakir-afghan-91b302310/) · [Fiverr](https://www.fiverr.com/shakir808106)
