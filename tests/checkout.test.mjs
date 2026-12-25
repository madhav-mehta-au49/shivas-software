import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  DEMO_STORAGE_KEY, clientsStore, saveCheckout, seedDataIfEmpty,
  servicesStore, stockStore, treatmentsStore, treatNet,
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
