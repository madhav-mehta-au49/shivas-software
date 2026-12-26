"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, FileSpreadsheet, FileText, IndianRupee, Package, TrendingUp, Wallet } from "lucide-react";
import Link from "next/link";
import { LineChart } from "@/components/Charts";
import { DeskDataTable } from "@/components/ui/datatable-1";
import { buildReport, reportRange, type DateRange, type ReportPeriod, type ReportTab } from "@/lib/reports";
import { downloadReport } from "@/lib/report-export";
import { expensesStore, fmtDate, fmtMoney, restocksStore, todayISO, treatmentsStore } from "@/lib/store";
import { useStore } from "@/lib/useStore";
import "./reports.css";

const PERIODS = [
  ["daily", "Today"], ["weekly", "This week"], ["monthly", "This month"],
  ["yearly", "This year"], ["custom", "Custom range"],
] as const;

const TABS = [
  ["overview", "Overview"], ["collections", "Collections"],
  ["expenses", "Operating expenses"], ["purchases", "Stock purchases"],
] as const;

const money = (value: number) => fmtMoney(value / 100);

export default function Reports() {
  const treatments = useStore(treatmentsStore);
  const expenses = useStore(expensesStore);
  const purchases = useStore(restocksStore);
  const [today, setToday] = useState("");
  const [period, setPeriod] = useState<ReportPeriod>("monthly");
  const [custom, setCustom] = useState<DateRange>({ start: "", end: "" });
  const [tab, setTab] = useState<ReportTab>("overview");
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const view = new URLSearchParams(window.location.search).get("view");
    if (view === "expenses") setTab(view);
    const refresh = () => setToday(todayISO());
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const range = !today ? null : period === "custom" ? custom : reportRange(period, today);
  const valid = Boolean(range?.start && range.end && range.start <= range.end && range.end <= today);
  const report = useMemo(() => valid && range
    ? buildReport(range, treatments, expenses, purchases) : null,
    [valid, range?.start, range?.end, treatments, expenses, purchases]);

  function changePeriod(next: ReportPeriod) {
    if (next === "custom" && !custom.start && range) setCustom(range);
    setPeriod(next);
    setStatus("");
  }

  async function exportFile(format: "xlsx" | "pdf") {
    if (!report || exporting) return;
    setExporting(true);
    setStatus("");
    try {
      await downloadReport(report, tab, format);
      setStatus(format === "xlsx" ? "Excel export downloaded." : "PDF export downloaded.");
    } catch {
      setStatus("The download failed. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="reports-page">
      <div className="desk-page-heading">
        <div><h1>Reports</h1><p>Collections, operating expenses and stock purchases.</p></div>
        <div className="reports-actions">
          <button className="btn btn-ghost" disabled={!report || exporting} onClick={() => exportFile("xlsx")}>
            <FileSpreadsheet size={17} aria-hidden="true" /> Export Excel
          </button>
          <button className="btn" disabled={!report || exporting} onClick={() => exportFile("pdf")}>
            <FileText size={17} aria-hidden="true" /> Export PDF
          </button>
        </div>
      </div>

      <div className="desk-panel reports-controls">
        <div className="desk-range reports-presets" role="group" aria-label="Report period">
          {PERIODS.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={period === value} onClick={() => changePeriod(value)}>{label}</button>
          ))}
        </div>
        {period === "custom" && <div className="reports-dates">
          <label>From <input type="date" max={custom.end || today} value={custom.start}
            onChange={(event) => { setCustom({ ...custom, start: event.target.value }); setStatus(""); }} /></label>
          <label>To <input type="date" min={custom.start || undefined} max={today} value={custom.end}
            onChange={(event) => { setCustom({ ...custom, end: event.target.value }); setStatus(""); }} /></label>
        </div>}
        {report && <p className="reports-period">{fmtDate(report.range.start)} – {fmtDate(report.range.end)} · India time</p>}
      </div>

      <div className="reports-nav" role="group" aria-label="Report type">
        {TABS.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={tab === value} onClick={() => { setTab(value); setStatus(""); }}>{label}</button>
        ))}
      </div>
      {status && <p className="reports-status" role="status">{status}</p>}
      {today && !report && <p className="desk-panel" role="status">Choose a valid date range ending on or before today.</p>}

      {report && <>
        {tab === "overview" && <>
          <div className="reports-metrics">
            {[
              { label: "Net collections", value: report.collections, hint: "Payments less voids", Icon: IndianRupee },
              { label: "Operating expenses", value: report.expenseTotal, hint: `${report.operating.length} expense records`, Icon: Wallet },
              { label: "Estimated operating profit", value: report.profit, hint: `After ${money(report.stockCost)} recorded stock cost and operating expenses`, Icon: TrendingUp },
              { label: "Stock purchases", value: report.purchaseTotal, hint: `${report.received.length} purchase records`, Icon: Package },
            ].map(({ label, value, hint, Icon }) => (
              <article className="desk-panel desk-metric" key={label}>
                <div className="desk-metric-top"><h2>{label}</h2><span><Icon size={17} aria-hidden="true" /></span></div>
                <strong className="desk-metric-value">{money(value)}</strong><p>{hint}</p>
              </article>
            ))}
          </div>
          <div className="reports-charts">
            <section className="desk-panel reports-chart">
              <div className="desk-panel-heading"><div><h2>Collections trend</h2>
                <p>{report.bucketDays === 1 ? "By day" : `Grouped in ${report.bucketDays}-day intervals`} · after voids</p></div></div>
              {report.payments.length ? <LineChart color="#805b3a" data={report.buckets.map((bucket) => ({
                label: fmtDate(bucket.date).split(" ").slice(0, 2).join(" "), value: bucket.collections / 100,
              }))} /> : <p className="reports-empty">No collections for this period.</p>}
              {report.payments.length > 0 && <dl className="reports-methods">
                {report.methods.map(({ name, amount }) => <div key={name}><dt>{name}</dt><dd>{money(amount)}</dd></div>)}
              </dl>}
            </section>
            <ExpenseChart categories={report.categories} total={report.expenseTotal} />
          </div>
          <div className="reports-charts">
            <ReportRanking title="Most recorded services" items={report.topServices.map(({ name, count }) => ({ name, value: String(count) }))} />
            <ReportRanking title="Top customers by net payments" items={report.topCustomers.map(({ name, amount }) => ({ name, value: money(amount) }))} />
          </div>
        </>}

        {tab === "collections" && <DeskDataTable title="Collection entries" actions={<strong>{money(report.collections)} net</strong>} rows={report.payments} rowKey={(entry) => entry.id}
          searchPlaceholder="Search collections"
          matches={(entry, query) => `${entry.customer} ${entry.receipt} ${entry.method} ${entry.type}`.toLowerCase().includes(query)}
          emptyMessage="No collections for this period." columns={[
            { key: "date", heading: "Date", cell: (entry) => fmtDate(entry.date) },
            { key: "receipt", heading: "Receipt", cell: (entry) => <Link className="desk-table-action" href={`/treatments/#receipt-${entry.treatmentId}`}>{entry.receipt || "View entry"} <ArrowUpRight size={14} aria-hidden="true" /></Link> },
            { key: "customer", heading: "Customer", cell: (entry) => entry.customer },
            { key: "type", heading: "Entry", cell: (entry) => entry.type },
            { key: "method", heading: "Method", cell: (entry) => entry.method },
            { key: "stockCost", heading: "Stock cost", align: "right", cell: (entry) => money(entry.costPaise) },
            { key: "amount", heading: "Net amount", align: "right", cell: (entry) => money(entry.amountPaise) },
          ]} />}

        {tab === "expenses" && <>
          <ExpenseChart categories={report.categories} total={report.expenseTotal} />
          <DeskDataTable title="Expense entries" rows={report.operating} rowKey={(entry) => entry.id}
            searchPlaceholder="Search expenses"
            matches={(entry, query) => `${entry.category} ${entry.description}`.toLowerCase().includes(query)}
            emptyMessage="No operating expenses for this period." columns={[
              { key: "date", heading: "Date", cell: (entry) => fmtDate(entry.date) },
              { key: "category", heading: "Category", cell: (entry) => entry.category },
              { key: "note", heading: "Description", cell: (entry) => entry.description || "—" },
              { key: "amount", heading: "Amount", align: "right", cell: (entry) => money(entry.amountPaise) },
            ]} />
        </>}

        {tab === "purchases" && <DeskDataTable title="Supplier purchases" actions={<strong>{money(report.purchaseTotal)} total</strong>} rows={report.received} rowKey={(entry) => entry.id}
          searchPlaceholder="Search purchases"
          matches={(entry, query) => `${entry.itemName} ${entry.supplier} ${entry.note}`.toLowerCase().includes(query)}
          emptyMessage="No stock purchases for this period." columns={[
            { key: "date", heading: "Date", cell: (entry) => fmtDate(entry.date) },
            { key: "item", heading: "Product", cell: (entry) => entry.itemName },
            { key: "supplier", heading: "Supplier", cell: (entry) => entry.supplier || "—" },
            { key: "qty", heading: "Qty", align: "right", cell: (entry) => entry.quantity },
            { key: "cost", heading: "Unit cost", align: "right", cell: (entry) => fmtMoney(entry.unitCost) },
            { key: "total", heading: "Total cost", align: "right", cell: (entry) => money(entry.totalPaise) },
            { key: "note", heading: "Note", cell: (entry) => entry.note || "—" },
          ]} />}
      </>}
    </div>
  );
}

function ExpenseChart({ categories, total }: { categories: { name: string; amount: number }[]; total: number }) {
  return (
    <section className="desk-panel reports-chart">
      <div className="desk-panel-heading"><div><h2>Expenses by category</h2><p>Operating expenses</p></div><strong>{money(total)}</strong></div>
      {categories.length ? <ul className="reports-expense-bars">
        {categories.map(({ name, amount }) => <li key={name}>
          <div><span>{name}</span><strong>{money(amount)}</strong></div>
          <span className="reports-bar-track" aria-hidden="true"><i style={{ width: `${(amount / Math.max(1, categories[0].amount)) * 100}%` }} /></span>
        </li>)}
      </ul> : <p className="reports-empty">No operating expenses for this period.</p>}
    </section>
  );
}

function ReportRanking({ title, items }: { title: string; items: { name: string; value: string }[] }) {
  return (
    <section className="desk-panel reports-chart">
      <div className="desk-panel-heading"><h2>{title}</h2></div>
      {items.length ? <ul className="reports-expense-bars">
        {items.map(({ name, value }, index) => <li key={index}><div><span>{name}</span><strong>{value}</strong></div></li>)}
      </ul> : <p className="reports-empty">No records for this period.</p>}
    </section>
  );
}
