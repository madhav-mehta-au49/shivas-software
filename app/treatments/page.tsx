"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, CheckCircle2, CreditCard, FileDown, Minus, Package, Plus, Printer, ReceiptText, Scissors, Search, Smartphone, Trash2, UserRound, UserRoundPlus, Wallet } from "lucide-react";
import {
  businessDate, clientsStore, fmtDate, fmtMoney, normalizedPhone, retailPrice,
  saveCheckout, servicesStore, stockStore, todayISO, treatItems, treatNet,
  treatmentsStore, uid, voidCheckout, type CheckoutLineRequest, type PaymentMethod, type Treatment,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { DeskDataTable } from "@/components/ui/datatable-1";
import { Field, Modal } from "@/components/UI";
import { downloadReceipt } from "@/lib/report-export";
import "./checkout.css";

const METHODS = [
  { name: "Cash", icon: Wallet }, { name: "UPI", icon: Smartphone }, { name: "Card", icon: CreditCard },
] as const;
const EMPTY_CUSTOMER = { name: "", phone: "", birthday: "" };

export default function Checkout() {
  const customers = useStore(clientsStore);
  const services = useStore(servicesStore);
  const products = useStore(stockStore);
  const entries = useStore(treatmentsStore);
  const [customerId, setCustomerId] = useState("");
  const [newCustomer, setNewCustomer] = useState(false);
  const [details, setDetails] = useState(EMPTY_CUSTOMER);
  const [customerSearch, setCustomerSearch] = useState("");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [kind, setKind] = useState<CheckoutLineRequest["kind"]>("service");
  const [lines, setLines] = useState<CheckoutLineRequest[]>([]);
  const [discount, setDiscount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  const [receiptId, setReceiptId] = useState("");
  const [voidDraft, setVoidDraft] = useState<{ id: string; reason: string; error: string } | null>(null);
  const [pdfStatus, setPdfStatus] = useState("");
  const [downloading, setDownloading] = useState(false);
  const requestId = useRef("");
  const submitted = useRef(false);
  const customerInput = useRef<HTMLInputElement>(null);
  const receiptHeading = useRef<HTMLHeadingElement>(null);

  const customer = customers.find(({ id }) => id === customerId);
  const receipt = entries.find(({ id }) => id === receiptId);
  const customerTerm = customerSearch.trim().toLowerCase();
  const phoneTerm = normalizedPhone(customerSearch);
  const customerMatches = customerTerm ? customers.filter((person) =>
    person.name.toLowerCase().includes(customerTerm) ||
    (phoneTerm && normalizedPhone(person.phone).includes(phoneTerm))) : customers;
  const catalog = kind === "service"
    ? services.map((service) => ({ ...service, unitPrice: service.price }))
    : products.map((product) => ({ ...product, unitPrice: retailPrice(product) }));
  const shown = catalog.filter((item) => item.name.toLowerCase().includes(catalogSearch.trim().toLowerCase()));
  const cart = lines.map((line) => {
    const service = line.kind === "service" ? services.find((item) => item.id === line.id) : undefined;
    const product = line.kind === "product" ? products.find((item) => item.id === line.id) : undefined;
    const price = service?.price ?? (product && retailPrice(product));
    return { ...line, name: service?.name ?? product?.name ?? "Unavailable item", price };
  });
  const subtotalPaise = cart.reduce((sum, item) => sum + Math.round((item.price ?? 0) * 100) * item.quantity, 0);
  const discountPaise = /^\d+(\.\d{1,2})?$/.test(discount) ? Math.round(Number(discount) * 100) : 0;
  const total = Math.max(0, subtotalPaise - discountPaise) / 100;
  const recent = [...entries].reverse().sort((a, b) =>
    (b.receipt?.createdAt ?? b.date).localeCompare(a.receipt?.createdAt ?? a.date));

  const clearDraft = useCallback(() => {
    setCustomerId("");
    setNewCustomer(false);
    setDetails(EMPTY_CUSTOMER);
    setCustomerSearch("");
    setCatalogSearch("");
    setKind("service");
    setLines([]);
    setDiscount("");
    setMethod("");
    setReference("");
    setError("");
    requestId.current = "";
  }, []);

  useEffect(() => {
    function onHash() {
      const hash = window.location.hash;
      if (hash === "#new-checkout") {
        submitted.current = false;
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
        setReceiptId("");
        window.requestAnimationFrame(() => customerInput.current?.focus());
      } else {
        if (!hash.startsWith("#receipt-")) submitted.current = false;
        setReceiptId(hash.startsWith("#receipt-") ? hash.slice(9) : "");
      }
    }
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (receiptId) receiptHeading.current?.focus();
  }, [receiptId, receipt]);

  function changeQuantity(lineKind: CheckoutLineRequest["kind"], id: string, change: number) {
    setError("");
    setLines((previous) => {
      const line = previous.find((item) => item.kind === lineKind && item.id === id);
      if (!line) return change > 0 ? [...previous, { kind: lineKind, id, quantity: change }] : previous;
      const quantity = line.quantity + change;
      return quantity > 0
        ? previous.map((item) => item === line ? { ...item, quantity } : item)
        : previous.filter((item) => item !== line);
    });
  }

  function browseReceipt(id: string) {
    window.location.hash = `receipt-${id}`;
    setReceiptId(id);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current) return;
    setError("");
    if (discount && !/^\d+(\.\d{1,2})?$/.test(discount)) {
      setError("Enter a discount with up to two decimal places.");
      return;
    }
    if (!method) { setError("Choose Cash, UPI or Card."); return; }
    submitted.current = true;
    requestId.current ||= uid();
    try {
      const entry = saveCheckout({
        requestId: requestId.current,
        customer: newCustomer ? details : { id: customerId },
        lines, discountPaise, paymentMethod: method, reference,
      });
      clearDraft();
      browseReceipt(entry.id);
    } catch (problem) {
      submitted.current = false;
      setError(problem instanceof Error ? problem.message : "Could not save checkout.");
    }
  }

  function returnToCheckout() {
    submitted.current = false;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setReceiptId("");
    window.requestAnimationFrame(() => customerInput.current?.focus());
  }

  if (receipt) {
    return (
      <section className="checkout-receipt-view">
        <div className="checkout-receipt-actions">
          <button className="checkout-secondary" onClick={returnToCheckout}><ArrowLeft size={16} aria-hidden="true" />Back to checkout</button>
          {receipt.receipt && !receipt.voided && <button className="checkout-secondary"
            onClick={() => setVoidDraft({ id: receipt.id, reason: "", error: "" })}>Void receipt</button>}
          <button className="desk-primary" onClick={() => {
            document.body.classList.add("printing-receipt");
            try { window.print(); } finally { document.body.classList.remove("printing-receipt"); }
          }}><Printer size={17} aria-hidden="true" />Print</button>
          <button className="checkout-secondary" disabled={downloading} onClick={async () => {
            setDownloading(true);
            setPdfStatus("");
            try {
              await downloadReceipt(receipt);
            } catch {
              setPdfStatus("The download failed. Try again or use Print.");
            } finally {
              setDownloading(false);
            }
          }}><FileDown size={17} aria-hidden="true" />Download PDF</button>
        </div>
        <Modal open={voidDraft?.id === receipt.id && !receipt.voided} onClose={() => setVoidDraft(null)} title="Void receipt">
          <form onSubmit={(event) => {
            event.preventDefault();
            if (!voidDraft) return;
            try {
              voidCheckout(receipt.id, voidDraft.reason);
              setVoidDraft(null);
            } catch (cause) {
              setVoidDraft({ ...voidDraft, error: cause instanceof Error ? cause.message : "Unable to void this receipt." });
            }
          }}>
            <p>This records a reversal today and restores the stock used by the receipt. Handle any customer refund separately.</p>
            <Field label="Reason">
              <input required value={voidDraft?.reason ?? ""} onChange={(event) => {
                if (voidDraft) setVoidDraft({ ...voidDraft, reason: event.target.value, error: "" });
              }} />
            </Field>
            {voidDraft?.error && <p className="checkout-error" role="alert">{voidDraft.error}</p>}
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setVoidDraft(null)}>Cancel</button>
              <button type="submit" className="btn">Confirm void</button>
            </div>
          </form>
        </Modal>
        {pdfStatus && <p role="status" className="checkout-muted checkout-receipt-actions">{pdfStatus}</p>}
        <article className="checkout-receipt receipt-print">
          <header className="receipt-brand-header">
            <div className="receipt-brand-identity"><img src="/logo.webp" alt="" /><div><strong>Shiva’s Salon</strong><span>Bhavnagar, Gujarat</span></div></div>
            <span className="receipt-payment-badge">{receipt.voided ? "Voided" : receipt.paymentMethod ? <><CheckCircle2 size={15} aria-hidden="true" /> Paid</> : "Payment unrecorded"}</span>
          </header>
          <div className="receipt-main">
            <h1 tabIndex={-1} ref={receiptHeading}>{receipt.receipt ? `Receipt ${receipt.receipt.number}` : "Recorded visit"}</h1>
            <p className="receipt-date">{fmtDate(businessDate(receipt.date))}</p>
            {receipt.voided && <p className="checkout-error">
              Voided on {fmtDate(businessDate(receipt.voided.at))} · {receipt.voided.reason}
            </p>}
            <dl className="receipt-meta">
              <div><dt>Customer</dt><dd>{receipt.clientName}</dd></div>
              <div><dt>Payment method</dt><dd>{receipt.paymentMethod || "Unrecorded"}</dd></div>
              {receipt.receipt?.reference && <div><dt>Payment reference</dt><dd>{receipt.receipt.reference}</dd></div>}
            </dl>
            <table className="receipt-lines" aria-label="Receipt items">
              <thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Rate</th><th scope="col">Amount</th></tr></thead>
              <tbody>
                {receipt.receipt ? receipt.receipt.lines.map((line) => (
                  <tr key={`${line.kind}-${line.id}`}>
                    <td><strong>{line.name}</strong><small>{line.kind === "service" ? "Service" : "Product"}</small></td>
                    <td>{line.quantity}</td><td>{fmtMoney(line.unitPaise / 100)}</td><td>{fmtMoney(line.unitPaise * line.quantity / 100)}</td>
                  </tr>
                )) : <>
                  <tr><td>{receipt.service}</td><td>1</td><td>{fmtMoney(receipt.price)}</td><td>{fmtMoney(receipt.price)}</td></tr>
                  {treatItems(receipt).map((item, index) => <tr key={`${item.stockId}-${index}`}><td>{item.name}</td><td>{item.qty}</td><td>{fmtMoney(item.unitPrice)}</td><td>{fmtMoney(item.unitPrice * item.qty)}</td></tr>)}
                </>}
              </tbody>
            </table>
            <dl className="receipt-totals">
              <div><dt>Subtotal</dt><dd>{fmtMoney(receipt.receipt ? receipt.receipt.subtotalPaise / 100 : treatNet(receipt) + receipt.discount)}</dd></div>
              {receipt.discount > 0 && <div><dt>Discount</dt><dd>−{fmtMoney(receipt.discount)}</dd></div>}
              <div className="checkout-receipt-total"><dt>{receipt.voided ? "Original total" : receipt.paymentMethod ? "Total paid" : "Total"}</dt><dd>{fmtMoney(treatNet(receipt))}</dd></div>
            </dl>
            <footer className="receipt-thanks">Thank you for visiting Shiva’s Salon.</footer>
          </div>
        </article>
      </section>
    );
  }

  return (
    <div className="checkout-page">
      <div className="desk-page-heading"><div><h1>Checkout</h1><p>Record a salon visit or product sale.</p></div></div>
      {receiptId && <p className="checkout-error" role="status">That receipt could not be found in this browser.</p>}
      <form className="checkout-grid" onSubmit={submit}>
        <div className="checkout-work">
          <section className="desk-panel checkout-section" aria-label="Customer">
            <div className="checkout-section-head">
              <h2><UserRound size={19} aria-hidden="true" />Customer</h2>
              <button type="button" className="checkout-secondary" onClick={() => { setNewCustomer(!newCustomer); setCustomerId(""); setError(""); }}>
                {newCustomer ? <><Search size={15} aria-hidden="true" />Find existing customer</> : <><UserRoundPlus size={15} aria-hidden="true" />Add customer</>}
              </button>
            </div>
            {newCustomer ? <div className="checkout-customer-fields">
              <label>Name<input required value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} /></label>
              <label>Mobile <small>Optional</small><input type="tel" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} /></label>
              <label>Birthday <small>Optional</small><input type="date" max={todayISO()} value={details.birthday} onChange={(e) => setDetails({ ...details, birthday: e.target.value })} /></label>
            </div> : <div className="checkout-customer-fields">
              <label className="checkout-search"><Search size={16} aria-hidden="true" /><input ref={customerInput} aria-label="Find customer" placeholder="Search name or mobile" value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} /></label>
              <label className="checkout-customer-select">Select customer<select value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
                <option value="">Choose a customer</option>
                {customer && !customerMatches.some(({ id }) => id === customer.id) && <option value={customer.id}>{customer.name}</option>}
                {customerMatches.map(({ id, name, phone }) => <option key={id} value={id}>{name}{phone ? ` · ${phone}` : ""}</option>)}
              </select></label>
              {!customerMatches.length && <p className="checkout-muted">No matches. Use Add customer to create a profile.</p>}
            </div>}
          </section>

          <section className="desk-panel checkout-section" aria-label="Services and products">
            <div className="checkout-section-head"><h2><Scissors size={19} aria-hidden="true" />Services & products</h2></div>
            <div className="checkout-catalog-controls">
              <div className="desk-range" role="group" aria-label="Catalog type">
                <button type="button" aria-pressed={kind === "service"} onClick={() => { setKind("service"); setCatalogSearch(""); }}>Services</button>
                <button type="button" aria-pressed={kind === "product"} onClick={() => { setKind("product"); setCatalogSearch(""); }}>Products</button>
              </div>
              <label className="checkout-search"><Search size={16} aria-hidden="true" /><input type="search" aria-label="Search catalog" placeholder={kind === "service" ? "Search services" : "Search products"} value={catalogSearch} onChange={(e) => setCatalogSearch(e.target.value)} /></label>
            </div>
            <div className="checkout-catalog">
              {shown.map((item) => {
                const quantityInStock = "quantity" in item ? item.quantity : undefined;
                const inCart = lines.find((line) => line.kind === kind && line.id === item.id)?.quantity ?? 0;
                const canAdd = item.unitPrice !== undefined && (quantityInStock === undefined || quantityInStock > inCart);
                return (
                  <button className="checkout-item" type="button" key={item.id} disabled={!canAdd}
                    aria-label={`Add ${item.name}`} onClick={() => changeQuantity(kind, item.id, 1)}>
                    <span className="checkout-item-icon">{kind === "service" ? <Scissors size={18} /> : <Package size={18} />}</span>
                    <span><strong>{item.name}</strong><small>{item.unitPrice === undefined ? "Selling price unavailable" : fmtMoney(item.unitPrice)}{quantityInStock !== undefined ? ` · ${quantityInStock} in stock` : ""}</small></span>
                    <Plus size={16} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
            {!shown.length && <p className="checkout-muted">No matching items.</p>}
          </section>
        </div>

        <aside className="desk-panel checkout-summary" aria-label="Bill summary">
          <h2><ReceiptText size={19} aria-hidden="true" />Bill summary</h2>
          {!cart.length && <p className="checkout-muted checkout-cart-empty">Add a service or product to the bill.</p>}
          <ul className="checkout-cart">
            {cart.map((item) => (
              <li key={`${item.kind}-${item.id}`}>
                <div><strong>{item.name}</strong><small>{item.price === undefined ? "Unavailable" : fmtMoney(item.price)} each</small></div>
                <div className="checkout-quantity">
                  <button type="button" aria-label={`Reduce ${item.name} quantity`} onClick={() => changeQuantity(item.kind, item.id, -1)}>{item.quantity === 1 ? <Trash2 size={14} /> : <Minus size={14} />}</button>
                  <span>{item.quantity}</span>
                  <button type="button" aria-label={`Increase ${item.name} quantity`} onClick={() => changeQuantity(item.kind, item.id, 1)}><Plus size={14} /></button>
                </div>
              </li>
            ))}
          </ul>
          <label>Discount (₹)<input inputMode="decimal" placeholder="0.00" value={discount} onChange={(e) => setDiscount(e.target.value)} /></label>
          <div className="checkout-subtotal"><span>Subtotal</span><strong>{fmtMoney(subtotalPaise / 100)}</strong></div>
          <div className="checkout-total"><span>Total due</span><strong data-testid="checkout-total">{fmtMoney(total)}</strong></div>
          <fieldset className="checkout-method">
            <legend>Payment method</legend>
            {METHODS.map(({ name, icon: Icon }) => (
              <button type="button" key={name} aria-pressed={method === name} onClick={() => setMethod(name)}><Icon size={17} aria-hidden="true" />{name}</button>
            ))}
          </fieldset>
          <label>Payment reference <small>Optional</small><input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Last 4 digits or reference" /></label>
          {error && <p className="checkout-error" role="alert">{error}</p>}
          <button className="desk-primary checkout-save" type="submit" disabled={!cart.length}><CheckCircle2 size={17} aria-hidden="true" />Save checkout</button>
        </aside>
      </form>

      <div className="checkout-recent">
        <DeskDataTable
          title="Recent receipts" rows={recent} rowKey={(entry) => entry.id}
          searchPlaceholder="Search receipts"
          matches={(entry, query) => `${entry.receipt?.number ?? ""} ${entry.clientName} ${entry.paymentMethod}`.toLowerCase().includes(query)}
          columns={[
            { key:"number", heading:"Receipt", cell:(entry) => <>{entry.receipt?.number ?? "Earlier entry"} {entry.voided && <span className="desk-payment-tag">Voided</span>}</> },
            { key:"customer", heading:"Customer", cell:(entry) => <span className="desk-customer"><span aria-hidden="true">{entry.clientName.slice(0, 1)}</span>{entry.clientName}</span> },
            { key:"date", heading:"Date", cell:(entry) => fmtDate(businessDate(entry.date)) },
            { key:"payment", heading:"Payment", cell:(entry) => <span className={`desk-payment-tag${entry.paymentMethod ? " desk-paid" : ""}`}>{entry.paymentMethod || "Unrecorded"}</span> },
            { key:"total", heading:"Total", align:"right", cell:(entry) => fmtMoney(treatNet(entry)) },
            { key:"action", heading:"Actions", align:"right", cell:(entry) => <button className="desk-table-action" type="button" onClick={() => browseReceipt(entry.id)}>View <ArrowUpRight size={14} aria-hidden="true" /></button> },
          ]}
        />
      </div>
    </div>
  );
}
