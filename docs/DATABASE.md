# Demo data model

Persistence is a versioned browser snapshot. A production database design follows discovery.

| Record | Fields and relationships |
|---|---|
| Customer | Stable ID, name, optional normalized mobile, optional birthday as date-only value, notes and created time. |
| Service | ID, name, category, current price in paise and active status. |
| Product | ID, name, unit, retail price, reorder level and active status. Stock derives from movements. |
| Purchase | ID, supplier, business date, optional invoice reference and item lines with product ID, quantity and unit cost. |
| Stock movement | Product ID, reason, quantity delta, cost basis and source reference. Opening balance, purchase, retail sale, adjustment and reversal. |
| Receipt | ID, unique display number, customer ID and name snapshot, service/product lines, prices and cost snapshots, discount, business date and status. |
| Payment | Receipt ID, amount, Cash/UPI/Card, optional reference and recorded time. One payment per paid demo receipt. Void retains the original and records a reversal. |
| Expense | ID, business date, category, amount, optional payee and notes. |
| Demo state | Version, sequence, fixtures and record collections. |

Amounts use integer paise. Quantities must be positive for purchase and sale. Validate receipt discount between zero and subtotal. Stock cannot go negative. Use a stable submission ID and unique receipt sequence. Archive catalog entries referenced by a receipt. Store timestamps separately from Asia/Kolkata business dates.

Collection totals sum recorded payments less reversals in their actual business periods. Estimated operating profit uses net sales less historical retail cost and operating expenses, with measured service consumables included when implemented. Use weighted-average cost for the demo and snapshot the cost on sale. Report supplier purchases separately from operating expenses and cost of sales. A purchase of ten bottles at ₹200 and a sale of one at ₹350 yields ₹2,000 in purchases, ₹350 in sales, ₹200 cost of sales and ₹150 gross margin before expenses. Nine bottles remain.
