# Phased delivery

Work in order. At the end of each phase, run the applicable build/type checks and test the listed flows. Record results, fixes and any unverified checks. Resolve blocking failures before starting the next phase. See [Testing](TESTING.md) for test IDs.

| Phase | Scope | Gate | Status |
|---|---|---|---|
| 0. Planning | Approve documented scope, UI direction, demo model and tests | Docs agree with the demo scope and links resolve | Documents prepared |
| 1. Dashboard and navigation | Warm Ivory shell, routes, dashboard layout, versioned fixture storage and real fixture aggregates | T1 navigation and width checks, reload portion of T8, type check and build | Verified locally |
| 2. Checkout and customer history | Customer lookup/edit, multi-line checkout, receipt, payment, stock deduction and local history | T2–T4. Reopen receipt after reload | Verified locally |
| 3. Services, purchases, stock and expenses | Catalog editing, inventory receipts and movements, expense entry and full void | T3–T5 and expense portion of T6 | Verified locally |
| 4. Reports and exports | Period summaries, collections, estimated profit, Excel/PDF downloads and receipt PDF | T6–T7, reconcile checkout and purchases | Verified locally |
| 5. Deploy and rehearse | Static hosting, confirmed reset, deployed walkthrough | Repeat T1–T8 where applicable on preview, record URL and results | Pending |

Use one implementation branch per phase where practical. After testing, report the changes, results and remaining issues alongside the phase status. Phase 5 is the end of the demo. A separate discovery and requirements pass follows client approval.


## Phase 1 verification

- Passed dependency install and Linux static build on the pinned Next.js version. Removed the direct Windows-only SWC dependency so Next.js selects its matching optional binary.
- Passed TypeScript check and generated static HTML for the seven front-desk routes, with trailing-slash paths for direct links.
- Passed Chromium checks for 1440, 1280, 768 and 390 px viewports, navigation links, New Checkout opening the existing entry form, direct stock URL, and dashboard refresh after reload. Initial fixture collections ₹600, Cash ₹100 and Card ₹500. Browser reported no JavaScript exceptions in the tested flow.
- Passed storage and date checks for India midnight, fixture totals, low-stock count, preserved edits, untouched legacy keys, and rejection of unsupported snapshot versions.
- Full keyboard completion of the checkout form, numbered receipts, multi-service checkout and duplicate-submit tests are Phase 2 checks. Static hosting and deployed-link verification are Phase 5 checks.

### Phase 1 visual revision

Applied the references’ Plus Jakarta Sans and Lucide icons to the dedicated dashboard shell. Replaced the dashboard layout with a collapsible sidebar, featured collection card, period selector, data-driven bar and payment charts, and activity search. Kept the salon palette, shared storage and scope. Static build with TypeScript passed. Chromium verified the font, seven navigation icons, sidebar toggle, period changes, search, four widths, all routes, New Checkout, reload and storage isolation. Desktop capture reviewed for contrast and layout.


## Phase 2 verification

- Passed all four cases in `node --test tests/checkout.test.mjs` on Node 24. Covered a mixed cart, retry idempotency, separate same-day receipts, historical prices, invalid discount/quantity, oversell, storage failure and duplicate customer mobile.
- Passed static build and TypeScript. Chromium verified New Checkout opens with customer search focused, two services and a product save once, UPI total reaches the dashboard, item stock falls from 3 to 2, receipt opens from history and after reload, and checkout fits a 390 px viewport. Reopened checkout from the receipt with the keyboard.
- Verified printable receipt output contains SS-00001, the product line and the ₹650 total. Phase 2 uses browser Print / Save as PDF. Report downloads and dedicated PDF export remain Phase 4.
- Checkout stores price and cost snapshots and aggregate stock deductions inside each receipt. Earlier demo entries remain readable. Catalog retail-price editing, purchase movements and reversals remain Phase 3.

### Phase 1 and 2 review fixes

The desktop sidebar remains pinned to both viewport edges when the page scrolls. Added staggered dashboard cards, chart reveals, button feedback and reduced-motion behavior. Replaced remaining customer and checkout action emoji with Lucide icons. Dashboard activity, recent receipts, customer directory and treatment history share the reference-inspired table, with search where applicable and six-row pagination. The table lives in components/ui/datatable-1.tsx and uses the existing CSS and TypeScript setup.

Passed TypeScript, static build and the four checkout unit tests. Chromium verified desktop scrolling, sidebar height, navigation icons, dashboard animation styles, reduced motion, table search and pagination, Phase 2 checkout and receipt/history integration, and 390 px checkout bounds. Follow the two-phase review checklist in TESTING.md.

## Phase 3 verification

- Eight checkout and inventory tests passed, including purchase and void write failures, duplicate voids, ₹150 retail gross margin, stock corrections, dated expenses, and reversals recorded on the void day.
- Chromium verified product setup, restocking, retail checkout, receipt void, inventory restoration, stock adjustment, backdated expense and the dashboard calendar at 390 px. Checkout, inventory and expense tables retain the shared table design.
- Purchase entries are recorded one product at a time. Opening stock and corrections have their own movement records. The stock valuation uses weighted-average unit cost rounded to paise. Legacy receipts retain their original totals, and older stock deductions without a historical cost use the best available receipt or current stock cost when restored.
- Voids are bookkeeping entries in local demo storage. The operator handles any real refund outside the demo. Hosted rollout, report exports and broader browser verification remain in later phases.

## Phase 4 verification

- Reports now uses India business dates, inclusive custom ranges, and Today, This week, This month and This year presets. Operating profit uses recorded collections and stock costs net of voids, less operating expenses. Supplier purchases remain a separate total.
- Overview downloads all report sections. Collections, Operating expenses and Stock purchases download their full date-filtered records independently. The Expenses screen links directly to the operating-expense report. Receipts support direct PDF download.
- Production build, TypeScript and 11 unit tests passed. Chromium checks covered 1440, 768 and 390 px, all eight report downloads, empty-range Excel/PDF and a receipt PDF. File validation confirmed 12 expense rows beyond the first table page and the exact ₹123 total. Direct PDF checks used Latin-script sample text.
