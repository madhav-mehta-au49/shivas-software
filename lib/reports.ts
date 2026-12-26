import { businessDate, paymentEvents, type Expense, type Restock, type Treatment } from "./store";

export type ReportPeriod = "daily" | "weekly" | "monthly" | "yearly" | "custom";
export type DateRange = { start: string; end: string };

export function reportRange(period: Exclude<ReportPeriod, "custom">, today: string): DateRange {
  const date = new Date(today + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  const starts = {
    daily: today,
    weekly: date.toISOString().slice(0, 10),
    monthly: today.slice(0, 7) + "-01",
    yearly: today.slice(0, 4) + "-01-01",
  };
  return { start: starts[period], end: today };
}

export const paise = (value: number) => Math.round(value * 100);

export function buildReport(range: DateRange, treatments: Treatment[], expenses: Expense[], purchases: Restock[]) {
  const includes = (date: string) => date >= range.start && date <= range.end;
  const payments = treatments.flatMap((entry) => paymentEvents([entry]).map((event, index) => ({
    ...event, customerId: entry.clientId, id: entry.id + "-" + index, treatmentId: entry.id, customer: entry.clientName, service: entry.service,
    receipt: entry.receipt?.number ?? "", type: index === 0 ? "Payment" : "Void",
    amountPaise: paise(event.amount), costPaise: paise(event.cost),
  }))).filter(({ date }) => includes(date)).sort((a, b) => b.date.localeCompare(a.date));

  const operating = expenses.map((entry) => ({
    ...entry, date: businessDate(entry.date), amountPaise: paise(entry.amount),
  })).filter(({ date }) => includes(date)).sort((a, b) => b.date.localeCompare(a.date));

  const received = purchases.map((entry) => ({
    ...entry, date: businessDate(entry.date), totalPaise: paise(entry.quantity * entry.unitCost),
  })).filter(({ date }) => includes(date)).sort((a, b) => b.date.localeCompare(a.date));

  const collections = payments.reduce((sum, entry) => sum + entry.amountPaise, 0);
  const stockCost = payments.reduce((sum, entry) => sum + entry.costPaise, 0);
  const expenseTotal = operating.reduce((sum, entry) => sum + entry.amountPaise, 0);
  const purchaseTotal = received.reduce((sum, entry) => sum + entry.totalPaise, 0);
  const categoryTotals = new Map<string, number>();
  for (const entry of operating) {
    categoryTotals.set(entry.category, (categoryTotals.get(entry.category) ?? 0) + entry.amountPaise);
  }
  const categories = [...categoryTotals].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  const methods = ["Cash", "UPI", "Card"].map((name) => ({
    name, amount: payments.filter((entry) => entry.method === name).reduce((sum, entry) => sum + entry.amountPaise, 0),
  }));

  const serviceCounts = new Map<string, number>();
  for (const entry of treatments) {
    if (!includes(businessDate(entry.date)) || (entry.voided && businessDate(entry.voided.at) <= range.end)) continue;
    if (entry.receipt) {
      for (const line of entry.receipt.lines) {
        if (line.kind === "service") serviceCounts.set(line.name, (serviceCounts.get(line.name) ?? 0) + line.quantity);
      }
    } else {
      serviceCounts.set(entry.service, (serviceCounts.get(entry.service) ?? 0) + 1);
    }
  }
  const customerTotals = new Map<string, { name: string; amount: number }>();
  for (const entry of payments) {
    const existing = customerTotals.get(entry.customerId);
    customerTotals.set(entry.customerId, { name: existing?.name ?? entry.customer, amount: (existing?.amount ?? 0) + entry.amountPaise });
  }
  const topServices = [...serviceCounts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5);
  const topCustomers = [...customerTotals.values()].filter(({ amount }) => amount > 0)
    .sort((a, b) => b.amount - a.amount).slice(0, 5);

  const span = (Date.parse(range.end) - Date.parse(range.start)) / 86_400_000 + 1;
  const bucketDays = Math.max(1, Math.ceil(span / 12));
  const buckets = Array.from({ length: Math.max(0, Math.min(12, Math.ceil(span / bucketDays))) }, (_, index) => ({
    date: new Date(Date.parse(range.start) + index * bucketDays * 86_400_000).toISOString().slice(0, 10),
    collections: 0, expenses: 0,
  }));
  function bucketFor(date: string) {
    return buckets[Math.floor((Date.parse(date) - Date.parse(range.start)) / (bucketDays * 86_400_000))];
  }
  for (const entry of payments) bucketFor(entry.date).collections += entry.amountPaise;
  for (const entry of operating) bucketFor(entry.date).expenses += entry.amountPaise;

  return {
    range, payments, operating, received, categories, methods, buckets, bucketDays, topServices, topCustomers,
    collections, stockCost, expenseTotal, purchaseTotal, profit: collections - stockCost - expenseTotal,
  };
}

export type Report = ReturnType<typeof buildReport>;
export type ExportTable = { title: string; headings: string[]; rows: (string | number)[][] };
export type ReportTab = "overview" | "collections" | "expenses" | "purchases";

export function reportTables(report: Report, tab: ReportTab): ExportTable[] {
  const rupees = (amount: number) => amount / 100;
  const collections: ExportTable = {
    title: "Collections",
    headings: ["Date", "Receipt", "Customer", "Entry", "Method", "Amount (INR)", "Stock cost (INR)"],
    rows: report.payments.map((entry) => [
      entry.date, entry.receipt, entry.customer, entry.type, entry.method, rupees(entry.amountPaise), rupees(entry.costPaise),
    ]),
  };
  const expenses: ExportTable = {
    title: "Operating expenses",
    headings: ["Date", "Category", "Description", "Amount (INR)"],
    rows: report.operating.map((entry) => [entry.date, entry.category, entry.description, rupees(entry.amountPaise)]),
  };
  const categories: ExportTable = {
    title: "Expense categories", headings: ["Category", "Amount (INR)"],
    rows: report.categories.map(({ name, amount }) => [name, rupees(amount)]),
  };
  const purchases: ExportTable = {
    title: "Stock purchases",
    headings: ["Date", "Product", "Supplier", "Qty", "Unit cost (INR)", "Total (INR)", "Note"],
    rows: report.received.map((entry) => [
      entry.date, entry.itemName, entry.supplier, entry.quantity, entry.unitCost, rupees(entry.totalPaise), entry.note,
    ]),
  };
  const summary: ExportTable = {
    title: "Summary", headings: ["Measure", "Amount (INR)"],
    rows: [
      ["Net collections", rupees(report.collections)], ["Recorded stock cost", rupees(report.stockCost)],
      ["Operating expenses", rupees(report.expenseTotal)], ["Estimated operating profit", rupees(report.profit)],
      ["Stock purchases", rupees(report.purchaseTotal)],
    ],
  };
  if (tab === "expenses") return [{ ...summary, rows: [["Operating expenses", rupees(report.expenseTotal)]] }, categories, expenses];
  if (tab === "purchases") return [{ ...summary, rows: [["Stock purchases", rupees(report.purchaseTotal)]] }, purchases];
  if (tab === "collections") return [{ ...summary, rows: summary.rows.slice(0, 2) }, collections];
  return [summary, collections, categories, expenses, purchases];
}
