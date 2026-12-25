"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  clientsStore,
  treatmentsStore,
  servicesStore,
  stockStore,
  uid,
  todayISO,
  fmtMoney,
  fmtDate,
  treatDiscount,
  treatPayMethod,
  treatItems,
  treatItemsTotal,
  PaymentMethod,
  PurchaseItem,
  Treatment,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { Modal, EmptyState, Field } from "@/components/UI";

const PAY_METHODS: PaymentMethod[] = ["Cash", "UPI", "Card"];

interface ItemRow {
  stockId: string;
  qty: string;
  unitPrice: string;
}

const emptyForm = {
  clientId: "",
  serviceId: "",
  price: "",
  date: "",
  notes: "",
  discount: "",
  paymentMethod: "Cash" as PaymentMethod,
};

export default function Treatments() {
  const clients = useStore(clientsStore);
  const treatments = useStore(treatmentsStore);
  const services = useStore(servicesStore);
  const stock = useStore(stockStore);

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [billFor, setBillFor] = useState<Treatment | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [itemRows, setItemRows] = useState<ItemRow[]>([]);

  const filtered = useMemo(() => {
    const rows = [...treatments].sort((a, b) => (a.date < b.date ? 1 : -1));
    return rows.filter((t) => {
      const d = t.date.slice(0, 10);
      if (filter && !t.clientName.toLowerCase().includes(filter.toLowerCase()))
        return false;
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  }, [treatments, filter, fromDate, toDate]);

  const openAdd = useCallback(() => {
    const first = services[0];
    setForm({
      clientId: clients[0]?.id ?? "",
      serviceId: first?.id ?? "",
      price: first ? String(first.price) : "",
      date: todayISO(),
      notes: "",
      discount: "",
      paymentMethod: "Cash",
    });
    setItemRows([]);
    setOpen(true);
  }, [clients, services]);

  useEffect(() => {
    function openFromLink() {
      if (window.location.hash !== "#new-checkout" || !services.length) return;
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      openAdd();
    }

    openFromLink();
    window.addEventListener("hashchange", openFromLink);
    return () => window.removeEventListener("hashchange", openFromLink);
  }, [openAdd, services.length]);

  function onServiceChange(serviceId: string) {
    const svc = services.find((s) => s.id === serviceId);
    setForm((f) => ({ ...f, serviceId, price: svc ? String(svc.price) : f.price }));
  }

  function addItemRow() {
    const s = stock[0];
    setItemRows((rows) => [
      ...rows,
      { stockId: s?.id ?? "", qty: "1", unitPrice: s ? String(s.purchasePrice) : "" },
    ]);
  }

  function updateItemRow(i: number, patch: Partial<ItemRow>) {
    setItemRows((rows) =>
      rows.map((r, idx) => {
        if (idx !== i) return r;
        const next = { ...r, ...patch };
        if (patch.stockId) {
          const s = stock.find((x) => x.id === patch.stockId);
          if (s) next.unitPrice = String(s.purchasePrice);
        }
        return next;
      })
    );
  }

  function removeItemRow(i: number) {
    setItemRows((rows) => rows.filter((_, idx) => idx !== i));
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    const client = clients.find((c) => c.id === form.clientId);
    const svc = services.find((s) => s.id === form.serviceId);
    if (!client || !svc || !form.price) return;

    // Build purchased items (valid rows only)
    const items: PurchaseItem[] = itemRows
      .filter((r) => r.stockId && (parseFloat(r.qty) || 0) > 0)
      .map((r) => {
        const s = stock.find((x) => x.id === r.stockId);
        return {
          stockId: r.stockId,
          name: s?.name ?? "Item",
          qty: parseFloat(r.qty) || 0,
          unitPrice: parseFloat(r.unitPrice) || 0,
        };
      });

    treatmentsStore.write([
      ...treatments,
      {
        id: uid(),
        clientId: client.id,
        clientName: client.name,
        service: svc.name,
        price: parseFloat(form.price) || 0,
        date: form.date || todayISO(),
        notes: form.notes.trim(),
        discount: parseFloat(form.discount) || 0,
        paymentMethod: form.paymentMethod,
        items,
      },
    ]);

    // Deduct stock: linked service usage + purchased items
    const deductions: Record<string, number> = {};
    if (svc.linkedStockId && svc.deductQty > 0) {
      deductions[svc.linkedStockId] = (deductions[svc.linkedStockId] || 0) + svc.deductQty;
    }
    items.forEach((it) => {
      deductions[it.stockId] = (deductions[it.stockId] || 0) + it.qty;
    });
    if (Object.keys(deductions).length > 0) {
      const current = stockStore.read();
      stockStore.write(
        current.map((s) =>
          deductions[s.id]
            ? { ...s, quantity: Math.max(0, s.quantity - deductions[s.id]) }
            : s
        )
      );
    }

    setOpen(false);
  }

  function remove(id: string) {
    if (!confirm("Delete this treatment record?")) return;
    treatmentsStore.write(treatments.filter((t) => t.id !== id));
  }

  // ---- Bill computations (visit = same client + same date) ----
  const billTreatments = billFor
    ? treatments.filter(
        (t) =>
          t.clientId === billFor.clientId &&
          t.date.slice(0, 10) === billFor.date.slice(0, 10)
      )
    : [];
  const serviceSubtotal = billTreatments.reduce((s, t) => s + t.price, 0);
  const billItemsList = billTreatments.flatMap((t) => treatItems(t));
  const itemsSubtotal = billItemsList.reduce((s, i) => s + i.qty * i.unitPrice, 0);
  const billSubtotal = serviceSubtotal + itemsSubtotal;
  const billDiscount = billTreatments.reduce((s, t) => s + treatDiscount(t), 0);
  const billTotal = billSubtotal - billDiscount;
  const paySet = Array.from(new Set(billTreatments.map((t) => treatPayMethod(t))));
  const payLabel = paySet.length > 1 ? paySet.join(" / ") : paySet[0] || "Cash";

  function whatsappBill() {
    if (!billFor) return;
    const client = clients.find((c) => c.id === billFor.clientId);
    const lines: string[] = [];
    lines.push("*Shiva's Saloon*");
    lines.push("Bill — " + fmtDate(billFor.date));
    lines.push("Customer: " + billFor.clientName);
    lines.push("--------------------");
    billTreatments.forEach((t) => {
      lines.push(`${t.service} — ${fmtMoney(t.price)}`);
      if (treatDiscount(t) > 0) lines.push(`  Discount — ${fmtMoney(treatDiscount(t))}`);
    });
    if (billItemsList.length > 0) {
      lines.push("-- Items --");
      billItemsList.forEach((i) => {
        lines.push(`${i.name} × ${i.qty} — ${fmtMoney(i.qty * i.unitPrice)}`);
      });
    }
    lines.push("--------------------");
    lines.push(`Subtotal: ${fmtMoney(billSubtotal)}`);
    lines.push(`Discount: ${fmtMoney(billDiscount)}`);
    lines.push(`*Total: ${fmtMoney(billTotal)}*`);
    lines.push("Payment: " + payLabel);
    lines.push("Thank you! 💈");
    const text = encodeURIComponent(lines.join("\n"));
    const phone = (client?.phone || "").replace(/\D/g, "");
    const url = phone ? `https://wa.me/91${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, "_blank");
  }

  const itemsDraftTotal = itemRows.reduce(
    (s, r) => s + (parseFloat(r.qty) || 0) * (parseFloat(r.unitPrice) || 0),
    0
  );

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Checkout</h1>
          <div className="page-sub">Service + product purchase, payment & bill</div>
        </div>
        <div className="head-actions">
          <input
            placeholder="Search by customer…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            title="From date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            title="To date"
          />
          <button className="btn" onClick={openAdd}>
            + New Entry
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <EmptyState message="No treatments found. Add a new treatment." />
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-body flush">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Service</th>
                    <th>Items</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Date</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((t) => {
                    const net = t.price - treatDiscount(t) + treatItemsTotal(t);
                    const itemCount = treatItems(t).length;
                    return (
                      <tr key={t.id}>
                        <td style={{ fontWeight: 600 }}>{t.clientName}</td>
                        <td>{t.service}</td>
                        <td className="muted">
                          {itemCount > 0 ? `${itemCount} item(s)` : "—"}
                        </td>
                        <td className="mono green-text">{fmtMoney(net)}</td>
                        <td>
                          <span className="pill">{treatPayMethod(t)}</span>
                        </td>
                        <td className="muted">{fmtDate(t.date)}</td>
                        <td>
                          <div className="row-actions">
                            <button
                              className="icon-btn"
                              title="Bill / Receipt"
                              onClick={() => setBillFor(t)}
                            >
                              🧾
                            </button>
                            <button
                              className="icon-btn"
                              title="Delete"
                              onClick={() => remove(t.id)}
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* New treatment form */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New Treatment"
        subtitle="Service, products aur payment ek hi jagah"
      >
        <form onSubmit={save}>
          <p className="form-section-title">Service</p>
          <div className="form-grid">
            <Field label="Customer *">
              <select
                required
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
              >
                {clients.length === 0 && <option value="">No customers added yet</option>}
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Service *">
              <select
                required
                value={form.serviceId}
                onChange={(e) => onServiceChange(e.target.value)}
              >
                {services.length === 0 && <option value="">Add services first</option>}
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {fmtMoney(s.price)}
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
              />
            </Field>
            <Field label="Date">
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
          </div>

          <p className="form-section-title">Items purchased (optional)</p>
          {itemRows.length === 0 ? (
            <p className="mini-label" style={{ marginBottom: 10 }}>
              Customer ne koi product kharida ho toh yahan add karo — stock se auto deduct hoga.
            </p>
          ) : (
            itemRows.map((r, i) => (
              <div className="item-row" key={i}>
                <select
                  value={r.stockId}
                  onChange={(e) => updateItemRow(i, { stockId: e.target.value })}
                >
                  {stock.length === 0 && <option value="">No stock items</option>}
                  {stock.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.quantity} {s.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={r.qty}
                  onChange={(e) => updateItemRow(i, { qty: e.target.value })}
                  placeholder="Qty"
                  title="Quantity"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={r.unitPrice}
                  onChange={(e) => updateItemRow(i, { unitPrice: e.target.value })}
                  placeholder="Price"
                  title="Unit price"
                />
                <button
                  type="button"
                  className="icon-btn"
                  title="Remove"
                  onClick={() => removeItemRow(i)}
                >
                  ✕
                </button>
              </div>
            ))
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={addItemRow}>
            + Add item
          </button>

          <p className="form-section-title">Payment</p>
          <div className="form-grid">
            <Field label="Discount (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label="Payment method">
              <select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })
                }
              >
                {PAY_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Notes">
              <textarea
                className="full"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Optional notes"
              />
            </Field>
          </div>

          <div className="form-summary">
            <span>Payable now</span>
            <strong className="mono">
              {fmtMoney(
                (parseFloat(form.price) || 0) -
                  (parseFloat(form.discount) || 0) +
                  itemsDraftTotal
              )}
            </strong>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn">
              Save Treatment
            </button>
          </div>
        </form>
      </Modal>

      {/* Bill / Receipt */}
      <Modal
        open={billFor !== null}
        onClose={() => setBillFor(null)}
        title="Bill / Receipt"
        subtitle={billFor ? billFor.clientName : undefined}
      >
        {billFor && (
          <>
            <div className="receipt-print">
              <div className="receipt">
                <div className="receipt-head">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logo.webp" alt="" className="receipt-logo" />
                  <div>
                    <div className="receipt-shop">Shiva&apos;s Saloon</div>
                    <div className="receipt-meta">Invoice · {fmtDate(billFor.date)}</div>
                  </div>
                </div>
                <div className="receipt-line">
                  Customer: <strong>{billFor.clientName}</strong>
                </div>

                <table className="receipt-table">
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Price</th>
                      <th>Disc.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {billTreatments.map((t) => (
                      <tr key={t.id}>
                        <td>{t.service}</td>
                        <td className="mono">{fmtMoney(t.price)}</td>
                        <td className="mono">
                          {treatDiscount(t) > 0 ? fmtMoney(treatDiscount(t)) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {billItemsList.length > 0 && (
                  <table className="receipt-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Qty</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {billItemsList.map((i, idx) => (
                        <tr key={idx}>
                          <td>{i.name}</td>
                          <td className="mono">{i.qty}</td>
                          <td className="mono">{fmtMoney(i.qty * i.unitPrice)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                <div className="receipt-totals">
                  <div>
                    <span>Subtotal</span>
                    <span className="mono">{fmtMoney(billSubtotal)}</span>
                  </div>
                  <div>
                    <span>Discount</span>
                    <span className="mono">−{fmtMoney(billDiscount)}</span>
                  </div>
                  <div className="receipt-grand">
                    <span>Total</span>
                    <span className="mono">{fmtMoney(billTotal)}</span>
                  </div>
                  <div>
                    <span>Payment</span>
                    <span className="mono">{payLabel}</span>
                  </div>
                </div>
                <div className="receipt-foot">Thank you for visiting 💈</div>
              </div>
            </div>
            <div className="form-actions no-print">
              <button type="button" className="btn btn-ghost" onClick={() => setBillFor(null)}>
                Close
              </button>
              <button type="button" className="btn btn-ghost" onClick={whatsappBill}>
                WhatsApp
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  document.body.classList.add("printing-receipt");
                  window.print();
                  document.body.classList.remove("printing-receipt");
                }}
              >
                Print
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}