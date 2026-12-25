# Phased delivery

Work in order. At the end of each phase, run the applicable build/type checks and test the listed flows. Record results, fixes and any unverified checks. Resolve blocking failures before starting the next phase. See [Testing](TESTING.md) for test IDs.

| Phase | Scope | Gate | Status |
|---|---|---|---|
| 0. Planning | Approve documented scope, UI direction, demo model and tests | Docs agree with the demo scope and links resolve | Documents prepared |
| 1. Dashboard and navigation | Warm Ivory shell, routes, dashboard layout, versioned fixture storage and real fixture aggregates | T1 navigation and width checks, reload portion of T8, type check and build | Verified locally |
| 2. Checkout and customer history | Customer lookup/edit, multi-line checkout, receipt, payment, stock deduction and local history | T2–T4. Reopen receipt after reload | Pending |
| 3. Services, purchases, stock and expenses | Catalog editing, inventory receipts and movements, expense entry and full void | T3–T5 and expense portion of T6 | Pending |
| 4. Reports and exports | Period summaries, collections, estimated profit, Excel/PDF downloads and receipt PDF | T6–T7, reconcile checkout and purchases | Pending |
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
