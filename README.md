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

Run these commands from the repository root.

```bash
npm ci
npm run dev
```

Then open http://localhost:3000

## Production build

```bash
npm run build
```

The build writes static pages to `out/`. Serve that folder with a static file server to preview the production output.

## Data

Sample data (customers, treatments, stock, expenses) auto-seeds on first run.
Demo edits persist in this browser under a versioned storage key.

See [the phase plan](docs/PHASE_PLAN.md) for implementation and test status.