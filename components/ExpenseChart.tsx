import { fmtMoney } from "@/lib/store";

export function ExpenseChart({ categories, total }: { categories: { name: string; amount: number }[]; total: number }) {
  return (
    <section className="desk-panel reports-chart">
      <div className="desk-panel-heading"><div><h2>Expenses by category</h2><p>Operating expenses</p></div><strong>{fmtMoney(total / 100)}</strong></div>
      {categories.length ? <ul className="reports-expense-bars">
        {categories.map(({ name, amount }) => <li key={name}>
          <div><span>{name}</span><strong>{fmtMoney(amount / 100)}</strong></div>
          <span className="reports-bar-track" aria-hidden="true"><i style={{ width: `${(amount / Math.max(1, categories[0].amount)) * 100}%` }} /></span>
        </li>)}
      </ul> : <p className="reports-empty">No operating expenses for this period.</p>}
    </section>
  );
}
