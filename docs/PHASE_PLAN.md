# Phased delivery

Work in order. At the end of each phase, run the applicable build/type checks and test the listed flows. Record results, fixes and any unverified checks. Resolve blocking failures before starting the next phase. See [Testing](TESTING.md) for test IDs.

| Phase | Scope | Gate | Status |
|---|---|---|---|
| 0. Planning | Approve documented scope, UI direction, demo model and tests | Docs agree with the demo scope and links resolve | Documents prepared |
| 1. Dashboard and navigation | Warm Ivory shell, routes, dashboard layout, versioned fixture storage and real fixture aggregates | T1, reload portion of T8, type check and build | Pending |
| 2. Checkout and customer history | Customer lookup/edit, multi-line checkout, receipt, payment, stock deduction and local history | T2–T4. Reopen receipt after reload | Pending |
| 3. Services, purchases, stock and expenses | Catalog editing, inventory receipts and movements, expense entry and full void | T3–T5 and expense portion of T6 | Pending |
| 4. Reports and exports | Period summaries, collections, estimated profit, Excel/PDF downloads and receipt PDF | T6–T7, reconcile checkout and purchases | Pending |
| 5. Deploy and rehearse | Static hosting, confirmed reset, deployed walkthrough | Repeat T1–T8 where applicable on preview, record URL and results | Pending |

Use one implementation branch per phase where practical. After testing, report the changes, results and remaining issues alongside the phase status. Phase 5 is the end of the demo. A separate discovery and requirements pass follows client approval.
