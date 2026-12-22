"use client";

import { useEffect, useMemo, useState } from "react";
import {
  expensesStore,
  uid,
  todayISO,
  fmtMoney,
  fmtDate,
  Expense,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { Modal, EmptyState, Field } from "@/components/UI";

const CATEGORIES = [
  "Light Bill",
  "Salary",
  "Rent",
  "Water Bill",
  "Internet",
  "Products / Supplies",
  "Other",
];

const emptyForm = {
  category: "Light Bill",
  amount: "",
  description: "",
  date: "",
};

export default function Expenses() {
  const expenses = useStore(expensesStore);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [month, setMonth] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  useEffect(() => {
    setMonth(todayISO().slice(0, 7));
  }, []);

  function openAdd() {
    setEditing(null);
    setForm({ ...emptyForm, date: todayISO() });
    setOpen(true);
  }

  function openEdit(e: Expense) {
    setEditing(e);
    setForm({
      category: e.category,
      amount: String(e.amount),
      description: e.description,
      date: e.date.slice(0, 10),
    });
    setOpen(true);
  }

  function save(ev: React.FormEvent) {
    ev.preventDefault();
    if (!form.amount) return;
    if (editing) {
      expensesStore.write(
        expenses.map((e) =>
          e.id === editing.id
            ? {
                ...e,
                category: form.category,
                amount: parseFloat(form.amount) || 0,
                description: form.description.trim(),
                date: form.date || todayISO(),
              }
            : e
        )
      );
    } else {
      const exp: Expense = {
        id: uid(),
        category: form.category,
        amount: parseFloat(form.amount) || 0,
        description: form.description.trim(),
        date: form.date || todayISO(),
        createdAt: new Date().toISOString(),
      };
      expensesStore.write([...expenses, exp]);
    }
    setOpen(false);
  }

  function remove(id: string) {
    if (!confirm("Delete this expense?")) return;
    expensesStore.write(expenses.filter((e) => e.id !== id));
  }

  const monthExpenses = useMemo(
    () =>
      expenses
        .filter(
          (e) =>
            e.date.slice(0, 7) === month &&
            (catFilter === "All" || e.category === catFilter)
        )
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [expenses, month, catFilter]
  );

  const monthTotal = monthExpenses.reduce((s, e) => s + e.amount, 0);
  const byCat = useMemo(() => {
    const map: Record<string, number> = {};
    monthExpenses.forEach((e) => {
      map[e.category] = (map[e.category] || 0) + e.amount;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="page-title">Expenses</div>
          <div className="page-sub">Track bills, salaries, rent and more</div>
        </div>
        <div className="head-actions">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button className="btn" onClick={openAdd}>
            + Add Expense
          </button>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card red">
          <div className="stat-label">Month Total</div>
          <div className="stat-value">{fmtMoney(monthTotal)}</div>
          <div className="stat-sub">{monthExpenses.length} expenses</div>
        </div>
      </div>

      {byCat.length > 0 && (
        <div className="card">
          <div className="card-head">
            <div className="card-title">By Category — {month}</div>
          </div>
          <div className="card-body">
            {byCat.map(([cat, total]) => {
              const pct = monthTotal ? Math.round((total / monthTotal) * 100) : 0;
              return (
                <div key={cat} style={{ marginBottom: 14 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 6,
                      fontSize: 13,
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{cat}</span>
                    <span className="mono">
                      {fmtMoney(total)} · {pct}%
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

      {monthExpenses.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <EmptyState message="No expenses for this month." />
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-body flush">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Amount</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {monthExpenses.map((e) => (
                    <tr key={e.id}>
                      <td className="muted">{fmtDate(e.date)}</td>
                      <td>
                        <span className="pill">{e.category}</span>
                      </td>
                      <td>{e.description || "—"}</td>
                      <td className="mono red-text">{fmtMoney(e.amount)}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="icon-btn"
                            title="Edit"
                            onClick={() => openEdit(e)}
                          >
                            ✏️
                          </button>
                          <button
                            className="icon-btn"
                            title="Delete"
                            onClick={() => remove(e.id)}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit Expense" : "Add Expense"}
      >
        <form onSubmit={save}>
          <div className="form-grid">
            <Field label="Category">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Amount (₹) *">
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Date">
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
            <Field label="Description">
              <input
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="e.g. July electricity bill"
              />
            </Field>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn">
              {editing ? "Save Changes" : "Add Expense"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}