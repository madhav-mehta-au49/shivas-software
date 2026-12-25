# Shiva's Saloon Management

A web-based management software for a saloon business. Runs in the browser (desktop).
All data is saved locally on the device (localStorage) — no internet or backend needed yet.

## Features

- **Dashboard** — business overview: today's revenue, expenses, profit, low-stock alerts
- **Customers** — add, edit, delete customers with their total spending
- **Treatments** — record services (haircut, facial, etc.) per customer with price & date
- **Stock** — manage inventory, set low-stock alert levels, stock value, quick +/- adjust
- **Expenses** — track light bill, salary, rent, water bill, etc., by month & category
- **Reports** — daily / weekly / monthly / yearly revenue, expenses, profit, top services
  and top expenses, with print support

## Tech

- Next.js 16 (App Router), TypeScript, React
- No backend — data persisted in `localStorage` (UI-only)

## Run it

From the repository root, run:

```bash
npm install
npm run dev
```

Then open http://localhost:3000

## Production build

```bash
npm run build
npm start
```

## Data

Sample data (customers, treatments, stock, expenses) auto-seeds on first run.
Clicking around and using the app saves everything to this browser/device only.