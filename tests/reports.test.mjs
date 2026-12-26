import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier === "./store" && context.parentURL?.endsWith("/lib/reports.ts")
      ? "./store.ts" : specifier, context);
  },
});
const { buildReport, reportRange, reportTables } = await import("../lib/reports.ts");
hook.deregister();

test("report presets use India business-date labels and a Monday week", () => {
  assert.deepEqual(reportRange("weekly", "2026-12-27"), { start: "2026-12-21", end: "2026-12-27" });
  assert.deepEqual(reportRange("weekly", "2026-12-28"), { start: "2026-12-28", end: "2026-12-28" });
  assert.deepEqual(reportRange("yearly", "2027-01-01"), { start: "2027-01-01", end: "2027-01-01" });
});

test("voids reverse recorded cost on India date and purchases stay outside operating profit", () => {
  const treatment = {
    id: "1", clientName: "Test", date: "2026-12-20", paymentMethod: "UPI",
    receipt: { number: "SS-1", totalPaise: 35000, lines: [{ quantity: 1, unitCostPaise: 20000 }] },
    voided: { at: "2026-12-20T18:31:00Z" },
  };
  const expense = { id: "e", date: "2026-12-21", category: "Rent", description: "Test", amount: 75.25 };
  const purchase = { id: "p", date: "2026-12-21", quantity: 10, unitCost: 200, itemName: "Shampoo" };
  const report = buildReport({ start: "2026-12-21", end: "2026-12-21" }, [treatment], [expense], [purchase]);
  assert.equal(report.collections, -35000);
  assert.equal(report.stockCost, -20000);
  assert.equal(report.profit, -22525);
  assert.equal(report.purchaseTotal, 200000);
  assert.equal(report.buckets[0].expenses, 7525);
  assert.deepEqual(reportTables(report, "expenses").flatMap(({ rows }) => rows.map((row) => row.at(-1))), [75.25, 75.25, 75.25]);
  assert.deepEqual(reportTables(report, "overview").map(({ title }) => title),
    ["Summary", "Collections", "Expense categories", "Operating expenses", "Stock purchases"]);
});

test("exports retain every expense row including rows past the first table page", () => {
  const range = { start: "2026-12-21", end: "2026-12-21" };
  const expenses = Array.from({ length: 12 }, (_, i) => ({
    id: String(i), date: range.start, category: "Utilities", description: `Bill ${i}`, amount: 10,
  }));
  const report = buildReport(range, [], expenses, []);
  assert.equal(report.expenseTotal, 12000);
  assert.equal(reportTables(report, "expenses").at(-1).rows.length, 12);
  assert.deepEqual(reportTables(buildReport(range, [], [], []), "expenses").at(-1).rows, []);
});
