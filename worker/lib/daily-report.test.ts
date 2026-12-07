import { describe, expect, it } from "vitest";

import { createSeed } from "@/mocks/seed";
import type { AdminProduct } from "@/types/admin";
import type { Order } from "@/types/order";

import { buildDailyReport, israelDate } from "./daily-report";

const seed = createSeed(new Date("2026-12-05T10:00:00Z"));
const until = "2026-12-07T15:00:00.000Z"; // Monday 17:00 Israel
const since = "2026-12-06T15:00:00.000Z";

function order(number: string, patch: Partial<Order>): Order {
  return {
    number,
    token: `t-${number}`,
    createdAt: "2026-12-07T08:00:00.000Z",
    customer: { name: `לקוח ${number}`, phone: "0521234567", email: "", taxId: "", company: "" },
    fulfilment: { method: "delivery", city: "לוד", address: "המחקר 12" },
    items: [],
    totals: { subtotal: 10000, delivery: 0, crane: 0, total: 10000, weightKg: 0 },
    status: "pending_payment",
    history: [],
    payment: { provider: "manual", reference: "" },
    source: "web",
    ...patch,
  };
}

const product = (id: string, patch: Partial<AdminProduct>) => ({ ...(seed.products[0] as AdminProduct), id, name: id, sku: id, status: "active" as const, ...patch });

describe("daily report", () => {
  const orders = [
    order("ML-1", {}), // new, pending payment
    order("ML-2", { createdAt: "2026-12-05T08:00:00.000Z", status: "paid", payment: { provider: "manual", reference: "", paidAt: "2026-12-07T09:00:00.000Z" } }),
    order("ML-3", { createdAt: "2026-12-05T08:00:00.000Z", status: "ready", fulfilment: { method: "pickup", date: "2026-12-08" } }),
    order("ML-4", { status: "cancelled", payment: { provider: "manual", reference: "", paidAt: "2026-12-07T09:00:00.000Z" } }),
  ];
  const report = buildDailyReport(
    {
      since,
      until,
      orders,
      paymentRequests: [],
      quotes: [],
      messages: [{ id: "m1", at: "2026-12-07T07:00:00.000Z", kind: "contact", name: "x" }],
      products: [product("out", { stockQty: 0, allowBackorder: false }), product("low", { stockQty: 2, lowStockThreshold: 5 }), product("fine", { stockQty: 50, lowStockThreshold: 5 }), product("hidden", { stockQty: 0, status: "hidden" })],
    },
    "https://shop.melton-g.com",
  );

  it("counts only what happened inside the window", () => {
    expect(report.stats.newOrders).toBe(2); // ML-1 and the cancelled ML-4
    expect(report.stats.paidOrders).toBe(1); // ML-2; the cancelled one is not counted
    expect(report.stats.paidTotal).toBe(10000);
    expect(report.stats.newMessages).toBe(1);
  });

  it("lists what needs action now, including tomorrow's deliveries in Israel time", () => {
    expect(israelDate(new Date(until))).toBe("2026-12-07");
    expect(report.stats.pendingPayment).toBe(1);
    expect(report.stats.notSeen).toBe(1);
    expect(report.stats.ready).toBe(1);
    expect(report.stats.deliveriesTomorrow).toBe(1);
  });

  it("flags out-of-stock and low-stock active products only", () => {
    expect(report.stats.outOfStock).toBe(1);
    expect(report.stats.lowStock).toBe(1);
  });

  it("renders Hebrew RTL HTML with escaped customer text and an admin link", () => {
    const evil = buildDailyReport({ since, until, orders: [order("ML-9", { customer: { name: "<script>", phone: "", email: "", taxId: "", company: "" } })], paymentRequests: [], quotes: [], messages: [], products: [] }, "https://x.test");
    expect(evil.html).toContain('dir="rtl"');
    expect(evil.html).not.toContain("<script>");
    expect(evil.html).toContain("https://x.test/admin");
    expect(report.subject).toContain("2 הזמנות חדשות");
    expect(report.text).toContain("ML-1");
  });
});

describe("new order email", () => {
  it("summarises the order for the owner with escaped customer text", async () => {
    const { buildNewOrderEmail } = await import("./owner-email");
    const o = order("ML-7", {
      customer: { name: "דני <b>", phone: "0521234567", email: "", taxId: "", company: "" },
      items: [{ slug: "x", name: "מלט", sku: "C-1", unitLabel: "שק", price: 3690, qty: 2, weightKg: 25 }],
      totals: { subtotal: 7380, delivery: 15000, crane: 0, total: 22380, weightKg: 50 },
    });
    const mail = buildNewOrderEmail(o, "https://shop.melton-g.com");
    expect(mail.subject).toContain("ML-7");
    expect(mail.text).toContain("מלט × 2 שק");
    expect(mail.html).not.toContain("<b>");
    expect(mail.html).toContain("https://shop.melton-g.com/admin");
  });
});
