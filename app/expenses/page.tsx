"use client";

import { DeskDataTable, DeskRowActions } from "@/components/ui/datatable-1";
import Link from "next/link";
import { CalendarDays, FileSpreadsheet, Pencil, Plus, ReceiptText, Trash2, Wallet } from "lucide-react";

import { useEffect, useMemo, useState } from "react";
import {
  businessDate,
  expensesStore,
  saveExpense,
  todayISO,
  fmtMoney,
  fmtDate,
  Expense,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { ExpenseChart } from "@/components/ExpenseChart";
import { buildReport } from "@/lib/reports";
import { Modal, Field } from "@/components/UI";

import "../reports/reports.css";
import "./expenses.css";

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
  const [deleteError, setDeleteError] = useState("");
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
      date: businessDate(e.date),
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
    setDeleteError("");
    try {
      expensesStore.write(expensesStore.read().filter((expense) => expense.id !== id));
    } catch {
      setDeleteError("Unable to delete the expense. Try again.");
    }
  }

  const today = todayISO();
  const report = useMemo(() => {
    if (!month) return null;
    const lastDay = new Date(month + "-01T00:00:00Z");
    lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
    return buildReport({ start: month + "-01", end: month === today.slice(0, 7) ? today : lastDay.toISOString().slice(0, 10) }, [], expenses, []);
  }, [expenses, month, today]);
  const monthExpenses = report?.operating ?? [];
  const visible = catFilter === "All" ? monthExpenses : monthExpenses.filter((expense) => expense.category === catFilter);
  const topCategory = report?.categories[0];

  return (
    <div className="reports-page expenses-page">
      <header className="desk-page-heading">
        <div>
          <h1>Expenses</h1>
          <p>Record rent, salaries, utilities, and other operating costs.</p>
        </div>
        <div className="reports-actions">
          <Link className="btn btn-ghost" href={`/reports/?view=expenses${month ? `&month=${month}` : ""}`}>
            <FileSpreadsheet size={16} aria-hidden="true" /> Expense reports
          </Link>
          <button type="button" className="btn" onClick={openAdd}>
            <Plus size={16} aria-hidden="true" /> Add expense
          </button>
        </div>
      </header>

      <div className="desk-panel reports-controls expense-filters">
        <label>
          <CalendarDays size={16} aria-hidden="true" /> Month
          <input type="month" required value={month} max={today.slice(0, 7)}
            onChange={(event) => {
              if (event.target.validity.valid) setMonth(event.target.value);
            }} />
        </label>
        <label>
          Table category
          <select value={catFilter} onChange={(event) => setCatFilter(event.target.value)}>
            <option value="All">All categories</option>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <Link href="/stock/" className="expense-stock-link">Record supplier purchases in Stock &amp; Purchases</Link>
      </div>

      <div className="expense-metrics">
        <article className="desk-panel desk-metric desk-featured">
          <div className="desk-metric-top"><h2>Monthly operating expenses</h2><span><Wallet size={17} aria-hidden="true" /></span></div>
          <strong>{fmtMoney((report?.expenseTotal ?? 0) / 100)}</strong>
          <p>All categories for the selected month</p>
        </article>
        <article className="desk-panel desk-metric">
          <div className="desk-metric-top"><h2>Expense records</h2><span><ReceiptText size={17} aria-hidden="true" /></span></div>
          <strong>{monthExpenses.length}</strong>
          <p>{report?.categories.length ?? 0} categories with recorded expenses</p>
        </article>
        <article className="desk-panel desk-metric">
          <div className="desk-metric-top"><h2>Highest-spend category</h2></div>
          <strong>{topCategory ? fmtMoney(topCategory.amount / 100) : "—"}</strong>
          <p>{topCategory?.name ?? "No expenses this month"}</p>
        </article>
      </div>

      <ExpenseChart categories={report?.categories ?? []} total={report?.expenseTotal ?? 0} />

      {deleteError && <p className="alert alert-red" role="alert">{deleteError}</p>}
      <DeskDataTable title="Expense records" rows={visible} rowKey={(expense) => expense.id}
        searchPlaceholder="Search expenses"
        matches={(expense, query) => `${expense.category} ${expense.description}`.toLowerCase().includes(query)}
        emptyMessage="No expenses match the current filters."
        columns={[
          { key:"date", heading:"Date", cell:(expense) => fmtDate(businessDate(expense.date)) },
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