"use client";

import Link from "next/link";
import { ArrowUpRight, Cake, Camera, Check, Pencil, Scissors, Trash2, TriangleAlert, UserRound, UserRoundPlus, X } from "lucide-react";
import { DeskDataTable } from "@/components/ui/datatable-1";
import { useEffect, useMemo, useState } from "react";
import {
  clientsStore,
  treatmentsStore,
  uid,
  todayISO,
  fmtMoney,
  fmtDate,
  normalizedPhone,
  treatItems,
  treatNet,
  Client,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { Modal, Field } from "@/components/UI";

function initials(name: string): string {
  const p = name.trim().split(/\s+/);
  if (p.length === 0) return "?";
  if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
}

async function fileToDataUrl(file: File, max = 240): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = dataUrl;
  });
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.82);
}

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  address: "",
  photo: "",
  custNotes: "",
  allergies: "",
  favouriteStylist: "",
  birthday: "",
};

type Form = typeof emptyForm;

export default function Clients() {
  const clients = useStore(clientsStore);
  const treatments = useStore(treatmentsStore);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [profileClient, setProfileClient] = useState<Client | null>(null);
  const [formError, setFormError] = useState("");
  const [sort, setSort] = useState<"recent" | "name">("recent");

  const [today, setToday] = useState("");
  useEffect(() => setToday(todayISO()), []);

  function openAdd() {
    setFormError("");
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(c: Client) {
    setFormError("");
    setEditing(c);
    setForm({
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      photo: c.photo || "",
      custNotes: c.notes || "",
      allergies: c.allergies || "",
      favouriteStylist: c.favouriteStylist || "",
      birthday: c.birthday || "",
    });
    setOpen(true);
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await fileToDataUrl(file);
      setForm((f) => ({ ...f, photo: url }));
    } catch {
      /* ignore */
    }
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!form.name.trim()) { setFormError("Enter a customer name."); return; }
    const phone = normalizedPhone(form.phone);
    if (form.phone.trim() && phone.length !== 10) { setFormError("Enter a 10-digit Indian mobile number."); return; }
    if (phone && clients.some((person) => person.id !== editing?.id && normalizedPhone(person.phone) === phone)) {
      setFormError("This mobile number already belongs to a customer.");
      return;
    }
    if (form.birthday && form.birthday > todayISO()) { setFormError("Birthday cannot be in the future."); return; }

    const base = {
      name: form.name.trim(),
      phone,
      email: form.email,
      address: form.address,
      photo: form.photo,
      notes: form.custNotes.trim(),
      allergies: form.allergies.trim(),
      favouriteStylist: form.favouriteStylist.trim(),
      birthday: form.birthday,
    };

    if (editing) {
      clientsStore.write(
        clients.map((c) => (c.id === editing.id ? { ...c, ...base } : c))
      );
      setOpen(false);
      return;
    }

    const newClient: Client = {
      id: uid(),
      ...base,
      createdAt: new Date().toISOString(),
    };
    clientsStore.write([...clients, newClient]);

    setOpen(false);
  }

  function remove(id: string) {
    if (!confirm("Delete this customer? Their treatment history will remain.")) return;
    clientsStore.write(clients.filter((c) => c.id !== id));
  }

  function set<K extends keyof Form>(field: K, value: Form[K]) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  // ---- derived data ----
  const clientTreatments = (id: string) =>
    treatments.filter((t) => t.clientId === id);

  const totalSpent = (id: string) =>
    clientTreatments(id).reduce((s, t) => s + treatNet(t), 0);

  const lastVisit = (id: string): string => {
    const list = clientTreatments(id);
    if (list.length === 0) return "";
    return list.reduce((max, t) => (t.date > max ? t.date : max), list[0].date);
  };

  const visible = useMemo(() => [...clients].sort((a, b) =>
    sort === "name" ? a.name.localeCompare(b.name) : b.createdAt.localeCompare(a.createdAt)), [clients, sort]);

  const daysSince = (iso: string): number | null => {
    if (!iso || !today) return null;
    const a = Date.parse(iso.slice(0, 10));
    const b = Date.parse(today);
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((b - a) / 86400000);
  };

  return (
    <div>
      <div className="desk-page-heading"><div><h1>Customers</h1><p>Profiles, visit history and receipts.</p></div></div>
      <DeskDataTable
        title="Customer directory" rows={visible} rowKey={(customer) => customer.id}
        searchPlaceholder="Search name or mobile"
        emptyMessage="No matching customers."
        matches={(customer, query) => customer.name.toLowerCase().includes(query) ||
          (normalizedPhone(query) !== "" && normalizedPhone(customer.phone).includes(normalizedPhone(query)))}
        actions={<>
          <select className="desk-table-action" aria-label="Sort customers" value={sort} onChange={(event) => setSort(event.target.value as "recent" | "name")}>
            <option value="recent">Newest first</option><option value="name">Name A–Z</option>
          </select>
          <button className="desk-primary" type="button" onClick={openAdd}><UserRoundPlus size={17} aria-hidden="true" />Add customer</button>
        </>}
        columns={[
          { key:"name", heading:"Customer", cell:(customer) => <div className="desk-customer">
            <span aria-hidden="true">{customer.photo ? <img src={customer.photo} alt="" /> : initials(customer.name)}</span>
            <div>{customer.name}{customer.email && <div className="desk-table-meta">{customer.email}</div>}</div>
          </div> },
          { key:"phone", heading:"Phone", cell:(customer) => customer.phone || "—" },
          { key:"visits", heading:"Visits", cell:(customer) => clientTreatments(customer.id).length },
          { key:"spent", heading:"Total spent", align:"right", cell:(customer) => fmtMoney(totalSpent(customer.id)) },
          { key:"last", heading:"Last visit", cell:(customer) => fmtDate(lastVisit(customer.id)) },
          { key:"actions", heading:"Actions", align:"right", cell:(customer) => <div className="desk-row-actions">
            <button type="button" className="desk-table-action" title="Profile" aria-label={`Profile for ${customer.name}`} onClick={() => setProfileClient(customer)}><UserRound size={15} aria-hidden="true" /></button>
            <button type="button" className="desk-table-action" title="Edit" aria-label={`Edit ${customer.name}`} onClick={() => openEdit(customer)}><Pencil size={15} aria-hidden="true" /></button>
            <button type="button" className="desk-table-action desk-table-danger" title="Delete" aria-label={`Delete ${customer.name}`} onClick={() => remove(customer.id)}><Trash2 size={15} aria-hidden="true" /></button>
          </div> },
        ]}
      />

      {/* Add / edit customer */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit Customer" : "Add Customer"}
        subtitle="Contact details and preferences"
      >
        <form onSubmit={save}>
          <div className="photo-field">
            <div className="photo-preview">
              {form.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.photo} alt="" />
              ) : (
                <Camera size={20} aria-hidden="true" />
              )}
            </div>
            <div className="photo-field-actions">
              <label className="btn btn-ghost btn-sm">
                <Camera size={16} aria-hidden="true" /> Upload photo
                <input type="file" accept="image/*" onChange={onPhoto} hidden />
              </label>
              {form.photo && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => set("photo", "")}
                >
                  <Trash2 size={16} aria-hidden="true" /> Remove
                </button>
              )}
            </div>
          </div>

          <p className="form-section-title">Contact</p>
          <div className="form-grid">
            <Field label="Full Name *">
              <input required value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Rahul Sharma" />
            </Field>
            <Field label="Phone">
              <input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="98765 43210" />
            </Field>
            <Field label="Email">
              <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="name@example.com" />
            </Field>
            <Field label="Address">
              <input value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="Address" />
            </Field>
          </div>

          <p className="form-section-title">Preferences & health</p>
          <div className="form-grid">
            <Field label="Favourite stylist">
              <input value={form.favouriteStylist} onChange={(e) => set("favouriteStylist", e.target.value)} placeholder="e.g. Ramesh" />
            </Field>
            <Field label="Birthday">
              <input type="date" value={form.birthday} onChange={(e) => set("birthday", e.target.value)} />
            </Field>
            <Field label="Allergies / alerts">
              <input value={form.allergies} onChange={(e) => set("allergies", e.target.value)} placeholder="e.g. amonia, strong fragrance" />
            </Field>
            <Field label="Notes">
              <input value={form.custNotes} onChange={(e) => set("custNotes", e.target.value)} placeholder="Anything to remember" />
            </Field>
          </div>

          {formError && <p role="alert">{formError}</p>}
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              <X size={16} aria-hidden="true" /> Cancel
            </button>
            <button type="submit" className="btn">
              <Check size={16} aria-hidden="true" /> {editing ? "Save changes" : "Add customer"}
            </button>
          </div>
        </form>
      </Modal>

      {/* 360° profile */}
      <Modal
        open={profileClient !== null}
        onClose={() => setProfileClient(null)}
        title="Customer Profile"
      >
        {profileClient &&
          (() => {
            const rows = clientTreatments(profileClient.id).sort((a, b) =>
              a.date < b.date ? 1 : -1
            );
            const lv = lastVisit(profileClient.id);
            const ds = daysSince(lv);
            const birthdayToday =
              profileClient.birthday &&
              today &&
              profileClient.birthday.slice(5) === today.slice(5);
            return (
              <>
                <div className="profile-head">
                  <span className="avatar avatar-lg">
                    {profileClient.photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={profileClient.photo} alt="" />
                    ) : (
                      initials(profileClient.name)
                    )}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="profile-name">{profileClient.name}</div>
                    <div className="profile-sub">
                      {profileClient.phone || "No phone"}
                      {profileClient.email ? " · " + profileClient.email : ""}
                    </div>
                    {birthdayToday && <span className="badge badge-green"><Cake size={13} aria-hidden="true" /> Birthday today</span>}
                  </div>
                </div>

                <div className="profile-chips">
                  {profileClient.favouriteStylist && (
                    <span className="pill"><Scissors size={13} aria-hidden="true" /> {profileClient.favouriteStylist}</span>
                  )}
                  {profileClient.birthday && (
                    <span className="pill"><Cake size={13} aria-hidden="true" /> {fmtDate(profileClient.birthday)}</span>
                  )}
                  {profileClient.allergies && (
                    <span className="badge badge-amber"><TriangleAlert size={13} aria-hidden="true" /> {profileClient.allergies}</span>
                  )}
                </div>

                {profileClient.notes && (
                  <p className="profile-notes">{profileClient.notes}</p>
                )}

                <div className="profile-stats">
                  <div>
                    <span className="stat-label">Total spent</span>
                    <strong>{fmtMoney(totalSpent(profileClient.id))}</strong>
                  </div>
                  <div>
                    <span className="stat-label">Visits</span>
                    <strong>{rows.length}</strong>
                  </div>
                  <div>
                    <span className="stat-label">Last visit</span>
                    <strong>{lv ? fmtDate(lv) : "—"}</strong>
                  </div>
                </div>

                {ds !== null && ds >= 30 && (
                  <div className="alert alert-red" style={{ marginTop: 14 }}>
                    <span className="badge badge-red">!</span>
                    <span>{ds} din ho gaye — return visit ke liye remind karo.</span>
                  </div>
                )}

                <DeskDataTable title="Treatment history" rows={rows} rowKey={(entry) => entry.id}
                  emptyMessage="No treatments yet."
                  columns={[
                    { key:"date", heading:"Date", cell:(entry) => fmtDate(entry.date) },
                    { key:"items", heading:"Services & products", cell:(entry) => <>{entry.service}{treatItems(entry).map((item, index) => <div key={index}>{item.name} × {item.qty}</div>)}</> },
                    { key:"method", heading:"Payment", cell:(entry) => <span className={`desk-payment-tag${entry.paymentMethod ? " desk-paid" : ""}`}>{entry.paymentMethod || "Unrecorded"}</span> },
                    { key:"amount", heading:"Amount", align:"right", cell:(entry) => fmtMoney(treatNet(entry)) },
                    { key:"receipt", heading:"Receipt", align:"right", cell:(entry) => <Link href={`/treatments/#receipt-${entry.id}`} className="desk-table-action">{entry.receipt?.number ?? "View entry"} <ArrowUpRight size={14} aria-hidden="true" /></Link> },
                  ]}
                />
              </>
            );
          })()}
      </Modal>
    </div>
  );
}