"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight, CreditCard, IndianRupee, PackageOpen,
  ReceiptText, Wallet, WalletCards
} from "lucide-react";
import {
  businessDate, expensesStore, fmtDate, fmtMoney, stockStore,
  todayISO, treatmentsStore, treatNet, paymentEvents,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { DeskDataTable } from "@/components/ui/datatable-1";

const METHODS = [
  { name: "Cash", icon: Wallet, tone: "cash" },
  { name: "UPI", icon: WalletCards, tone: "upi" },
  { name: "Card", icon: CreditCard, tone: "card" },
] as const;
const RANGES = [{ label: "Today", days: 1 }, { label: "7 days", days: 7 }, { label: "30 days", days: 30 }] as const;

function dateBefore(today: string, days: number) {
  const date = new Date(`${today}T12:00:00+05:30`);
  date.setUTCDate(date.getUTCDate() - days);
  return todayISO(date);
}

export default function Dashboard() {
  const treatments = useStore(treatmentsStore);
  const stock = useStore(stockStore);
  const expenses = useStore(expensesStore);
  const [today, setToday] = useState(() => todayISO());
  const [days, setDays] = useState<number>(1);
  const [selectedDate, setSelectedDate] = useState("");

  useEffect(() => {
    const refresh = () => setToday(todayISO());
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const end = selectedDate || today;
  const start = dateBefore(end, days - 1);
  const inRange = (value: string) => {
    const date = businessDate(value);
    return date >= start && date <= end;
  };
  const payments = paymentEvents(treatments);
  const selection = payments.filter((entry) => inRange(entry.date));
  const paidCount = treatments.filter((entry) =>
    entry.paymentMethod && inRange(entry.date) && (!entry.voided || businessDate(entry.voided.at) > end),
  ).length;
  const collections = selection.reduce((total, entry) => total + entry.amount, 0);
  const operatingExpenses = expenses.filter((expense) => inRange(expense.date))
    .reduce((total, expense) => total + expense.amount, 0);
  const lowStock = stock.filter((item) => item.quantity <= item.minQuantity);
  const recent = [...treatments].reverse()
    .filter((entry) => inRange(entry.date))
    .sort((a, b) => (b.receipt?.createdAt ?? b.date).localeCompare(a.receipt?.createdAt ?? a.date));
  const chartDays = Math.max(days, 7);
  const trend = Array.from({ length: chartDays }, (_, i) => {
    const date = dateBefore(end, chartDays - i - 1);
    const label = new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", {
      ...(chartDays === 7 ? {weekday:"short"} : {day:"numeric"}), timeZone:"Asia/Kolkata"
    });
    return { date, label, value: payments.filter((entry) => entry.date === date)
      .reduce((total, entry) => total + entry.amount, 0) };
  });
  const maximum = Math.max(...trend.map(({value}) => Math.abs(value)), 1);
  const methods = METHODS.map(({name, icon, tone}) => ({
    name, icon, tone, amount: selection.filter((entry) => entry.method === name)
      .reduce((total, entry) => total + entry.amount, 0),
  }));
  let runningPercent = 0;
  const segments = methods.map(({tone,amount}) => {
    const startPercent = runningPercent;
    runningPercent += collections > 0 ? (amount / collections) * 100 : 0;
    return `var(--desk-${tone}) ${startPercent}% ${runningPercent}%`;
  });

  const cards = [
    { label: "Collections", value: fmtMoney(collections), icon: IndianRupee, featured: true, note: "Net of voids" },
    { label: "Paid entries", value: paidCount, icon: ReceiptText, note: "Completed at the desk" },
    { label: "Operating expenses", value: fmtMoney(operatingExpenses), icon: Wallet, note: "Recorded expenses" },
    { label: "Low-stock items", value: lowStock.length, icon: PackageOpen, note: "Current stock levels" },
  ];

  return (
    <div className="desk-dashboard">
      <div className="desk-page-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Front desk collections, activity and inventory.</p>
        </div>
        <div className="desk-range-group">
          <label className="desk-date-filter">
            <span>Specific day</span>
            <input
              type="date"
              value={selectedDate}
              max={today}
              onChange={(event) => {
                const { value, validity } = event.currentTarget;
                if (!validity.valid) return;
                setSelectedDate(value);
                setDays(1);
              }}
            />
          </label>
          <div className="desk-range" role="group" aria-label="Dashboard period">
            {RANGES.map((range) => (
              <button key={range.days} type="button" aria-pressed={!selectedDate && days === range.days} onClick={() => { setSelectedDate(""); setDays(range.days); }}>{range.label}</button>
            ))}
          </div>
        </div>
      </div>

      <section className="desk-metrics" aria-label="Period summary">
        {cards.map(({label,value,icon:Icon,featured,note}, index) => (
          <article key={label} style={{ animationDelay: `${index * 55}ms` }} className={`desk-panel desk-metric${featured ? " desk-featured" : ""}`}>
            <div className="desk-metric-top"><h2>{label}</h2><span><Icon size={17} strokeWidth={1.85} aria-hidden="true" /></span></div>
            <strong key={`${end}-${days}-${value}`} className="desk-metric-value" data-testid={featured ? "today-collections" : undefined}>{value}</strong>
            <p>{note}</p>
          </article>
        ))}
      </section>

      <div className="desk-insights">
        <section className="desk-panel desk-trend">
          <div className="desk-panel-heading">
            <div><h2>Collections trend</h2><p>{selectedDate ? `${chartDays} days ending ${fmtDate(end)}` : `Last ${chartDays} days`}</p></div>
            <span className="desk-chart-key"><i /> Net collections{trend.some((point) => point.value < 0) && " · Red shows net reversals"}</span>
          </div>
          <div className="desk-bars" key={`${end}-${chartDays}`} role="img" aria-label={trend.map((point) => `${fmtDate(point.date)}: ${fmtMoney(point.value)}`).join(", ")}>
            {trend.map((point, i) => (
              <div className="desk-bar-column" key={point.date} title={`${fmtDate(point.date)} · ${fmtMoney(point.value)}`}>
                <div className="desk-bar-track"><div className={["desk-bar", point.date === end && "is-today", point.value < 0 && "is-reversal"].filter(Boolean).join(" ")} style={{height:`${(Math.abs(point.value) / maximum) * 100}%`, animationDelay:`${Math.min(i * 28, 250)}ms`}} /></div>
                <span>{chartDays === 7 || i % 5 === 0 ? point.label : "\u00a0"}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="desk-panel desk-collections">
          <h2>Payment breakdown</h2>
          <p>Net collections by payment method</p>
          <div className="desk-donut" key={`${end}-${days}`} style={{background:collections > 0 && methods.every(({ amount }) => amount >= 0) ? `conic-gradient(${segments.join(", ")})` : "var(--desk-line)"}}>
            <div><span>Total</span><strong>{fmtMoney(collections)}</strong></div>
          </div>
          <dl className="desk-payments">
            {methods.map(({name,icon:Icon,tone,amount}) => (
              <div key={name}><dt><Icon className={`desk-tone-${tone}`} size={17} aria-hidden="true" />{name}</dt><dd>{fmtMoney(amount)}</dd></div>
            ))}
          </dl>
        </section>
      </div>

      <div className="desk-activity">
        <DeskDataTable
          title="Recent activity" rows={recent} rowKey={(entry) => entry.id}
          searchPlaceholder="Search checkout activity" emptyMessage="No matching checkout entries."
          matches={(entry, query) => `${entry.clientName} ${entry.service} ${entry.paymentMethod} ${entry.receipt?.number ?? ""}`.toLowerCase().includes(query)}
          actions={<Link className="desk-table-action" href="/treatments/">Checkout <ArrowUpRight size={15} aria-hidden="true" /></Link>}
          columns={[
            { key:"customer", heading:"Customer", cell:(entry) => <Link className="desk-customer" href={`/treatments/#receipt-${entry.id}`}><span aria-hidden="true">{entry.clientName.slice(0, 1)}</span>{entry.clientName}</Link> },
            { key:"service", heading:"Service", cell:(entry) => entry.service },
            { key:"date", heading:"Date", cell:(entry) => fmtDate(businessDate(entry.date)) },
            { key:"method", heading:"Payment", cell:(entry) => <span className={`desk-payment-tag${entry.paymentMethod && !entry.voided ? " desk-paid" : ""}`}>{entry.voided ? "Voided" : entry.paymentMethod || "Unrecorded"}</span> },
            { key:"total", heading:"Amount", align:"right", cell:(entry) => fmtMoney(treatNet(entry)) },
          ]}
        />
        <section className="desk-panel">
          <div className="desk-panel-heading"><h2>Stock alerts</h2><PackageOpen size={19} aria-hidden="true" /></div>
          {lowStock.length === 0 ? <p>All stock levels are healthy.</p> : (
            <ul className="desk-stock">{lowStock.map((item) => (
              <li key={item.id}><span>{item.name}</span><span>{item.quantity} {item.unit} left</span></li>
            ))}</ul>
          )}
          <Link className="desk-panel-link" href="/stock/">Review inventory <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </section>
      </div>
    </div>
  );
}
