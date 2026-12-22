"use client";

import { useState } from "react";
import {
  servicesStore,
  stockStore,
  uid,
  fmtMoney,
  Service,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { Modal, EmptyState, Field } from "@/components/UI";

const CATEGORIES = ["Hair", "Grooming", "Skin", "Color", "Wellness", "Other"];

const emptyForm = {
  name: "",
  category: "Hair",
  price: "",
  linkedStockId: "",
  deductQty: "0",
};

export default function Services() {
  const services = useStore(servicesStore);
  const stock = useStore(stockStore);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [form, setForm] = useState(emptyForm);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const catOptions = ["All", ...Array.from(new Set(services.map((s) => s.category)))];
  const visible = services.filter(
    (s) =>
      (catFilter === "All" || s.category === catFilter) &&
      (!search || s.name.toLowerCase().includes(search.toLowerCase()))
  );

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(s: Service) {
    setEditing(s);
    setForm({
      name: s.name,
      category: s.category,
      price: String(s.price),
      linkedStockId: s.linkedStockId || "",
      deductQty: String(s.deductQty || 0),
    });
    setOpen(true);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const price = parseFloat(form.price) || 0;
    const deductQty = parseFloat(form.deductQty) || 0;
    if (editing) {
      servicesStore.write(
        services.map((s) =>
          s.id === editing.id
            ? {
                ...s,
                name: form.name.trim(),
                category: form.category,
                price,
                linkedStockId: form.linkedStockId,
                deductQty,
              }
            : s
        )
      );
    } else {
      servicesStore.write([
        ...services,
        {
          id: uid(),
          name: form.name.trim(),
          category: form.category,
          price,
          linkedStockId: form.linkedStockId,
          deductQty,
          createdAt: new Date().toISOString(),
        },
      ]);
    }
    setOpen(false);
  }

  function remove(id: string) {
    if (!confirm("Delete this service from the catalog?")) return;
    servicesStore.write(services.filter((s) => s.id !== id));
  }

  const stockName = (id: string) =>
    stock.find((s) => s.id === id)?.name ?? "";

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="page-title">Service Catalog</div>
          <div className="page-sub">
            {services.length} services · price list used for treatments
          </div>
        </div>
        <div className="head-actions">
          <input
            placeholder="Search service…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            {catOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button className="btn" onClick={openAdd}>
            + Add Service
          </button>
        </div>
      </div>

      {services.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <EmptyState message="No services yet. Add your first service." />
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-body flush">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Auto-deduct stock</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((s) => (
                    <tr key={s.id}>
                      <td style={{ fontWeight: 600 }}>{s.name}</td>
                      <td className="muted">{s.category}</td>
                      <td className="mono green-text">{fmtMoney(s.price)}</td>
                      <td className="muted">
                        {s.linkedStockId
                          ? `${stockName(s.linkedStockId)} × ${s.deductQty}`
                          : "—"}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="icon-btn" title="Edit" onClick={() => openEdit(s)}>
                            ✏️
                          </button>
                          <button className="icon-btn" title="Delete" onClick={() => remove(s.id)}>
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

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Service" : "Add Service"}>
        <form onSubmit={save}>
          <div className="form-grid">
            <Field label="Service Name *">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Haircut"
              />
            </Field>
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
            <Field label="Price (₹) *">
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="200"
              />
            </Field>
            <Field label="Auto-deduct stock (optional)">
              <select
                value={form.linkedStockId}
                onChange={(e) => setForm({ ...form, linkedStockId: e.target.value })}
              >
                <option value="">None</option>
                {stock.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.quantity} {s.unit})
                  </option>
                ))}
              </select>
            </Field>
            {form.linkedStockId && (
              <Field label="Deduct quantity per treatment">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.deductQty}
                  onChange={(e) => setForm({ ...form, deductQty: e.target.value })}
                  placeholder="1"
                />
              </Field>
            )}
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn">
              {editing ? "Save Changes" : "Add Service"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}