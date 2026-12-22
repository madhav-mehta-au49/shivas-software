"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  clientsStore,
  treatmentsStore,
  stockStore,
  expensesStore,
  seedDataIfEmpty,
  todayISO,
  fmtMoney,
  fmtDate,
  treatNet,
  StockItem,
  Treatment,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { LineChart } from "@/components/Charts";

function initials(name: string): string {
  const p = name.trim().split(/\s+/);
  if (p.length === 0) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
}

export default function Dashboard() {
  useEffect(() => {
    seedDataIfEmpty();
  }, []);

  const clients = useStore(clientsStore);
  const treatments = useStore(treatmentsStore);
  const stock = useStore(stockStore);
  const expenses = useStore(expensesStore);

  const [today, setToday] = useState("");
  const [dateLabel, setDateLabel] = useState("");
  useEffect(() => {
    const d = new Date();
    setToday(d.toISOString().slice(0, 10));
    setDateLabel(
      d.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    );
  }, []);

  const todayTreatments = today
    ? treatments.filter((t) => t.date.slice(0, 10) === today)
    : [];
  const todayRevenue = todayTreatments.reduce((s, t) => s + treatNet(t), 0);
  const todayExpenses = today
    ? expenses
        .filter((e) => e.date.slice(0, 10) === today)
        .reduce((s, e) => s + e.amount, 0)
    : 0;
  const todayProfit = todayRevenue - todayExpenses;

  const lowStock: StockItem[] = stock.filter((s) => s.quantity <= s.minQuantity);

  const recentTreatments: Treatment[] = [...treatments]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 6);

  const weekTrend = useMemo(() => {
    if (!today) return [];
    const base = new Date(today + "T00:00:00");
    const out: { label: string; value: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-IN", { weekday: "short" });
      const value = treatments
        .filter((t) => t.date.slice(0, 10) === iso)
        .reduce((s, t) => s + treatNet(t), 0);
      out.push({ label, value });
    }
    return out;
  }, [today, treatments]);

  const topServices = useMemo(() => {
    const counts: Record<string, number> = {};
    treatments.forEach((t) => {
      counts[t.service] = (counts[t.service] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [treatments]);
  const maxServiceCount = topServices[0]?.[1] || 1;

  return (
    <div>
      <div className="dash-hero2">
        <div>
          <div className="hero-eyebrow">{dateLabel || "\u00a0"}</div>
          <h1 className="hero-title">Welcome back 👋</h1>
          <p className="hero-sub">
            Aaj ka quick overview — revenue, customers aur stock alerts.
          </p>
        </div>
        <div className="hero-actions">
          <Link href="/treatments" className="btn">
            + New Treatment
          </Link>
          <Link href="/clients" className="btn btn-ghost">
            + Customer
          </Link>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card kpi-green">
          <div className="kpi-icon">₹</div>
          <div className="kpi-body">
            <div className="kpi-label">Today&apos;s Revenue</div>
            <div className="kpi-value">{fmtMoney(todayRevenue)}</div>
            <div className="kpi-sub">{todayTreatments.length} treatments today</div>
          </div>
        </div>
        <div className="kpi-card kpi-red">
          <div className="kpi-icon">💸</div>
          <div className="kpi-body">
            <div className="kpi-label">Today&apos;s Expenses</div>
            <div className="kpi-value">{fmtMoney(todayExpenses)}</div>
            <div className="kpi-sub">bills, salary, etc.</div>
          </div>
        </div>
        <div className="kpi-card kpi-teal">
          <div className="kpi-icon">📈</div>
          <div className="kpi-body">
            <div className="kpi-label">Today&apos;s Profit</div>
            <div className="kpi-value">{fmtMoney(todayProfit)}</div>
            <div className="kpi-sub">Revenue − Expenses</div>
          </div>
        </div>
        <div className="kpi-card kpi-gold">
          <div className="kpi-icon">👥</div>
          <div className="kpi-body">
            <div className="kpi-label">Customers</div>
            <div className="kpi-value">{clients.length}</div>
            <div className="kpi-sub">{lowStock.length} low-stock alerts</div>
          </div>
        </div>
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <div className="card">
            <div className="card-head">
              <div className="card-title">Revenue — last 7 days</div>
              <Link href="/reports" className="btn btn-ghost btn-sm">
                Reports
              </Link>
            </div>
            <div className="card-body">
              <LineChart data={weekTrend} />
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div className="card-title">Recent Treatments</div>
              <Link href="/treatments" className="btn btn-ghost btn-sm">
                View all
              </Link>
            </div>
            <div className="card-body flush">
              {recentTreatments.length === 0 ? (
                <div className="empty-state">
                  <p>No treatments yet. Add one to get started.</p>
                </div>
              ) : (
                <ul className="compact-list">
                  {recentTreatments.map((t) => (
                    <li className="compact-row" key={t.id}>
                      <div className="compact-avatar">{initials(t.clientName)}</div>
                      <div className="compact-main">
                        <div className="compact-title">{t.clientName}</div>
                        <div className="compact-sub">
                          {t.service} · {fmtDate(t.date)}
                        </div>
                      </div>
                      <div className="compact-right mono green-text">
                        {fmtMoney(treatNet(t))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="dash-col">
          <div className="card">
            <div className="card-head">
              <div className="card-title">Low Stock Alerts</div>
              <Link href="/stock" className="btn btn-ghost btn-sm">
                Stock
              </Link>
            </div>
            <div className="card-body flush">
              {lowStock.length === 0 ? (
                <div className="empty-state">
                  <p>All stock levels healthy ✅</p>
                </div>
              ) : (
                <ul className="compact-list">
                  {lowStock.map((s) => (
                    <li className="compact-row" key={s.id}>
                      <span className="kpi-dot" />
                      <div className="compact-main">
                        <div className="compact-title">{s.name}</div>
                        <div className="compact-sub">
                          {s.quantity} {s.unit} left
                          {s.supplier ? ` · ${s.supplier}` : ""}
                        </div>
                      </div>
                      <span className="badge badge-red">
                        {s.quantity} {s.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div className="card-title">Top Services</div>
            </div>
            <div className="card-body">
              {topServices.length === 0 ? (
                <div className="empty-state">
                  <p>No data yet.</p>
                </div>
              ) : (
                topServices.map(([name, count], i) => (
                  <div key={name} style={{ marginBottom: 14 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: 6,
                        fontSize: 13,
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>
                        {i + 1}. {name}
                      </span>
                      <span className="mono muted">{count}×</span>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{ width: Math.round((count / maxServiceCount) * 100) + "%" }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}