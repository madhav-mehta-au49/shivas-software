import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  DEMO_STORAGE_KEY, clientsStore, saveCheckout, seedDataIfEmpty,
  servicesStore, stockStore, treatmentsStore, treatNet,
  adjustmentsStore, adjustStock, expensesStore, paymentEvents, receiveStock,
  removeUnusedStock, restocksStore, saveExpense, saveStockItem, todayISO, voidCheckout,
} from "../lib/store.ts";

let data;
let failWrite;
beforeEach(() => {
  data = new Map([["saloon_clients", "older-browser-data"]]);
  failWrite = false;
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem(key, value) {
        if (failWrite) throw new Error("Storage full");
        data.set(key, value);
      },
    },
  };
  seedDataIfEmpty();
});

function request(overrides = {}) {
  return {
    requestId: "checkout1", customer: { id: "c1" },
    lines: [{ kind: "service", id: "sv1", quantity: 1 }, { kind: "service", id: "sv3", quantity: 1 }, { kind: "product", id: "s2", quantity: 1 }],
    discountPaise: 5000, paymentMethod: "UPI", ...overrides,
  };
}

test("saves one receipt, sales snapshot, payment and stock deduction", () => {
  const entry = saveCheckout(request());
  assert.equal(entry.receipt.number, "SS-00001");
  assert.equal(entry.receipt.lines.length, 3);
  assert.equal(entry.receipt.subtotalPaise, 65000);
  assert.equal(entry.paymentMethod, "UPI");
  assert.equal(treatNet(entry), 600);
  assert.equal(stockStore.read().find(({ id }) => id === "s2").quantity, 2);
  assert.equal(treatmentsStore.read().length, 5);
  assert.equal(data.get("saloon_clients"), "older-browser-data");
  assert.equal(saveCheckout(request()).id, entry.id);
  assert.equal(stockStore.read().find(({ id }) => id === "s2").quantity, 2);
});

test("same-day receipts are separate and survive catalog edits", () => {
  const first = saveCheckout(request());
  servicesStore.write(servicesStore.read().map((line) => line.id === "sv1" ? { ...line, price: 500 } : line));
  const second = saveCheckout(request({ requestId: "checkout2" }));
  assert.equal(first.date, second.date);
  assert.notEqual(first.id, second.id);
  assert.equal(second.receipt.number, "SS-00002");
  assert.equal(treatNet(second), 900);
  assert.equal(treatNet(treatmentsStore.read().find(({ id }) => id === first.id)), 600);
});

test("invalid carts, discounts and stock do not change saved state", () => {
  const initial = data.get(DEMO_STORAGE_KEY);
  assert.throws(() => saveCheckout(request({ lines: [] })), /at least one/);
  assert.throws(() => saveCheckout(request({ discountPaise: 65001 })), /Discount/);
  assert.throws(() => saveCheckout(request({
    lines: [{ kind: "product", id: "s2", quantity: 2 }, { kind: "product", id: "s2", quantity: 2 }],
  })), /Not enough stock/);
  assert.equal(data.get(DEMO_STORAGE_KEY), initial);
});

test("new customer and receipt commit together, and storage failure is retryable", () => {
  const initial = data.get(DEMO_STORAGE_KEY);
  const sale = request({ customer: { name: "Test Customer", phone: "+91 00000 00001", birthday: "2000-01-01" } });
  failWrite = true;
  assert.throws(() => saveCheckout(sale), /Storage full/);
  assert.equal(data.get(DEMO_STORAGE_KEY), initial);
  failWrite = false;
  const entry = saveCheckout(sale);
  assert.equal(clientsStore.read().find(({ id }) => id === entry.clientId).phone, "0000000001");
  assert.throws(() => saveCheckout({ ...sale, requestId: "another-request" }), /existing customer/);
});

