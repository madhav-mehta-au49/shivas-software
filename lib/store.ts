// ---------------------------------------------------------------------------
// Data layer for the Saloon Management app.
// All state is persisted to the browser's localStorage (UI-only, no backend).
// Each module exposes a subscriber set so React components can re-render.
// ---------------------------------------------------------------------------

export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  createdAt: string; // ISO date
  photo?: string; // data URL
  notes?: string;
  allergies?: string;
  favouriteStylist?: string;
  birthday?: string; // YYYY-MM-DD
}

export type PaymentMethod = "Cash" | "UPI" | "Card" | "";

export interface PurchaseItem {
  stockId: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface Treatment {
  id: string;
  clientId: string;
  clientName: string; // denormalized for quick reporting
  service: string;
  price: number;
  date: string; // ISO date
  notes: string;
  discount: number; // in rupees, off this line
  paymentMethod: PaymentMethod;
  items?: PurchaseItem[]; // products bought along with this visit
  receipt?: CheckoutReceipt;
}

export interface Service {
  id: string;
  name: string;
  category: string;
  price: number;
  linkedStockId: string; // optional: stock auto-deducted when done
  deductQty: number; // qty of linked stock to deduct
  createdAt: string;
}

export interface StockItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  minQuantity: number; // below this => low-stock alert
  unit: string; // e.g. "pcs", "bottle", "pack"
  purchasePrice: number;
  retailPrice?: number;
  supplier: string; // default supplier
  expiryDate: string; // ISO date, "" if none
  createdAt: string;
}

export interface Restock {
  id: string;
  stockId: string;
  itemName: string;
  supplier: string;
  quantity: number;
  unitCost: number;
  date: string; // ISO date
  note: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  category: string; // light bill, salary, rent, water bill, etc.
  amount: number;
  description: string;
  date: string; // ISO date
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Generic store
// ---------------------------------------------------------------------------

type Listener = () => void;

export const DEMO_STORAGE_KEY = "shivas_desk_demo_v1";
type Snapshot = { version: 1; collections: Record<string, unknown[]> };
const listeners = new Set<Listener>();

function readSnapshot(): Snapshot | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
  if (raw === null) return null;

  const value = JSON.parse(raw) as Partial<Snapshot> | null;
  if (
    !value || value.version !== 1 || !value.collections ||
    typeof value.collections !== "object" || Array.isArray(value.collections) ||
    !Object.values(value.collections).every(Array.isArray)
  ) {
    throw new Error("Invalid demo data");
  }
  return value as Snapshot;
}

function writeSnapshot(snapshot: Snapshot) {
  window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snapshot));
  listeners.forEach((listener) => listener());
}

function createStore<T>(key: string, seed: T[]) {
  function read(): T[] {
    return (readSnapshot()?.collections[key] as T[] | undefined) ?? [...seed];
  }

  function write(data: T[]) {
    const snapshot = readSnapshot() ?? { version: 1, collections: {} };
    writeSnapshot({
      ...snapshot,
      collections: { ...snapshot.collections, [key]: data },
    });
  }

  function subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return { read, write, subscribe, key };
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// ---------------------------------------------------------------------------
// Stores
// ---------------------------------------------------------------------------

export const clientsStore = createStore<Client>("saloon_clients", []);
export const treatmentsStore = createStore<Treatment>("saloon_treatments", []);
export const stockStore = createStore<StockItem>("saloon_stock", []);
export const expensesStore = createStore<Expense>("saloon_expenses", []);
export const servicesStore = createStore<Service>("saloon_services", []);
export const restocksStore = createStore<Restock>("saloon_restocks", []);

// ---------------------------------------------------------------------------
// Selectors / helpers
// ---------------------------------------------------------------------------

const businessDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
});

export function todayISO(now = new Date()): string {
  const parts = businessDateFormatter.formatToParts(now);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}

export function businessDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : todayISO(date);
}

