# Product requirements

## Objective

Show the client a working front-desk workflow in a deployed desktop-first demo. A single receptionist can record the treatments performed, product sales and payment, then review customer history, inventory and period summaries. The client evaluates the workflow before production requirements are agreed.

| ID | Requirement | Acceptance |
|---|---|---|
| R1 | Dashboard and navigation | New Checkout is visible. Today’s collection, payment breakdown, receipts and stock alerts reflect local records. |
| R2 | Checkout and receipts | Find or add a customer with name, optional mobile and birthday. Add multiple services or retail items, apply an optional discount and record Cash, UPI or Card. Save once and open a numbered receipt for printing or PDF download. |
| R3 | Customer history | Find customers by name or normalized mobile. Show each dated visit with services, products, paid amount, method and receipt. Separate same-day checkouts. |
| R4 | Services | Add, edit or archive services. New checkouts use current prices. Prior receipts retain their snapshots. |
| R5 | Stock and purchases | Record supplier purchase rows, quantity and cost. Show remaining stock, low-stock alerts, purchase history and movements. Use separate retail price and purchase cost. Block overselling. |
| R6 | Expenses | Record categorized expenses and filter by period. Keep stock purchases separate from operating expenses. |
| R7 | Reports | Daily, weekly, monthly, yearly and custom periods. Sales, collections, expenses, purchases, stock and customer history export to .xlsx and PDF with matching filters and totals. |
| R8 | Demo delivery | Static deployment, fictional fixtures, visible demo label, local persistence and a confirmed reset. Walk through checkout, restock and exports on the deployed URL. |

## Demo boundaries and assumptions

Single salon and browser, INR, Asia/Kolkata business dates, Monday–Sunday weeks and calendar years. Record one payment method per fully paid receipt. Cash, UPI and Card are manual records. If a correction is required, use a full void with a reason and reverse the stock and collections once. Appointments remain in Flutter. A labelled sample completed visit may illustrate future handoff after the core flow passes.

Production authentication, backend, database, live Flutter sync, gateways, partial and split payments and WhatsApp automation are deferred. Confirm tax receipt requirements, returns/refunds, expense categories, permissions, consumable costing and historical data import with the client after approval. Use inventory cost and paid expenses to calculate an estimated operating profit. See the data model for the formula.
