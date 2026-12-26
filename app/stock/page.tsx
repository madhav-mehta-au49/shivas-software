"use client";

import { DeskDataTable, DeskRowActions } from "@/components/ui/datatable-1";
import { ListPlus, PackagePlus, Pencil, Plus, Trash2 } from "lucide-react";

import { useState } from "react";
import {
  stockStore,
  restocksStore,
  adjustmentsStore, adjustStock, businessDate, receiveStock, removeUnusedStock, retailPrice, saveStockItem, todayISO, treatmentsStore,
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
  retailPrice: "",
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

function stockValuePaise(item: StockItem) {
  return Math.round(item.quantity * item.purchasePrice * 100);
}

export default function Stock() {
  const stock = useStore(stockStore);
  const restocks = useStore(restocksStore);
  const adjustments = useStore(adjustmentsStore);
  const treatments = useStore(treatmentsStore);
  const [error, setError] = useState("");
  const [adjustFor, setAdjustFor] = useState<StockItem | null>(null);
  const [adjustment, setAdjustment] = useState({ delta: "", reason: "" });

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
    setError("");
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(s: StockItem) {
    setError("");
    setEditing(s);
    setForm({
      name: s.name,
      category: s.category,
      quantity: String(s.quantity),
      minQuantity: String(s.minQuantity),
      unit: s.unit,
      purchasePrice: String(s.purchasePrice),
      retailPrice: String(retailPrice(s) ?? ""),
      supplier: s.supplier || "",
      expiryDate: s.expiryDate ? s.expiryDate.slice(0, 10) : "",
    });
    setOpen(true);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      saveStockItem({
        ...form, quantity: Number(form.quantity), minQuantity: Number(form.minQuantity),
        unit: form.unit.trim() || "pcs", purchasePrice: Number(form.purchasePrice),
        retailPrice: Number(form.retailPrice),
        supplier: form.supplier.trim(),
      }, editing?.id);
      setOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save. Try again.");
    }
  }

  function remove(id: string) {
    if (!confirm("Delete this unused stock item?")) return;
    setError("");
    try {
      removeUnusedStock(id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete. Try again.");
    }
  }

  function openRestock(s: StockItem) {
    setError("");
    setRestockFor(s);
    setRestockForm({
      quantity: "",
      supplier: s.supplier || "",
      unitCost: String(s.purchasePrice),
      date: todayISO(),
      note: "",
    });
  }

  function saveRestock(e: React.FormEvent) {
    e.preventDefault();
    if (!restockFor) return;
    try {
      receiveStock({
        ...restockForm, stockId: restockFor.id,
        quantity: Number(restockForm.quantity), unitCost: Number(restockForm.unitCost),
      });
      setRestockFor(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to record the purchase. Try again.");
    }
  }

  function saveAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustFor) return;
    try {
      adjustStock(adjustFor.id, Number(adjustment.delta), adjustment.reason);
      setAdjustFor(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to adjust stock. Try again.");
    }
  }

  const itemName = (id: string) => stock.find((item) => item.id === id)?.name ?? "Previous stock item";
  const movements = [
    ...restocks.map((entry) => ({
      id: `purchase-${entry.id}`, date: entry.date, timestamp: entry.createdAt,
      name: entry.itemName, kind: "Purchase", delta: entry.quantity, detail: entry.supplier,
    })),
    ...adjustments.map((entry) => ({
      id: `adjustment-${entry.id}`, date: businessDate(entry.createdAt), timestamp: entry.createdAt,
      name: entry.itemName, kind: "Adjustment", delta: entry.delta, detail: entry.reason,
    })),
    ...treatments.flatMap((entry) => entry.receipt?.stockDeductions.flatMap((line) => {
      const name = line.itemName ?? itemName(line.productId);
      const detail = entry.receipt!.number;
      const deduction = { id: `sale-${entry.id}-${line.productId}`, date: businessDate(entry.date),
        timestamp: entry.receipt!.createdAt, name, kind: "Checkout", delta: -line.quantity, detail };
      return entry.voided ? [deduction, {
        ...deduction, id: `void-${entry.id}-${line.productId}`, date: businessDate(entry.voided.at),
        timestamp: entry.voided.at, kind: "Void", delta: line.quantity, detail: `${detail} · ${entry.voided.reason}`,
      }] : [deduction];
    }) ?? []),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.timestamp.localeCompare(a.timestamp));

  const lowStock = stock.filter((s) => s.quantity <= s.minQuantity);
  const stockValue = stock.reduce((total, item) => total + stockValuePaise(item), 0) / 100;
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
            <Plus size={16} aria-hidden="true" /> Add Item
          </button>
        </div>
      </div>

      {!open && !restockFor && !adjustFor && error && <p className="alert alert-red" role="alert">{error}</p>}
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
        emptyMessage="No stock items match these filters."
        columns={[
          { key:"item", heading:"Item", cell:(item) => <strong>{item.name}</strong> },
          { key:"category", heading:"Category", cell:(item) => item.category },
          { key:"quantity", heading:"On hand", cell:(item) => `${item.quantity} ${item.unit}` },
          { key:"threshold", heading:"Alert at", cell:(item) => `${item.minQuantity} ${item.unit}` },
          { key:"cost", heading:"Avg. unit cost", align:"right", cell:(item) => fmtMoney(item.purchasePrice) },
          { key:"value", heading:"Stock value", align:"right", cell:(item) => <strong>{fmtMoney(stockValuePaise(item) / 100)}</strong> },
          { key:"retail", heading:"Retail price", align:"right", cell:(item) => retailPrice(item) ? fmtMoney(retailPrice(item)!) : "—" },
          { key:"supplier", heading:"Supplier", cell:(item) => item.supplier || "—" },
          { key:"expiry", heading:"Expiry", cell:expiryBadge },
          { key:"status", heading:"Status", cell:(item) => item.quantity <= item.minQuantity ? <span className="badge badge-amber">Low stock</span> : <span className="desk-payment-tag desk-paid">In stock</span> },
          { key:"actions", heading:"Actions", align:"right", cell:(item) => <DeskRowActions label={item.name} actions={[
            {label:"Restock",icon:PackagePlus,onSelect:()=>openRestock(item)},
            {label:"Adjust stock",icon:ListPlus,onSelect:()=>{
              setError("");
              setAdjustment({ delta: "", reason: "" });
              setAdjustFor(item);
            }},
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

      <div className="checkout-recent">
        <DeskDataTable title="Stock movements" rows={movements} rowKey={(entry) => entry.id}
          searchPlaceholder="Search stock movements"
          matches={(entry, query) => `${entry.name} ${entry.kind} ${entry.detail}`.toLowerCase().includes(query)}
          emptyMessage="No stock movements recorded yet."
          columns={[
            { key:"date", heading:"Date", cell:(entry) => fmtDate(entry.date) },
            { key:"item", heading:"Item", cell:(entry) => <strong>{entry.name}</strong> },
            { key:"type", heading:"Type", cell:(entry) => <span className="desk-payment-tag">{entry.kind}</span> },
            { key:"change", heading:"Change", align:"right", cell:(entry) => `${entry.delta > 0 ? "+" : ""}${entry.delta}` },
            { key:"detail", heading:"Details", cell:(entry) => entry.detail || "—" },
          ]}
        />
      </div>

      <Modal open={adjustFor !== null} onClose={() => { setAdjustFor(null); setError(""); }}
        title={`Adjust stock — ${adjustFor?.name ?? ""}`}>
        <form onSubmit={saveAdjustment}>
          <div className="form-grid">
            <Field label="Quantity change">
              <input required type="number" step="1" placeholder="e.g. -2"
                value={adjustment.delta} onChange={(e) => setAdjustment({ ...adjustment, delta: e.target.value })} />
            </Field>
            <Field label="Reason">
              <input required placeholder="e.g. Two damaged bottles" value={adjustment.reason}
                onChange={(e) => setAdjustment({ ...adjustment, reason: e.target.value })} />
            </Field>
          </div>
          {error && <p className="alert alert-red" role="alert">{error}</p>}
          <div className="form-actions"><button type="submit" className="btn">Save Adjustment</button></div>
        </form>
      </Modal>

      <Modal
        open={open}
        onClose={() => { setOpen(false); setError(""); }}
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
            <Field label={editing ? "Current quantity" : "Opening quantity"}>
              <input
                required
                type="number"
                min="0"
                step="1"
                readOnly={!!editing}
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
                readOnly={!!editing}
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="pcs / bottle / pack"
              />
            </Field>
            <Field label={editing ? "Average unit cost (₹)" : "Opening unit cost (₹)"}>
              <input
                type="number"
                min="0"
                step="0.01"
                readOnly={!!editing}
                value={form.purchasePrice}
                onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Retail price (₹) · 0 disables sale">
              <input type="number" min="0" step="0.01" value={form.retailPrice}
                onChange={(e) => setForm({ ...form, retailPrice: e.target.value })} />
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
          {error && <p className="alert alert-red" role="alert">{error}</p>}
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setError(""); }}>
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
        onClose={() => { setRestockFor(null); setError(""); }}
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
                required
                value={restockForm.unitCost}
                onChange={(e) => setRestockForm({ ...restockForm, unitCost: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Supplier">
              <input
                required
                value={restockForm.supplier}
                onChange={(e) => setRestockForm({ ...restockForm, supplier: e.target.value })}
                placeholder="Supplier name"
              />
            </Field>
            <Field label="Date">
              <input
                type="date"
                required
                max={todayISO()}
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
          {error && <p className="alert alert-red" role="alert">{error}</p>}
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => { setRestockFor(null); setError(""); }}>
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