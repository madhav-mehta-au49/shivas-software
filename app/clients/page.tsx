"use client";

import { useEffect, useMemo, useState } from "react";
import {
  clientsStore,
  treatmentsStore,
  servicesStore,
  uid,
  todayISO,
  fmtMoney,
  fmtDate,
  treatNet,
  Client,
  Treatment,
} from "@/lib/store";
import { useStore } from "@/lib/useStore";
import { Modal, EmptyState, Field } from "@/components/UI";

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
  addTreatment: false,
  serviceId: "",
  price: "",
  date: "",
  treatmentNotes: "",
};

type Form = typeof emptyForm;

export default function Clients() {
  const clients = useStore(clientsStore);
  const treatments = useStore(treatmentsStore);
  const services = useStore(servicesStore);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const [profileClient, setProfileClient] = useState<Client | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "name">("recent");

  const [today, setToday] = useState("");
  useEffect(() => setToday(todayISO()), []);

  function openAdd() {
    const first = services[0];
    setEditing(null);
    setForm({
      ...emptyForm,
      date: todayISO(),
      serviceId: first?.id ?? "",
      price: first ? String(first.price) : "",
    });
    setOpen(true);
  }

  function openEdit(c: Client) {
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
      addTreatment: false,
      serviceId: "",
      price: "",
      date: "",
      treatmentNotes: "",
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
    if (!form.name.trim()) return;

    const base = {
      name: form.name.trim(),
      phone: form.phone,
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

    if (form.addTreatment && form.serviceId) {
      const svc = services.find((s) => s.id === form.serviceId);
      if (svc) {
        const treatment: Treatment = {
          id: uid(),
          clientId: newClient.id,
          clientName: newClient.name,
          service: svc.name,
          price: parseFloat(form.price) || svc.price,
          date: form.date || todayISO(),
          notes: form.treatmentNotes.trim(),
          discount: 0,
          paymentMethod: "Cash",
          items: [],
        };
        treatmentsStore.write([...treatments, treatment]);
      }
    }

    setOpen(false);
  }

  function remove(id: string) {
    if (!confirm("Delete this customer? Their treatment history will remain.")) return;
    clientsStore.write(clients.filter((c) => c.id !== id));
  }

  function set<K extends keyof Form>(field: K, value: Form[K]) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function onServiceChange(serviceId: string) {
    const svc = services.find((s) => s.id === serviceId);
    setForm((f) => ({ ...f, serviceId, price: svc ? String(svc.price) : f.price }));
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

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    let rows = clients.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.replace(/\s/g, "").includes(q.replace(/\s/g, ""))
    );
    rows = [...rows].sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : (a.createdAt < b.createdAt ? 1 : -1)
    );
    return rows;
  }, [clients, search, sort]);

  const daysSince = (iso: string): number | null => {
    if (!iso || !today) return null;
    const a = Date.parse(iso.slice(0, 10));
    const b = Date.parse(today);
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((b - a) / 86400000);
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <div className="page-title">Customers</div>
          <div className="page-sub">{clients.length} total customers</div>
        </div>
        <div className="head-actions">
          <input
            placeholder="Search name / phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={sort} onChange={(e) => setSort(e.target.value as "recent" | "name")}>
            <option value="recent">Newest first</option>
            <option value="name">Name A–Z</option>
          </select>
          <button className="btn" onClick={openAdd}>
            + Add Customer
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <EmptyState message={clients.length === 0 ? "No customers yet. Add your first customer." : "No customers match your search."} />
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
                    <th>Phone</th>
                    <th>Visits</th>
                    <th>Total Spent</th>
                    <th>Last Visit</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((c) => {
                    const lv = lastVisit(c.id);
                    const ds = daysSince(lv);
                    return (
                      <tr key={c.id}>
                        <td>
                          <div className="cust-cell">
                            <span className="avatar">
                              {c.photo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={c.photo} alt="" />
                              ) : (
                                initials(c.name)
                              )}
                            </span>
                            <div>
                              <div style={{ fontWeight: 700 }}>{c.name}</div>
                              {c.allergies && (
                                <div className="mini-label amber-text">⚠ {c.allergies}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>{c.phone || "—"}</td>
                        <td>{clientTreatments(c.id).length}</td>
                        <td className="mono green-text">{fmtMoney(totalSpent(c.id))}</td>
                        <td className="muted">
                          {lv ? (
                            <span className="nowrap">
                              {fmtDate(lv)}
                              {ds !== null && ds >= 30 && (
                                <span className="badge badge-amber" style={{ marginLeft: 6 }}>
                                  {ds}d
                                </span>
                              )}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td>
                          <div className="row-actions">
                            <button className="icon-btn" title="Profile" onClick={() => setProfileClient(c)}>
                              👤
                            </button>
                            <button className="icon-btn" title="Edit" onClick={() => openEdit(c)}>
                              ✏️
                            </button>
                            <button className="icon-btn" title="Delete" onClick={() => remove(c.id)}>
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

      {/* Add / edit customer */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit Customer" : "Add Customer"}
        subtitle="Details, photo aur preferences"
      >
        <form onSubmit={save}>
          <div className="photo-field">
            <div className="photo-preview">
              {form.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.photo} alt="" />
              ) : (
                <span>📷</span>
              )}
            </div>
            <div className="photo-field-actions">
              <label className="btn btn-ghost btn-sm">
                Upload photo
                <input type="file" accept="image/*" onChange={onPhoto} hidden />
              </label>
              {form.photo && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => set("photo", "")}
                >
                  Remove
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

          {!editing && (
            <>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={form.addTreatment}
                  onChange={(e) => set("addTreatment", e.target.checked)}
                />
                <span className="field-label">Add a treatment on this date</span>
              </label>

              {form.addTreatment && (
                <div className="form-grid" style={{ marginTop: 12 }}>
                  <Field label="Service *">
                    <select value={form.serviceId} onChange={(e) => onServiceChange(e.target.value)}>
                      {services.length === 0 && <option value="">Add services first</option>}
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {fmtMoney(s.price)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Price (₹)">
                    <input type="number" min="0" step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="200" />
                  </Field>
                  <Field label="Date *">
                    <input type="date" value={form.date} onChange={(e) => set("date", e.target.value)} />
                  </Field>
                  <Field label="Notes">
                    <input value={form.treatmentNotes} onChange={(e) => set("treatmentNotes", e.target.value)} placeholder="Optional" />
                  </Field>
                </div>
              )}
            </>
          )}

          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn">
              {editing ? "Save Changes" : "Add Customer"}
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
                    {birthdayToday && <span className="badge badge-green">🎂 Birthday today</span>}
                  </div>
                </div>

                <div className="profile-chips">
                  {profileClient.favouriteStylist && (
                    <span className="pill">✂ {profileClient.favouriteStylist}</span>
                  )}
                  {profileClient.birthday && (
                    <span className="pill">🎂 {fmtDate(profileClient.birthday)}</span>
                  )}
                  {profileClient.allergies && (
                    <span className="badge badge-amber">⚠ {profileClient.allergies}</span>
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

                <p className="form-section-title">Treatment history</p>
                {rows.length === 0 ? (
                  <EmptyState message="No treatments yet." />
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Service</th>
                          <th>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((t) => (
                          <tr key={t.id}>
                            <td className="mono">{fmtDate(t.date)}</td>
                            <td style={{ fontWeight: 600 }}>{t.service}</td>
                            <td className="mono green-text">{fmtMoney(treatNet(t))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            );
          })()}
      </Modal>
    </div>
  );
}