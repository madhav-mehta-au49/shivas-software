"use client";

import { DeskDataTable, DeskRowActions } from "@/components/ui/datatable-1";
import { Minus, PackagePlus, Pencil, Plus, Trash2 } from "lucide-react";

import { useState } from "react";
import {
  stockStore,
  restocksStore,
  uid,
  fmtMoney,
  fmtDate,
  daysToExpiry,
  StockItem,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { Modal, Field } from "@/components/UI";

const emptyForm = {
  name: "",
  category: "Shampoo",
  quantity: "",
  minQuantity: "5",
  unit: "pcs",
  purchasePrice: "",
  supplier: "",
  expiryDate: "",
};

const CATEGORIES = [
  "Shampoo",
  "Oil",
  "Color",
  "Gel / Wax",
  "Lotion / Cream",
  "Tools",
  "Other",
];

export default function Stock() {
  const stock = useStore(stockStore);
  const restocks = useStore(restocksStore);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StockItem | null>(null);
  const [form, setForm] = useState(emptyForm);

  const [restockFor, setRestockFor] = useState<StockItem | null>(null);
  const [restockForm, setRestockForm] = useState({
    quantity: "",
    supplier: "",
    unitCost: "",
    date: "",
    note: "",
  });

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(s: StockItem) {
    setEditing(s);
    setForm({
      name: s.name,
      category: s.category,
      quantity: String(s.quantity),
      minQuantity: String(s.minQuantity),
      unit: s.unit,
      purchasePrice: String(s.purchasePrice),
      supplier: s.supplier || "",
      expiryDate: s.expiryDate ? s.expiryDate.slice(0, 10) : "",
    });
    setOpen(true);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const qty = parseFloat(form.quantity) || 0;
    const min = parseFloat(form.minQuantity) || 0;
    if (editing) {
      stockStore.write(
        stock.map((s) =>
          s.id === editing.id
            ? {
                ...s,
                name: form.name.trim(),
                category: form.category,
                quantity: qty,
                minQuantity: min,
                unit: form.unit || "pcs",
                purchasePrice: parseFloat(form.purchasePrice) || 0,
                supplier: form.supplier.trim(),
                expiryDate: form.expiryDate,
              }
            : s
        )
      );
    } else {
      const item: StockItem = {
        id: uid(),
        name: form.name.trim(),
        category: form.category,
        quantity: qty,
        minQuantity: min,
        unit: form.unit || "pcs",
        purchasePrice: parseFloat(form.purchasePrice) || 0,
        supplier: form.supplier.trim(),
        expiryDate: form.expiryDate,
        createdAt: new Date().toISOString(),
      };
      stockStore.write([...stock, item]);
    }
    setOpen(false);
  }

  function remove(id: string) {
    if (!confirm("Delete this stock item?")) return;
    stockStore.write(stock.filter((s) => s.id !== id));
  }

  function setQty(id: string, delta: number) {
    stockStore.write(
      stock.map((s) =>
        s.id === id ? { ...s, quantity: Math.max(0, s.quantity + delta) } : s
      )
    );
  }

  function openRestock(s: StockItem) {
    setRestockFor(s);
    setRestockForm({
      quantity: "",
      supplier: s.supplier || "",
      unitCost: String(s.purchasePrice || ""),
      date: new Date().toISOString().slice(0, 10),
      note: "",
    });
  }

  function saveRestock(e: React.FormEvent) {
    e.preventDefault();
    if (!restockFor) return;
    const qty = parseFloat(restockForm.quantity) || 0;
    if (qty <= 0) return;
    const unitCost = parseFloat(restockForm.unitCost) || 0;
    const supplier = restockForm.supplier.trim();

    // increment stock + update default supplier/price
    stockStore.write(
      stock.map((s) =>
        s.id === restockFor.id
          ? {
              ...s,
              quantity: s.quantity + qty,
              supplier: supplier || s.supplier,
              purchasePrice: unitCost || s.purchasePrice,
            }
          : s
      )
    );

    restocksStore.write([
      ...restocks,
      {
        id: uid(),
        stockId: restockFor.id,
        itemName: restockFor.name,
        supplier,
        quantity: qty,
        unitCost,
        date: restockForm.date || new Date().toISOString().slice(0, 10),
        note: restockForm.note.trim(),
        createdAt: new Date().toISOString(),
      },
    ]);

    setRestockFor(null);
  }

  const lowStock = stock.filter((s) => s.quantity <= s.minQuantity);
  const stockValue = stock.reduce((s, i) => s + i.quantity * i.purchasePrice, 0);
  const expiring = stock.filter((s) => {
    const d = daysToExpiry(s.expiryDate);
    return d !== null && d <= 30;
  });
  const restockHistory = [...restocks].sort((a, b) => (a.date < b.date ? 1 : -1));

  const catOptions = ["All", ...Array.from(new Set(stock.map((s) => s.category)))];
  const visibleStock = stock.filter(
    (s) =>
      (catFilter === "All" || s.category === catFilter) &&
      (!search || s.name.toLowerCase().includes(search.toLowerCase()))
  );

  function expiryBadge(s: StockItem) {
    const d = daysToExpiry(s.expiryDate);
    if (d === null) return <span className="muted">—</span>;
    if (d < 0) return <span className="badge badge-red">Expired</span>;
    if (d <= 30) return <span className="badge badge-amber">{d}d left</span>;
    return <span className="mini-label">{fmtDate(s.expiryDate)}</span>;
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="page-title">Stock Management</div>
          <div className="page-sub">
            {lowStock.length > 0
              ? `${lowStock.length} item(s) low on stock`
              : "All stock levels healthy"}
          </div>
        </div>
        <div className="head-actions">
          <input
            placeholder="Search item…"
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
            + Add Item
          </button>
        </div>
      </div>

      {lowStock.length > 0 && (
        <div className="alert alert-red">
          <span className="badge badge-red">{lowStock.length}</span>
          These items are at or below their alert level — reorder soon.
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total Items</div>
          <div className="stat-value">{stock.length}</div>
        </div>
        <div className="stat-card amber">
          <div className="stat-label">Low Stock</div>
          <div className="stat-value">{lowStock.length}</div>
        </div>
        <div className="stat-card red">
          <div className="stat-label">Expiring ≤30d</div>
          <div className="stat-value">{expiring.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Stock Value</div>
          <div className="stat-value">{fmtMoney(stockValue)}</div>
        </div>
      </div>

      <DeskDataTable title="Inventory" rows={visibleStock} rowKey={(item) => item.id}
        selectionLabel={(item) => item.name}
        emptyMessage="No stock items match these filters."
        columns={[
          { key:"item", heading:"Item", cell:(item) => <strong>{item.name}</strong> },
          { key:"category", heading:"Category", cell:(item) => item.category },
          { key:"quantity", heading:"Qty", cell:(item) => `${item.quantity} ${item.unit}` },
          { key:"threshold", heading:"Alert at", cell:(item) => `${item.minQuantity} ${item.unit}` },
          { key:"supplier", heading:"Supplier", cell:(item) => item.supplier || "—" },
          { key:"expiry", heading:"Expiry", cell:expiryBadge },
          { key:"status", heading:"Status", cell:(item) => item.quantity <= item.minQuantity ? <span className="badge badge-amber">Low stock</span> : <span className="desk-payment-tag desk-paid">In stock</span> },
          { key:"actions", heading:"Actions", align:"right", cell:(item) => <DeskRowActions label={item.name} actions={[
            {label:"Restock",icon:PackagePlus,onSelect:()=>openRestock(item)},
            {label:"Remove 1",icon:Minus,onSelect:()=>setQty(item.id,-1)},
            {label:"Add 1",icon:Plus,onSelect:()=>setQty(item.id,1)},
            {label:"Edit",icon:Pencil,onSelect:()=>openEdit(item)},
            {label:"Delete",icon:Trash2,danger:true,onSelect:()=>remove(item.id)},
          ]} /> },
        ]}
      />
      <div className="checkout-recent">
        <DeskDataTable title="Purchase history" rows={restockHistory} rowKey={(entry) => entry.id}
          searchPlaceholder="Search purchases"
          matches={(entry, query) => `${entry.itemName} ${entry.supplier} ${entry.note}`.toLowerCase().includes(query)}
          emptyMessage="No purchases recorded yet."
          columns={[
            { key:"date", heading:"Date", cell:(entry) => fmtDate(entry.date) },
            { key:"item", heading:"Item", cell:(entry) => <strong>{entry.itemName}</strong> },
            { key:"supplier", heading:"Supplier", cell:(entry) => entry.supplier || "—" },
            { key:"qty", heading:"Qty", align:"right", cell:(entry) => entry.quantity },
            { key:"cost", heading:"Unit cost", align:"right", cell:(entry) => fmtMoney(entry.unitCost) },
            { key:"total", heading:"Total", align:"right", cell:(entry) => fmtMoney(entry.quantity * entry.unitCost) },
            { key:"note", heading:"Note", cell:(entry) => entry.note || "—" },
          ]}
        />
      </div>

      {/* Add / edit stock item */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit Stock Item" : "Add Stock Item"}
      >
        <form onSubmit={save}>
          <div className="form-grid">
            <Field label="Item Name *">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Shampoo"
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
            <Field label="Quantity *">
              <input
                required
                type="number"
                min="0"
                step="1"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Alert below (min qty) *">
              <input
                required
                type="number"
                min="0"
                step="1"
                value={form.minQuantity}
                onChange={(e) => setForm({ ...form, minQuantity: e.target.value })}
                placeholder="5"
              />
            </Field>
            <Field label="Unit">
              <input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="pcs / bottle / pack"
              />
            </Field>
            <Field label="Purchase Price (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Supplier">
              <input
                value={form.supplier}
                onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                placeholder="e.g. Beauty Mart"
              />
            </Field>
            <Field label="Expiry date">
              <input
                type="date"
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              />
            </Field>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn">
              {editing ? "Save Changes" : "Add Item"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Restock modal */}
      <Modal
        open={restockFor !== null}
        onClose={() => setRestockFor(null)}
        title={`Restock — ${restockFor?.name ?? ""}`}
      >
        <form onSubmit={saveRestock}>
          <div className="form-grid">
            <Field label="Quantity received *">
              <input
                required
                type="number"
                min="1"
                step="1"
                value={restockForm.quantity}
                onChange={(e) => setRestockForm({ ...restockForm, quantity: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Unit cost (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={restockForm.unitCost}
                onChange={(e) => setRestockForm({ ...restockForm, unitCost: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Supplier">
              <input
                value={restockForm.supplier}
                onChange={(e) => setRestockForm({ ...restockForm, supplier: e.target.value })}
                placeholder="Supplier name"
              />
            </Field>
            <Field label="Date">
              <input
                type="date"
                value={restockForm.date}
                onChange={(e) => setRestockForm({ ...restockForm, date: e.target.value })}
              />
            </Field>
            <Field label="Note">
              <input
                value={restockForm.note}
                onChange={(e) => setRestockForm({ ...restockForm, note: e.target.value })}
                placeholder="Optional"
              />
            </Field>
          </div>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setRestockFor(null)}>
              Cancel
            </button>
            <button type="submit" className="btn">
              Add to Stock
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}