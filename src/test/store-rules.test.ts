import { describe, expect, it } from "vitest";

import { products as mockProducts } from "@/mocks/catalog";
import { mockDeliveryZones as deliveryZones } from "@/mocks/delivery-zones";
import { cartTotals } from "@/lib/cart-math";
import { isDeliveryDateAllowed, isIsraeliMobile, maskPhone, quoteForZone as quoteDelivery, trucksNeeded } from "@/lib/checkout";
import { nextStatus, trackingSteps } from "@/lib/order-status";
import { coverageUnits, tileBoxes, volumeUnits, wallBlocks } from "@/lib/calculators";
import { brandCounts, filterProducts, sortProducts, type CatalogFilters } from "@/lib/catalog-filters";
import { formatILS } from "@/lib/format";

const noFilters: CatalogFilters = {
  q: "",
  sub: "",
  brands: [],
  units: [],
  inStock: false,
  israeliStandard: false,
  pickup: false,
};

describe("price format", () => {
  it("amounts are agorot; shows shekels with two decimals and thousands separator", () => {
    expect(formatILS(125000)).toBe("\u200F₪1,250.00");
    expect(formatILS(3290)).toBe("\u200F₪32.90");
  });
});

describe("quantity calculators", () => {
  it("tiles: boxes include 10% waste", () => {
    // 20 m² + 10% = 22 m² / 1.44 per box = 15.28 → 16 boxes
    expect(tileBoxes(20, 1.44)).toBe(16);
  });
  it("blocks: wall length × height × blocks per m²", () => {
    // 10 m × 3 m × 12.5 = 375 blocks
    expect(wallBlocks(10, 3, 12.5)).toBe(375);
  });
  it("concrete: volume in m³ → bags, rounded up", () => {
    expect(volumeUnits(1.5, 80)).toBe(120);
    expect(volumeUnits(0.1, 12)).toBe(2);
  });
  it("coverage: area × coats / coverage per unit, rounded up", () => {
    expect(coverageUnits(200, 180, 2)).toBe(3);
  });
});

describe("cart totals", () => {
  it("sums subtotal and weight", () => {
    const t = cartTotals([
      { price: 3290, weightKg: 25, qty: 10 },
      { price: 690, weightKg: 18, qty: 100 },
    ]);
    expect(t.subtotal).toBe(101900);
    expect(t.weightKg).toBe(2050);
    expect(t.count).toBe(110);
  });
});

describe("checkout rules", () => {
  const center = deliveryZones.find((z) => z.id === "center")!;


  it("accepts Israeli mobile numbers 05X-XXXXXXX only", () => {
    expect(isIsraeliMobile("050-1234567")).toBe(true);
    expect(isIsraeliMobile("0521234567")).toBe(true);
    expect(isIsraeliMobile("03-5550188")).toBe(false);
    expect(isIsraeliMobile("050-123456")).toBe(false);
  });

  it("masks the phone on the tracking page", () => {
    expect(maskPhone("0521234567")).toBe("052-***4567");
  });

  it("delivery fee comes from the zone; crane adds the zone's crane fee", () => {
    expect(quoteDelivery(center, 100000, "manual").total).toBe(center.baseFee);
    expect(quoteDelivery(center, 100000, "crane").total).toBe(center.baseFee + center.craneFee);
  });

  it("charges one delivery per truck when the weight needs more than one truck", () => {
    expect(trucksNeeded(12000, 12000)).toBe(1);
    expect(trucksNeeded(12001, 12000)).toBe(2);
    expect(trucksNeeded(30000, 12000)).toBe(3);
    expect(trucksNeeded(50000, undefined)).toBe(1);
    const q = quoteDelivery(center, 100000, "crane", 15000, 12000);
    expect(q.trucks).toBe(2);
    expect(q.feePerTruck).toBe(center.baseFee);
    expect(q.total).toBe(2 * (center.baseFee + center.craneFee));
  });

  it("warns when the order is below the zone minimum", () => {
    expect(quoteDelivery(center, center.minOrder - 1, "manual").belowMinimum).toBe(true);
    expect(quoteDelivery(center, center.minOrder, "manual").belowMinimum).toBe(false);
  });

  it("no delivery on Saturdays, holidays, today or the past", () => {
    const today = new Date(2026, 11, 7); // Monday 7 Dec 2026
    expect(isDeliveryDateAllowed(new Date(2026, 11, 8), today)).toBe(true); // Tuesday
    expect(isDeliveryDateAllowed(new Date(2026, 11, 12), today)).toBe(false); // Saturday
    expect(isDeliveryDateAllowed(new Date(2026, 11, 7), today)).toBe(false); // today
    expect(isDeliveryDateAllowed(new Date(2027, 3, 22), today)).toBe(false); // Pesach
  });
});

describe("order tracking steps", () => {
  it("pickup orders skip 'out for delivery' and end with 'picked up'", () => {
    const steps = trackingSteps("pickup");
    expect(steps.map((s) => s.status)).not.toContain("out_for_delivery");
    expect(steps.at(-1)?.label).toBe("נאספה");
    expect(steps[3]?.label).toBe("מוכנה לאיסוף");
  });
  it("advances one step at a time and stops at the end or when cancelled", () => {
    expect(nextStatus({ status: "ready", fulfilment: { method: "delivery" } })).toBe("out_for_delivery");
    expect(nextStatus({ status: "ready", fulfilment: { method: "pickup" } })).toBe("delivered");
    expect(nextStatus({ status: "delivered", fulfilment: { method: "delivery" } })).toBeNull();
    expect(nextStatus({ status: "cancelled", fulfilment: { method: "delivery" } })).toBeNull();
  });
});

describe("catalog filters", () => {
  const products = mockProducts;
  it("in-stock only hides sold-out products", () => {
    const result = filterProducts(products, { ...noFilters, inStock: true });
    expect(result.some((p) => p.stock === "out")).toBe(false);
    expect(result.length).toBeLessThan(products.length);
  });
  it("brand counts ignore the brand filter itself", () => {
    const f = { ...noFilters, category: "cement-concrete", brands: ["נשר"] };
    const counts = brandCounts(products, f);
    expect(counts.find((c) => c.brand === "סיקה")?.count).toBe(2);
    expect(filterProducts(products, f).every((p) => p.brand === "נשר")).toBe(true);
  });
  it("sorts by price low to high", () => {
    const sorted = sortProducts(products, "price-asc");
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]!.price).toBeGreaterThanOrEqual(sorted[i - 1]!.price);
    }
  });
});