test("purchase, retail checkout and repeat void reconcile stock and collections", () => {
  saveStockItem({
    name: "Test Shampoo", category: "Shampoo", quantity: 0, minQuantity: 2,
    unit: "bottle", purchasePrice: 0, retailPrice: 350, supplier: "", expiryDate: "",
  });
  const item = stockStore.read().find((row) => row.name === "Test Shampoo");
  const purchase = { stockId: item.id, quantity: 10, unitCost: 200, supplier: "Demo supplier", date: todayISO(), note: "" };
  receiveStock(purchase);
  assert.equal(restocksStore.read().at(-1).unitCost, 200);
  const entry = saveCheckout(request({ lines: [{ kind: "product", id: item.id, quantity: 1 }], discountPaise: 0 }));
  assert.equal(stockStore.read().find(({ id }) => id === item.id).quantity, 9);
  assert.equal(treatNet(entry) - entry.receipt.lines[0].unitCostPaise / 100, 150);
  assert.throws(() => removeUnusedStock(item.id), /movement history/);
  assert.throws(() => voidCheckout(entry.id, "   "), /reason/);
  const beforeVoid = data.get(DEMO_STORAGE_KEY);
  failWrite = true;
  assert.throws(() => voidCheckout(entry.id, "Wrong item"), /Storage full/);
  assert.equal(data.get(DEMO_STORAGE_KEY), beforeVoid);
  failWrite = false;
  assert.equal(voidCheckout(entry.id, "Wrong item").voided.reason, "Wrong item");
  assert.equal(voidCheckout(entry.id, "Retry").voided.reason, "Wrong item");
  assert.equal(stockStore.read().find(({ id }) => id === item.id).quantity, 10);
  assert.deepEqual(paymentEvents([treatmentsStore.read().at(-1)]).map(({ amount, cost }) =>
    [amount, cost]), [[350, 200], [-350, -200]]);
});

test("weighted inventory cost updates atomically and stock corrections retain a reason", () => {
  const item = stockStore.read().find(({ id }) => id === "s2");
  const purchase = { stockId: item.id, quantity: item.quantity, unitCost: 100, supplier: "Demo supplier", date: todayISO(), note: "" };
  const initial = data.get(DEMO_STORAGE_KEY);
  failWrite = true;
  assert.throws(() => receiveStock(purchase), /Storage full/);
  assert.equal(data.get(DEMO_STORAGE_KEY), initial);
  failWrite = false;
  receiveStock(purchase);
  assert.equal(stockStore.read().find(({ id }) => id === item.id).purchasePrice, (item.purchasePrice + 100) / 2);
  assert.throws(() => adjustStock(item.id, -1000, "Damaged"), /zero or above/);
  assert.throws(() => adjustStock(item.id, -1, " "), /reason/);
  adjustStock(item.id, -1, "Damaged");
  assert.equal(adjustmentsStore.read().at(-1).reason, "Damaged");
  assert.equal(stockStore.read().find(({ id }) => id === item.id).quantity, item.quantity * 2 - 1);
});

test("expenses retain their date with no inventory purchase or duplicate on edit", () => {
  const data = { category: "Rent", amount: 1000, description: "Demo rent", date: "2020-01-03" };
  const before = restocksStore.read().length;
  assert.throws(() => saveExpense({ ...data, amount: 0 }), /positive amount/);
  saveExpense(data);
  const entry = expensesStore.read().at(-1);
  saveExpense({ ...data, amount: 1200 }, entry.id);
  assert.equal(expensesStore.read().filter(({ id }) => id === entry.id).length, 1);
  assert.equal(expensesStore.read().at(-1).date, "2020-01-03");
  assert.equal(expensesStore.read().at(-1).amount, 1200);
  assert.equal(restocksStore.read().length, before);
});

test("reversals belong to the void day while the original payment retains its date", () => {
  const entry = saveCheckout(request());
  treatmentsStore.write(treatmentsStore.read().map((row) => row.id === entry.id ? { ...row, date: "2020-01-01" } : row));
  const payments = paymentEvents([voidCheckout(entry.id, "Demo reversal")]);
  assert.deepEqual(payments.map(({ date, amount }) => [date, amount]),
    [["2020-01-01", 600], [todayISO(), -600]]);
});
