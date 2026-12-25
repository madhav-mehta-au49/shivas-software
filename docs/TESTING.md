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
