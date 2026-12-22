"use client";

import { useEffect, useMemo, useState } from "react";
import {
  treatmentsStore,
  expensesStore,
  fmtMoney,
  fmtDate,
  treatNet,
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
  const d = new Date(dateStr);
  if (range === "daily") {
    return d.toDateString() === now.toDateString();
  }
  if (range === "weekly") {
    const start = new Date(now);
    start.setDate(now.getDate() - 7);
    return d >= start && d <= now;
  }
  if (range === "monthly") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return d >= start && d <= now;
  }
  const start = new Date(now.getFullYear(), 0, 1);
  return d >= start && d <= now;
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function buildTrend(
  range: Range,
  now: Date,
  treatments: Treatment[]
): { label: string; value: number }[] {
  const buckets: { start: Date; end: Date; label: string }[] = [];

  if (range === "daily") {
    for (let i = 6; i >= 0; i--) {
      const s = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      buckets.push({
        start: s,
        end: endOfDay(s),
        label: s.toLocaleDateString("en-IN", { weekday: "short" }),
      });
    }
  } else if (range === "weekly") {
    const dow = (now.getDay() + 6) % 7; // 0 = Monday
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow);
    for (let i = 7; i >= 0; i--) {
      const s = new Date(weekStart);
      s.setDate(weekStart.getDate() - i * 7);
      const e = new Date(s);
      e.setDate(s.getDate() + 6);
      buckets.push({
        start: s,
        end: endOfDay(e),
        label: s.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      });
    }
  } else if (range === "monthly") {
    for (let i = 11; i >= 0; i--) {
      const s = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const e = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
      buckets.push({
        start: s,
        end: endOfDay(e),
        label: s.toLocaleDateString("en-IN", { month: "short" }),
      });
    }
  } else {
    for (let i = 4; i >= 0; i--) {
      const s = new Date(now.getFullYear() - i, 0, 1);
      const e = new Date(now.getFullYear() - i, 11, 31);
      buckets.push({ start: s, end: endOfDay(e), label: String(s.getFullYear()) });
    }
  }

  return buckets.map((b) => ({
    label: b.label,
    value: treatments
      .filter((t) => {
        const d = new Date(t.date);
        return d >= b.start && d <= b.end;
      })
      .reduce((sum, t) => sum + treatNet(t), 0),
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
    setNow(new Date());
  }, []);

  const data = useMemo(() => {
    if (!now) return null;
    const inT = treatments.filter((t) => inWindow(t.date, range, now));
    const inE = expenses.filter((e) => inWindow(e.date, range, now));

    const revenue = inT.reduce((s, t) => s + treatNet(t), 0);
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
      profit: revenue - cost,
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
          label="Net Profit"
          value={fmtMoney(data.profit)}
          tone={data.profit >= 0 ? "green" : "red"}
          sub="Revenue − Expenses"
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

      {data.inT.length === 0 && data.inE.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <div className="empty-state">
              <p>No data for this period yet.</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-head">
            <div className="card-title">Treatment Log</div>
          </div>
          <div className="card-body flush">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Service</th>
                    <th>Amount</th>
                    <th>Payment</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.inT]
                    .sort((a, b) => (a.date < b.date ? 1 : -1))
                    .map((t) => (
                      <tr key={t.id}>
                        <td style={{ fontWeight: 600 }}>{t.clientName}</td>
                        <td>{t.service}</td>
                        <td className="mono green-text">
                          {fmtMoney(treatNet(t))}
                        </td>
                        <td>
                          <span className="pill">{t.paymentMethod || "Cash"}</span>
                        </td>
                        <td className="muted">{fmtDate(t.date)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}