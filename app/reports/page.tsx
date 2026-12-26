"use client";

import { DeskDataTable } from "@/components/ui/datatable-1";

import { useEffect, useMemo, useState } from "react";
import {
  treatmentsStore,
  expensesStore,
  fmtMoney,
  fmtDate,
  treatNet,
  businessDate,
  paymentEvents,
  todayISO,
  Treatment,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { StatCard, PrintButton } from "@/components/UI";
import { LineChart, DonutChart } from "@/components/Charts";

type Range = "daily" | "weekly" | "monthly" | "yearly";

const RANGES: { key: Range; label: string }[] = [
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly", label: "Yearly" },
];

const PIE_COLORS = [
  "#0d9488",
  "#f59e0b",
  "#6366f1",
  "#ef4444",
  "#10b981",
  "#8b5cf6",
  "#eab308",
  "#ec4899",
];

function inWindow(dateStr: string, range: Range, now: Date): boolean {
  const date = businessDate(dateStr);
  const today = now.toISOString().slice(0, 10);
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() - (now.getUTCDay() + 6) % 7);
  const start = {
    daily: today, weekly: monday.toISOString().slice(0, 10),
    monthly: `${today.slice(0, 7)}-01`, yearly: `${today.slice(0, 4)}-01-01`,
  }[range];
  return date >= start && date <= today;
}

function utcDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day));
}

function buildTrend(
  range: Range,
  now: Date,
  treatments: Treatment[]
): { label: string; value: number }[] {
  const buckets: { start: Date; end: Date; label: string }[] = [];

  if (range === "daily") {
    for (let i = 6; i >= 0; i--) {
      const s = utcDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i);
      buckets.push({
        start: s,
        end: s,
        label: s.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" }),
      });
    }
  } else if (range === "weekly") {
    const dow = (now.getUTCDay() + 6) % 7; // 0 = Monday
    const weekStart = utcDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - dow);
    for (let i = 7; i >= 0; i--) {
      const s = new Date(weekStart);
      s.setUTCDate(weekStart.getUTCDate() - i * 7);
      const e = new Date(s);
      e.setUTCDate(s.getUTCDate() + 6);
      buckets.push({
        start: s,
        end: e,
        label: s.toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" }),
      });
    }
  } else if (range === "monthly") {
    for (let i = 11; i >= 0; i--) {
      const s = utcDate(now.getUTCFullYear(), now.getUTCMonth() - i, 1);
      const e = utcDate(now.getUTCFullYear(), now.getUTCMonth() - i + 1, 0);
      buckets.push({
        start: s,
        end: e,
        label: s.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }),
      });
    }
  } else {
    for (let i = 4; i >= 0; i--) {
      const s = utcDate(now.getUTCFullYear() - i, 0, 1);
      const e = utcDate(now.getUTCFullYear() - i, 11, 31);
      buckets.push({ start: s, end: e, label: String(s.getUTCFullYear()) });
    }
  }

  const payments = paymentEvents(treatments);
  return buckets.map(({ label, start, end }) => ({
    label,
    value: payments.filter(({ date }) => date >= start.toISOString().slice(0, 10)
      && date <= end.toISOString().slice(0, 10)).reduce((sum, payment) => sum + payment.amount, 0),
  }));
}

function trendTitle(range: Range): string {
  return range === "daily"
    ? "Revenue trend — last 7 days"
    : range === "weekly"
    ? "Revenue trend — last 8 weeks"
    : range === "monthly"
    ? "Revenue trend — last 12 months"
    : "Revenue trend — last 5 years";
}