export function fmtMoney(n: number): string {
  return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export function fmtDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso.length <= 10 ? iso + "T00:00:00" : iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function treatDiscount(t: Treatment): number {
  return typeof t.discount === "number" ? t.discount : 0;
}

export function treatPayMethod(t: Treatment): PaymentMethod {
  return t.paymentMethod || "Cash";
}

export function treatItems(t: Treatment): PurchaseItem[] {
  return Array.isArray(t.items) ? t.items : [];
}

export function treatItemsTotal(t: Treatment): number {
  return treatItems(t).reduce((s, i) => s + i.qty * i.unitPrice, 0);
}

// Net money collected for a treatment line: service (minus discount) + items
export function treatNet(t: Treatment): number {
  return t.receipt ? t.receipt.totalPaise / 100 : t.price - treatDiscount(t) + treatItemsTotal(t);
}

// Days until expiry (negative = already expired). null if no expiry.
export function daysToExpiry(expiryDate: string): number | null {
  if (!expiryDate) return null;
  const exp = new Date(expiryDate.length <= 10 ? expiryDate + "T00:00:00" : expiryDate);
  if (isNaN(exp.getTime())) return null;
  const now = new Date();
  const ms = exp.getTime() - new Date(now.toISOString().slice(0, 10) + "T00:00:00").getTime();
  return Math.round(ms / 86400000);
}

// ---------------------------------------------------------------------------
// Seed demo data (so the app is not empty on first run)
// ---------------------------------------------------------------------------

const DEFAULT_SERVICES: Omit<Service, "createdAt">[] = [
  { id: "sv1", name: "Haircut", category: "Hair", price: 200, linkedStockId: "", deductQty: 0 },
  { id: "sv2", name: "Hair Color", category: "Hair", price: 800, linkedStockId: "s3", deductQty: 1 },
  { id: "sv3", name: "Beard Trim", category: "Grooming", price: 100, linkedStockId: "", deductQty: 0 },
  { id: "sv4", name: "Shave", category: "Grooming", price: 80, linkedStockId: "", deductQty: 0 },
  { id: "sv5", name: "Facial", category: "Skin", price: 500, linkedStockId: "", deductQty: 0 },
  { id: "sv6", name: "Hair Spa", category: "Hair", price: 700, linkedStockId: "s1", deductQty: 1 },
  { id: "sv7", name: "Head Massage", category: "Wellness", price: 250, linkedStockId: "s1", deductQty: 1 },
];

export function seedDataIfEmpty() {
  if (readSnapshot() !== null) return;

  const now = new Date();
  const base = now.toISOString();
  const d = (daysAgo: number) => todayISO(new Date(now.getTime() - daysAgo * 86400000));
  const inDays = (days: number) => d(-days);

  const clients: Client[] = [
    { id: "c1", name: "Rahul (Demo)", phone: "", email: "rahul@example.com", address: "MG Road", createdAt: d(60) },
    { id: "c2", name: "Amit (Demo)", phone: "", email: "amit@example.com", address: "Station Road", createdAt: d(40) },
    { id: "c3", name: "Priya (Demo)", phone: "", email: "priya@example.com", address: "Civil Lines", createdAt: d(20) },
  ];

  const treatments: Treatment[] = [
    { id: "t1", clientId: "c1", clientName: "Rahul (Demo)", service: "Haircut", price: 200, date: d(2), notes: "", discount: 0, paymentMethod: "Cash" },
    { id: "t2", clientId: "c2", clientName: "Amit (Demo)", service: "Hair Color", price: 800, date: d(1), notes: "", discount: 50, paymentMethod: "UPI" },
    { id: "t3", clientId: "c3", clientName: "Priya (Demo)", service: "Facial", price: 500, date: d(0), notes: "with cleanser", discount: 0, paymentMethod: "Card" },
    { id: "t4", clientId: "c1", clientName: "Rahul (Demo)", service: "Beard Trim", price: 100, date: d(0), notes: "", discount: 0, paymentMethod: "Cash" },
  ];

  const stock: StockItem[] = [
    { id: "s1", name: "Hair Oil", retailPrice: 240, category: "Oil", quantity: 12, minQuantity: 5, unit: "bottle", purchasePrice: 150, supplier: "Beauty Mart", expiryDate: inDays(300), createdAt: base },
    { id: "s2", name: "Shampoo", retailPrice: 350, category: "Bath", quantity: 3, minQuantity: 8, unit: "bottle", purchasePrice: 220, supplier: "Beauty Mart", expiryDate: inDays(200), createdAt: base },
    { id: "s3", name: "Hair Color (Black)", category: "Color", quantity: 10, minQuantity: 4, unit: "pack", purchasePrice: 180, supplier: "ColorHub", expiryDate: inDays(25), createdAt: base },
    { id: "s4", name: "Razor Blades", category: "Tools", quantity: 40, minQuantity: 20, unit: "pcs", purchasePrice: 10, supplier: "SharpCo", expiryDate: "", createdAt: base },
    { id: "s5", name: "Body Lotion", retailPrice: 420, category: "Lotion", quantity: 2, minQuantity: 6, unit: "bottle", purchasePrice: 260, supplier: "GlowCare", expiryDate: inDays(120), createdAt: base },
  ];

  const expenses: Expense[] = [
    { id: "e1", category: "Light Bill", amount: 1200, description: "Electricity", date: d(6), createdAt: base },
    { id: "e2", category: "Salary", amount: 8000, description: "Staff salary", date: d(1), createdAt: base },
    { id: "e3", category: "Rent", amount: 5000, description: "Shop rent", date: d(0), createdAt: base },
  ];

  const restocks: Restock[] = [
    { id: "r1", stockId: "s1", itemName: "Hair Oil", supplier: "Beauty Mart", quantity: 10, unitCost: 140, date: d(5).slice(0, 10), note: "Monthly purchase", createdAt: base },
    { id: "r2", stockId: "s2", itemName: "Shampoo", supplier: "Beauty Mart", quantity: 6, unitCost: 210, date: d(3).slice(0, 10), note: "", createdAt: base },
  ];

  writeSnapshot({
    version: 1,
    collections: {
      [clientsStore.key]: clients,
      [treatmentsStore.key]: treatments,
      [stockStore.key]: stock,
      [expensesStore.key]: expenses,
      [servicesStore.key]: DEFAULT_SERVICES.map((service) => ({ ...service, createdAt: base })),
      [restocksStore.key]: restocks,
    },
  });
}

export type CheckoutLineRequest = { kind: "service" | "product"; id: string; quantity: number };
export type CheckoutRequest = {
  requestId: string;
  customer: { id: string } | { name: string; phone: string; birthday: string };
  lines: CheckoutLineRequest[];
  discountPaise: number;
  paymentMethod: Exclude<PaymentMethod, "">;
  reference?: string;
};

export type CheckoutLine = CheckoutLineRequest & { name: string; unitPaise: number; unitCostPaise?: number };
export type CheckoutReceipt = {
  number: string;
  sequence: number;
  requestId: string;
  createdAt: string;
  lines: CheckoutLine[];
  subtotalPaise: number;
  discountPaise: number;
  totalPaise: number;
  reference: string;
  stockDeductions: { productId: string; quantity: number }[];
};

export function normalizedPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
}

