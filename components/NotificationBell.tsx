"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import {
  stockStore,
  treatmentsStore,
  expensesStore,
  todayISO,
  businessDate,
  fmtMoney,
  treatNet,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";

function reorderQty(qty: number, minQty: number): number {
  const target = Math.max(minQty * 2, minQty + 5, 5);
  return Math.max(target - qty, minQty || 1);
}

export default function NotificationBell() {
  const stock = useStore(stockStore);
  const treatments = useStore(treatmentsStore);
  const expenses = useStore(expensesStore);

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [today, setToday] = useState("");
  useEffect(() => setToday(todayISO()), []);

  const low = stock.filter((s) => s.quantity <= s.minQuantity);
  const count = low.length;

  const dayT = today ? treatments.filter((t) => t.paymentMethod && businessDate(t.date) === today) : [];
  const revenue = dayT.reduce((s, t) => s + treatNet(t), 0);
  const dayE = today ? expenses.filter((e) => businessDate(e.date) === today) : [];
  const cost = dayE.reduce((s, e) => s + e.amount, 0);
  const netCollected = revenue - cost;

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  return (
    <div className="notif" ref={ref}>
      <button
        className="notif-btn"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
        aria-expanded={open}
        title="Notifications"
      >
        <Bell size={18} strokeWidth={1.8} aria-hidden="true" />
        {count > 0 && <span className="notif-badge">{count}</span>}
      </button>

      {open && (
        <div className="notif-panel">
          <div className="notif-panel-head">
            <strong>Notifications</strong>
            {count > 0 && <span className="pill">{count} alert</span>}
          </div>

          {/* Daily summary */}
          <div className="notif-section-title">Today’s summary</div>
          <div className="notif-summary">
            <div className="notif-sum-row">
              <span>Collections</span>
              <span className="mono green-text">{fmtMoney(revenue)}</span>
            </div>
            <div className="notif-sum-row">
              <span>Expenses</span>
              <span className="mono red-text">{fmtMoney(cost)}</span>
            </div>
            <div className="notif-sum-row notif-sum-total">
              <span>Collections less expenses</span>
              <span className="mono">{fmtMoney(netCollected)}</span>
            </div>
          </div>

          {/* Reorder reminders */}
          <div className="notif-section-title">
            Reorder reminders {count > 0 ? `(${count})` : ""}
          </div>
          {count === 0 ? (
            <div className="notif-empty">
              All stock levels are healthy
            </div>
          ) : (
            <ul className="notif-list">
              {low.map((s) => (
                <li key={s.id}>
                  <span className="notif-dot" />
                  <div className="notif-item-main">
                    <div className="notif-title">{s.name}</div>
                    <div className="notif-sub">
                      {s.quantity} {s.unit} left · order ~{reorderQty(s.quantity, s.minQuantity)}{" "}
                      {s.unit}
                      {s.supplier ? ` from ${s.supplier}` : ""}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <Link href="/stock/" className="notif-foot" onClick={() => setOpen(false)}>
            Review stock →
          </Link>
        </div>
      )}
    </div>
  );
}