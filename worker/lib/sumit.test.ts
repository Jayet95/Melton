import { describe, expect, it } from "vitest";

import type { Order } from "@/types/order";

import { orderLines, paymentMatches, sumitConfigured, type SumitPayment } from "./sumit";

const order = {
  number: "ML-1001",
  items: [{ slug: "s", name: "מלט אפור", sku: "C-1", unitLabel: "שק 25 ק״ג", price: 3500, qty: 10, weightKg: 250 }],
  totals: { subtotal: 35000, delivery: 50000, crane: 0, total: 85000, weightKg: 250 },
} as unknown as Order;

const payment = (p: Partial<SumitPayment>): SumitPayment => ({ ID: 7, ValidPayment: true, Amount: 850, ExternalIdentifier: "ML-1001", ...p });

describe("SUMIT payments", () => {
  it("bills products and delivery, skipping an empty crane fee", () => {
    expect(orderLines(order)).toEqual([
      { name: "מלט אפור (שק 25 ק״ג)", sku: "C-1", unitPrice: 3500, qty: 10 },
      { name: "משלוח", unitPrice: 50000, qty: 1 },
    ]);
  });

  it("accepts only a valid, full payment for this order", () => {
    expect(paymentMatches(payment({}), "ML-1001", 85000)).toBe(true);
    expect(paymentMatches(payment({ ValidPayment: false }), "ML-1001", 85000)).toBe(false);
    expect(paymentMatches(payment({ ExternalIdentifier: "ML-1002" }), "ML-1001", 85000)).toBe(false);
    expect(paymentMatches(payment({ Amount: 849.99 }), "ML-1001", 85000)).toBe(false);
  });

  it("needs both the company ID and the API key", () => {
    expect(sumitConfigured({})).toBe(false);
    expect(sumitConfigured({ SUMIT_COMPANY_ID: "123", SUMIT_API_KEY: "" })).toBe(false);
    expect(sumitConfigured({ SUMIT_COMPANY_ID: "abc", SUMIT_API_KEY: "k" })).toBe(false);
    expect(sumitConfigured({ SUMIT_COMPANY_ID: "123", SUMIT_API_KEY: "k" })).toBe(true);
  });
});
