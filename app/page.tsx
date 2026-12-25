"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LineChart } from "@/components/Charts";
import {
  businessDate, expensesStore, fmtDate, fmtMoney, stockStore,
  todayISO, treatmentsStore, treatNet,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";

const METHODS = ["Cash", "UPI", "Card"] as const;

export default function Dashboard() {
  const treatments = useStore(treatmentsStore);
  const stock = useStore(stockStore);
  const expenses = useStore(expensesStore);
  const [today, setToday] = useState(() => todayISO());

  useEffect(() => {
    const refresh = () => setToday(todayISO());
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const todayEntries = treatments.filter((entry) => businessDate(entry.date) === today);
  const paidToday = todayEntries.filter((entry) => entry.paymentMethod);
  const collections = paidToday.reduce((total, entry) => total + treatNet(entry), 0);
  const operatingExpenses = expenses
    .filter((expense) => businessDate(expense.date) === today)
    .reduce((total, expense) => total + expense.amount, 0);
  const lowStock = stock.filter((item) => item.quantity <= item.minQuantity);
  const recent = [...treatments].reverse().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const trend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00+05:30`);
    date.setUTCDate(date.getUTCDate() - (6 - index));
    const key = todayISO(date);
    return {
      label: date.toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" }),
      value: treatments.filter((entry) => entry.paymentMethod && businessDate(entry.date) === key)
        .reduce((total, entry) => total + treatNet(entry), 0),
    };
  });

  return (
    <div className="desk-dashboard">
      <div className="desk-page-heading">
        <div>
          <h1>Front desk overview</h1>
          <p>Collections, customer activity and stock at a glance.</p>
        </div>
        <time dateTime={today}>{fmtDate(today)}</time>
      </div>

      <section className="desk-metrics" aria-label="Today's overview">
        <article className="desk-panel desk-featured">
          <h2>Today’s collections</h2>
          <strong data-testid="today-collections">{fmtMoney(collections)}</strong>
          <p>Recorded Cash, UPI and Card</p>
        </article>
        <article className="desk-panel">
          <h2>Paid entries</h2><strong>{paidToday.length}</strong><p>Recorded today</p>
        </article>
        <article className="desk-panel">
          <h2>Operating expenses</h2><strong>{fmtMoney(operatingExpenses)}</strong><p>Recorded today</p>
        </article>
        <article className="desk-panel">
          <h2>Low-stock items</h2><strong>{lowStock.length}</strong>
          <Link href="/stock/">Review stock →</Link>
        </article>
      </section>

      <div className="desk-insights">
        <section className="desk-panel">
          <h2>Collections trend</h2>
          <p>Last 7 days</p>
          <div role="img" aria-label={trend.map((point) => `${point.label}: ${fmtMoney(point.value)}`).join(", ")}>
            <LineChart data={trend} color="#694622" />
          </div>
        </section>
        <section className="desk-panel">
          <h2>Payment breakdown</h2>
          <p>Today’s recorded collections</p>
          <dl className="desk-payments">
            {METHODS.map((method) => {
              const amount = paidToday.filter((entry) => entry.paymentMethod === method)
                .reduce((total, entry) => total + treatNet(entry), 0);
              return (
                <div key={method}>
                  <dt>{method}</dt>
                  <dd>{fmtMoney(amount)}</dd>
                  <meter aria-label={method} min={0} max={Math.max(1, collections)} value={amount} />
                </div>
              );
            })}
          </dl>
        </section>
      </div>

      <div className="desk-activity">
        <section className="desk-panel">
          <div className="desk-panel-heading">
            <h2>Recent activity</h2><Link href="/treatments/">View checkout →</Link>
          </div>
          {recent.length === 0 ? <p>No checkout entries yet.</p> : (
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Recent checkout entries">
              <table>
                <thead><tr><th scope="col">Customer</th><th scope="col">Service</th><th scope="col">Date</th><th scope="col">Payment</th><th scope="col">Amount</th></tr></thead>
                <tbody>
                  {recent.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.clientName}</td><td>{entry.service}</td>
                      <td>{fmtDate(businessDate(entry.date))}</td><td>{entry.paymentMethod || "Unrecorded"}</td>
                      <td>{fmtMoney(treatNet(entry))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="desk-panel">
          <div className="desk-panel-heading"><h2>Stock alerts</h2><Link href="/stock/">Stock →</Link></div>
          {lowStock.length === 0 ? <p>All stock levels are healthy.</p> : (
            <ul className="desk-stock">
              {lowStock.map((item) => (
                <li key={item.id}><span>{item.name}</span><span>{item.quantity} {item.unit} left</span></li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