export default function Reports() {
  const treatments = useStore(treatmentsStore);
  const expenses = useStore(expensesStore);
  const [range, setRange] = useState<Range>("monthly");

  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date(`${todayISO()}T00:00:00Z`));
  }, []);

  const data = useMemo(() => {
    if (!now) return null;
    const inT = treatments.filter((t) => inWindow(t.date, range, now) && !t.voided);
    const inE = expenses.filter((e) => inWindow(e.date, range, now));

    const payments = paymentEvents(treatments).filter(({ date }) => inWindow(date, range, now));
    const revenue = payments.reduce((sum, payment) => sum + payment.amount, 0);
    const stockCost = payments.reduce((sum, payment) => sum + payment.cost, 0);
    const cost = inE.reduce((s, e) => s + e.amount, 0);

    const serviceCount: Record<string, number> = {};
    inT.forEach((t) => {
      serviceCount[t.service] = (serviceCount[t.service] || 0) + 1;
    });
    const topServices = Object.entries(serviceCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const customerSpend: Record<string, number> = {};
    inT.forEach((t) => {
      customerSpend[t.clientName] =
        (customerSpend[t.clientName] || 0) + treatNet(t);
    });
    const topCustomers = Object.entries(customerSpend)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const expenseByCat: Record<string, number> = {};
    inE.forEach((e) => {
      expenseByCat[e.category] = (expenseByCat[e.category] || 0) + e.amount;
    });
    const topExpenses = Object.entries(expenseByCat)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    // Revenue trend — dynamic per selected range (daily/weekly/monthly/yearly)
    const trend = buildTrend(range, now, treatments);

    return {
      revenue,
      cost,
      stockCost,
      profit: revenue - cost - stockCost,
      inT,
      inE,
      topServices,
      topCustomers,
      topExpenses,
      trend,
    };
  }, [treatments, expenses, range, now]);

  if (!data) {
    return (
      <div className="page-head">
        <div className="page-title">Reports</div>
      </div>
    );
  }

  const donutData = data.topExpenses.map(([label, value], i) => ({
    label,
    value,
    color: PIE_COLORS[i % PIE_COLORS.length],
  }));

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="page-title">Reports</div>
          <div className="page-sub">
            {range === "daily" && "Today's summary"}
            {range === "weekly" && "Last 7 days"}
            {range === "monthly" && "This month"}
            {range === "yearly" && "This year"}
          </div>
        </div>
        <div className="head-actions">
          <PrintButton />
        </div>
      </div>

      <div className="range-select" style={{ marginBottom: 20 }}>
        {RANGES.map((r) => (
          <button
            key={r.key}
            className={`range-btn ${range === r.key ? "active" : ""}`}
            onClick={() => setRange(r.key)}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="stat-grid">
        <StatCard
          label="Revenue"
          value={fmtMoney(data.revenue)}
          sub={`${data.inT.length} treatments`}
          tone="green"
        />
        <StatCard
          label="Expenses"
          value={fmtMoney(data.cost)}
          sub={`${data.inE.length} expenses`}
          tone="red"
        />
        <StatCard
          label="Estimated Profit"
          value={fmtMoney(data.profit)}
          tone={data.profit >= 0 ? "green" : "red"}
          sub={`After recorded expenses and ${fmtMoney(data.stockCost)} net stock cost`}
        />
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">{trendTitle(range)}</div>
        </div>
        <div className="card-body">
          <LineChart data={data.trend} />
        </div>
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <div className="card">
            <div className="card-head">
              <div className="card-title">Expense Breakdown</div>
            </div>
            <div className="card-body">
              {donutData.length === 0 ? (
                <div className="chart-empty">Koi expense nahi</div>
              ) : (
                <DonutChart data={donutData} centerLabel="Expenses" />
              )}
            </div>
          </div>
        </div>

        <div className="dash-col">
          <div className="card">
            <div className="card-head">
              <div className="card-title">Top Customers</div>
            </div>
            <div className="card-body flush">
              {data.topCustomers.length === 0 ? (
                <div className="empty-state">
                  <p>No customers in this period.</p>
                </div>
              ) : (
                <ul className="compact-list">
                  {data.topCustomers.map(([name, spent], i) => (
                    <li className="compact-row" key={name}>
                      <div className="compact-avatar">{i + 1}</div>
                      <div className="compact-main">
                        <div className="compact-title">{name}</div>
                      </div>
                      <div className="compact-right mono green-text">
                        {fmtMoney(spent)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {data.topServices.length > 0 && (
        <div className="card">
          <div className="card-head">
            <div className="card-title">Top Services</div>
          </div>
          <div className="card-body">
            {data.topServices.map(([service, count], i) => {
              const total = data.inT.length;
              const pct = Math.round((count / total) * 100);
              return (
                <div key={service} style={{ marginBottom: 14 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 6,
                      fontSize: 13,
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>
                      {i + 1}. {service}
                    </span>
                    <span className="mono">
                      {count}× · {pct}%
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: pct + "%" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <DeskDataTable title="Treatment log" rows={[...data.inT].sort((a,b) => b.date.localeCompare(a.date))}
        rowKey={(entry) => entry.id} printAll
        searchPlaceholder="Search treatment log"
        matches={(entry, query) => `${entry.clientName} ${entry.service} ${entry.paymentMethod}`.toLowerCase().includes(query)}
        emptyMessage="No treatments for this period."
        columns={[
          { key:"customer", heading:"Customer", cell:(entry) => <strong>{entry.clientName}</strong> },
          { key:"service", heading:"Service", cell:(entry) => entry.service },
          { key:"amount", heading:"Amount", align:"right", cell:(entry) => fmtMoney(treatNet(entry)) },
          { key:"payment", heading:"Payment", cell:(entry) => <span className="desk-payment-tag">{entry.paymentMethod || "Unrecorded"}</span> },
          { key:"date", heading:"Date", cell:(entry) => fmtDate(entry.date) },
        ]}
      />

    </div>
  );
}