const demoRetailPrices: Record<string, number> = { s1: 240, s2: 350, s5: 420 };

export function retailPrice(product: StockItem): number | undefined {
  // Samples saved in Phase 1 did not yet include a separate retail price.
  return product.retailPrice ?? demoRetailPrices[product.id];
}

function toPaise(price: number) {
  const rounded = Math.round(price * 100);
  if (!Number.isSafeInteger(rounded) || rounded < 0) throw new Error("A catalog price is invalid.");
  return rounded;
}

export function saveCheckout(request: CheckoutRequest): Treatment {
  const snapshot = readSnapshot();
  if (!snapshot) throw new Error("Demo storage is unavailable.");
  const collections = snapshot.collections;
  const treatments = (collections[treatmentsStore.key] ?? []) as Treatment[];
  const existing = treatments.find((entry) => entry.receipt?.requestId === request.requestId);
  if (existing) return existing;
  if (!request.requestId || !request.lines.length) throw new Error("Add at least one service or product.");
  if (!["Cash", "UPI", "Card"].includes(request.paymentMethod)) throw new Error("Choose a payment method.");

  const customers = (collections[clientsStore.key] ?? []) as Client[];
  const services = (collections[servicesStore.key] ?? []) as Service[];
  const products = (collections[stockStore.key] ?? []) as StockItem[];
  const now = new Date();
  let customer: Client;
  let nextCustomers = customers;
  if ("id" in request.customer) {
    const customerId = request.customer.id;
    const found = customers.find(({ id }) => id === customerId);
    if (!found) throw new Error("Choose an existing customer or add a new one.");
    customer = found;
  } else {
    const name = request.customer.name.trim();
    const phone = normalizedPhone(request.customer.phone);
    const birthday = request.customer.birthday;
    if (!name) throw new Error("Enter the customer's name.");
    if (request.customer.phone.trim() && phone.length !== 10) throw new Error("Enter a 10-digit Indian mobile number.");
    if (phone && customers.some((person) => normalizedPhone(person.phone) === phone)) {
      throw new Error("This mobile number belongs to an existing customer. Search and select their profile.");
    }
    if (birthday) {
      const date = new Date(`${birthday}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || Number.isNaN(date.getTime()) ||
          date.toISOString().slice(0, 10) !== birthday || birthday > todayISO(now)) {
        throw new Error("Enter a valid birthday on or before today.");
      }
    }
    customer = { id: uid(), name, phone, birthday, email: "", address: "", createdAt: now.toISOString() };
    nextCustomers = [...customers, customer];
  }

  const deductions = new Map<string, number>();
  const deduct = (id: string, quantity: number) => deductions.set(id, (deductions.get(id) ?? 0) + quantity);
  const lines: CheckoutLine[] = request.lines.map((line) => {
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) throw new Error("Enter a valid item quantity.");
    if (line.kind === "service") {
      const service = services.find(({id}) => id === line.id);
      if (!service) throw new Error("A selected service is no longer available.");
      if (service.linkedStockId && service.deductQty > 0) deduct(service.linkedStockId, service.deductQty * line.quantity);
      return { ...line, name: service.name, unitPaise: toPaise(service.price) };
    }
    const product = products.find(({id}) => id === line.id);
    const price = product && retailPrice(product);
    if (!product || price === undefined) throw new Error("A selected product is missing a selling price.");
    deduct(product.id, line.quantity);
    return { ...line, name: product.name, unitPaise: toPaise(price), unitCostPaise: toPaise(product.purchasePrice) };
  });

  for (const [id, quantity] of deductions) {
    const product = products.find((item) => item.id === id);
    if (!product || !Number.isFinite(product.quantity) || product.quantity < quantity) {
      throw new Error(`Not enough stock for ${product?.name ?? "a service supply"}. Reduce the quantity or choose another item.`);
    }
  }

  const subtotalPaise = lines.reduce((sum, line) => sum + line.unitPaise * line.quantity, 0);
  if (!Number.isSafeInteger(subtotalPaise) || !Number.isSafeInteger(request.discountPaise) ||
      request.discountPaise < 0 || request.discountPaise > subtotalPaise) throw new Error("Discount must be between zero and the subtotal.");
  const sequence = 1 + treatments.reduce((max, entry) => Math.max(max, entry.receipt?.sequence ?? 0), 0);
  const serviceLines = lines.filter((line) => line.kind === "service");
  const entry: Treatment = {
    id: uid(),
    clientId: customer.id,
    clientName: customer.name,
    service: serviceLines.map((line) => line.quantity > 1 ? `${line.name} × ${line.quantity}` : line.name).join(", ") || "Retail sale",
    price: serviceLines.reduce((sum, line) => sum + line.unitPaise * line.quantity, 0) / 100,
    date: todayISO(now),
    notes: "",
    discount: request.discountPaise / 100,
    paymentMethod: request.paymentMethod,
    items: lines.filter((line) => line.kind === "product").map((line) => ({
      stockId: line.id, name: line.name, qty: line.quantity, unitPrice: line.unitPaise / 100,
    })),
    receipt: {
      number: `SS-${String(sequence).padStart(5, "0")}`, sequence,
      requestId: request.requestId, createdAt: now.toISOString(), lines, subtotalPaise,
      discountPaise: request.discountPaise, totalPaise: subtotalPaise - request.discountPaise,
      reference: request.reference?.trim() ?? "",
      stockDeductions: [...deductions].map(([productId, quantity]) => ({ productId, quantity })),
    },
  };

  writeSnapshot({
    ...snapshot,
    collections: {
      ...collections,
      [clientsStore.key]: nextCustomers,
      [treatmentsStore.key]: [...treatments, entry],
      [stockStore.key]: products.map((product) => {
        const deduction = deductions.get(product.id);
        return deduction === undefined ? product : { ...product, quantity: product.quantity - deduction };
      }),
    },
  });
  return entry;
}
