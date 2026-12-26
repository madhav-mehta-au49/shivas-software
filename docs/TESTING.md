# Testing

Run dependency installation when needed, npx tsc --noEmit and npm run build against the project toolchain. Run available automated checks and lint if configured. Prioritize focused tests for receipt idempotency, cost arithmetic and date boundaries. Record commands, results and manual evidence in the phase plan before advancing.

| ID | Verification | Expected result |
|---|---|---|
| T1 | Open each navigation item at desktop, tablet and mobile widths. Try keyboard-only checkout. | Clear focus, readable layout, no clipped primary actions. |
| T2 | Bill ₹500 service and ₹350 retail item. Press save twice. | One ₹850 UPI receipt, one customer visit, one product deduction. |
| T3 | Create a second same-day purchase for the customer, then change a service price. | Distinct receipt numbers and unchanged previous totals. |
| T4 | Attempt oversell, invalid discount and empty checkout. Simulate a storage write error. | Block save, preserve draft and leave totals and stock unchanged. |
| T5 | Receive ten units at ₹200, sell one at ₹350 and void it twice. | Before void, nine units and ₹150 gross margin. Void restores one unit and reverses the collection once. |
| T6 | Change period at India midnight and Monday boundary. Open manual expense and purchase reports. | Correct calendar grouping and no expense double count. |
| T7 | Export each report in Excel and PDF for a chosen range and an empty range. | Files open, columns and totals agree with the screen, no duplicate or missing rows. |
| T8 | Reload, clear data through confirmed Reset, open deployed URL and a deep link. | Reload retains current sample changes, reset restores fixtures, isolated older storage stays intact, public demo works. |

Static build and device checks are pending implementation.

## Phase 1 and 2 review checklist

1. Open Dashboard and scroll to the bottom at desktop width. The sidebar should stay pinned from the top to the bottom of the viewport. Try collapse and expand, then narrow the viewport to check that mobile navigation scrolls horizontally.
2. Check the outline icons and dashboard cards. Reload to see the card and chart entrances. Switch Today, 7 days and 30 days to check the values and chart. Enable reduced motion in the browser or OS and reload to check the reduced-motion state.
3. Open recent activity, Customers and Checkout receipts. Try search and clear the search field. With more than six results, try the next and previous buttons. Open a receipt and a customer profile using their row actions.
4. Choose New Checkout. Find a sample customer or add a fictional customer with optional mobile and birthday. Add a haircut, beard trim and shampoo, select UPI and save. On untouched fixtures this is ₹650 and leaves two shampoo bottles.
5. Open the numbered receipt from Customer history, reload it, and try Print / Save as PDF. Check the dashboard collection total and the stock balance. Create another checkout for the same customer today and verify a distinct receipt number.
6. Try a discount above the subtotal, then use the quantity control to exceed available stock. Save should show an error and retain the draft without making a receipt or deducting stock.

## Phase 3 review checklist

1. Open Stock & Purchases. Create a demo product with zero opening stock and a ₹350 retail price. Use Restock to receive ten units at ₹200 each. Verify ten units in inventory and ₹2,000 in Purchase history.
2. Sell one unit at Checkout. Verify a ₹350 receipt, nine units in stock, a checkout movement, and a ₹150 increase in estimated profit before expenses.
3. Use Void receipt with a reason. Reopen the receipt after reloading. Verify the void status and reason, ten units in stock, one restoring movement, and collections reversed on the void date. The original amount remains visible on the receipt.
4. Record a stock adjustment of −1 with a reason. Verify the nine-unit balance and the reason in Stock movements. Try an adjustment below zero and confirm it is blocked.
5. Edit a service price, then open an older receipt containing that service and check its original amount. Start a new checkout to check the new price.
6. Record a backdated operating expense, then select that date under Specific day on Dashboard. Check the expense and switch back to Today. Confirm the expense did not create a purchase or stock movement.

## Phase 4 review checklist

1. Open Reports. Try Today, This week, This month, This year and a custom range. Compare net collections and expense categories against the underlying entries.
2. Open Expenses → Expense reports. Select a range with more than six rows, then download Excel and PDF. Confirm all rows export, along with the category and period totals.
3. Export Collections, Stock purchases and Overview. Verify voids appear on their reversal date and purchase totals are separate from operating expenses. Repeat an export for an empty range.
4. Open a numbered receipt and use Download PDF. Confirm receipt number, line items and total. Check that a voided receipt shows its void date and reason.
