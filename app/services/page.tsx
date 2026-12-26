"use client";

import { DeskDataTable, DeskRowActions } from "@/components/ui/datatable-1";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { useState } from "react";
import {
  servicesStore,
  stockStore,
  uid,
  fmtMoney,
  Service,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { Modal, Field } from "@/components/UI";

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
    const deductQty = form.linkedStockId ? Number(form.deductQty) : 0;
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
            <Plus size={16} aria-hidden="true" /> Add Service
          </button>
        </div>
      </div>

      <DeskDataTable title="Service catalog" rows={visible} rowKey={(service) => service.id}
        emptyMessage="No services match these filters."
        columns={[
          { key:"name", heading:"Service", cell:(service) => <strong>{service.name}</strong> },
          { key:"category", heading:"Category", cell:(service) => <span className="desk-payment-tag">{service.category}</span> },
          { key:"price", heading:"Price", align:"right", cell:(service) => fmtMoney(service.price) },
          { key:"stock", heading:"Auto-deduct stock", cell:(service) => service.linkedStockId ? `${stockName(service.linkedStockId)} × ${service.deductQty}` : "—" },
          { key:"actions", heading:"Actions", align:"right", cell:(service) => <DeskRowActions label={service.name} actions={[
            {label:"Edit",icon:Pencil,onSelect:()=>openEdit(service)},
            {label:"Delete",icon:Trash2,danger:true,onSelect:()=>remove(service.id)},
          ]} /> },
        ]}
      />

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