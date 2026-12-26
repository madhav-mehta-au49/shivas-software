"use client";

import { DeskDataTable, DeskRowActions } from "@/components/ui/datatable-1";
import Link from "next/link";
import { FileSpreadsheet, Pencil, Plus, Trash2 } from "lucide-react";

import { useEffect, useMemo, useState } from "react";
import {
  expensesStore,
  saveExpense,
  todayISO,
  fmtMoney,
  fmtDate,
  Expense,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { Modal, Field } from "@/components/UI";

const CATEGORIES = [
  "Light Bill",
  "Salary",
  "Rent",
  "Water Bill",
  "Internet",
  "Non-stock supplies",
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
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [month, setMonth] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const categories = [...new Set([...CATEGORIES, ...expenses.map((entry) => entry.category)])];
  useEffect(() => {
    setMonth(todayISO().slice(0, 7));
  }, []);

  function openAdd() {
    setError("");
    setEditing(null);
    setForm({ ...emptyForm, date: todayISO() });
    setOpen(true);
  }

  function openEdit(e: Expense) {
    setError("");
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
    try {
      saveExpense({ ...form, amount: Number(form.amount) }, editing?.id);
      setMonth(form.date.slice(0, 7));
      setCatFilter("All");
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save. Try again.");
    }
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
          <div className="page-sub">Track operating costs such as rent, utilities, and salaries. Enter inventory purchases under Stock.</div>
        </div>
        <div className="head-actions">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="All">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <Link className="btn btn-ghost" href="/reports/?view=expenses">
            <FileSpreadsheet size={16} aria-hidden="true" /> Expense reports
          </Link>
          <button className="btn" onClick={openAdd}>
            <Plus size={16} aria-hidden="true" /> Add Expense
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

      <DeskDataTable title="Expense records" rows={monthExpenses} rowKey={(expense) => expense.id}
        searchPlaceholder="Search expenses"
        matches={(expense, query) => `${expense.category} ${expense.description}`.toLowerCase().includes(query)}
        emptyMessage="No expenses for this month."
        columns={[
          { key:"date", heading:"Date", cell:(expense) => fmtDate(expense.date) },
          { key:"category", heading:"Category", cell:(expense) => <span className="desk-payment-tag">{expense.category}</span> },
          { key:"description", heading:"Description", cell:(expense) => expense.description || "—" },
          { key:"amount", heading:"Amount", align:"right", cell:(expense) => fmtMoney(expense.amount) },
          { key:"actions", heading:"Actions", align:"right", cell:(expense) => <DeskRowActions label={expense.description || expense.category} actions={[
            {label:"Edit",icon:Pencil,onSelect:()=>openEdit(expense)},
            {label:"Delete",icon:Trash2,danger:true,onSelect:()=>remove(expense.id)},
          ]} /> },
        ]}
      />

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
                {categories.map((c) => (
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
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Date">
              <input
                type="date"
                required
                max={todayISO()}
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
          {error && <p className="alert alert-red" role="alert">{error}</p>}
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