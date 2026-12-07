import { describe, expect, it } from "vitest";

import { createSeed } from "@/mocks/seed";
import type { AdminProduct } from "@/types/admin";

import { effectivePrice, saleActive, stockStatus, toPublicCategories, toPublicProduct, type CatalogContext } from "./catalog";

const seed = createSeed(new Date("2026-12-05T10:00:00Z"));
const base = seed.products.find((p) => p.id === "nesher-portland-cement-25kg") as AdminProduct;
const ctx: CatalogContext = { categories: seed.categories, products: seed.products, ranks: new Map() };
const now = new Date("2026-12-05T12:00:00Z");

describe("server catalog rules", () => {
  it("uses the sale price only inside its date window", () => {
    const p = { ...base, price: 3690, salePrice: 3290, saleStart: null, saleEnd: null };
    expect(effectivePrice(p, now)).toBe(3290);
    expect(saleActive({ ...p, saleStart: "2026-12-10" }, now)).toBe(false);
    expect(saleActive({ ...p, saleEnd: "2026-12-04" }, now)).toBe(false);
    expect(saleActive({ ...p, saleEnd: "2026-12-05" }, now)).toBe(true); // ends at the end of that day
    expect(saleActive({ ...p, salePrice: 4000 }, now)).toBe(false); // not a discount
  });

  it("derives stock status from quantity, threshold and backorder", () => {
    expect(stockStatus({ ...base, stockQty: 0, allowBackorder: false })).toBe("out");
    expect(stockStatus({ ...base, stockQty: 0, allowBackorder: true })).toBe("in");
    expect(stockStatus({ ...base, stockQty: 5, lowStockThreshold: 10 })).toBe("low");
    expect(stockStatus({ ...base, stockQty: 50, lowStockThreshold: 10 })).toBe("in");
  });

  it("maps an admin product to the public shape", () => {
    const pub = toPublicProduct({ ...base, price: 3690, salePrice: 3290, descriptionHtml: "<p>מלט <b>איכותי</b></p>", images: [] }, ctx, now);
    expect(pub.slug).toBe(base.seo.slug);
    expect(pub.category).toBe("cement-concrete");
    expect(pub.price).toBe(3290);
    expect(pub.oldPrice).toBe(3690);
    expect(pub.description).toBe("מלט איכותי");
    expect(pub.images).toEqual(["/placeholder-product.svg"]);
    expect(pub.specs.weight).toBe("25 ק״ג");
  });

  it("hides related products that are not active", () => {
    const hidden = seed.products.map((p) => (p.id === base.relatedIds[0] ? { ...p, status: "hidden" as const } : p));
    const pub = toPublicProduct(base, { ...ctx, products: hidden }, now);
    expect(pub.related).not.toContain(base.relatedIds[0]);
  });

  it("lists only visible top-level categories that have products, with their non-empty subcategories", () => {
    const cats = seed.categories.map((c) => (c.id === "paints" ? { ...c, visible: false } : c));
    const now = new Date("2026-12-05T10:00:00Z");
    const pub = seed.products.filter((p) => p.status === "active").map((p) => toPublicProduct(p, { ...ctx, categories: cats }, now));
    const out = toPublicCategories({ ...ctx, categories: cats }, new Map([["cement-concrete", "תיאור"]]), pub);
    expect(out.find((c) => c.slug === "paints")).toBeUndefined();
    const cement = out.find((c) => c.slug === "cement-concrete");
    expect(cement?.description).toBe("תיאור");
    expect(cement?.subcategories.length).toBeGreaterThan(0);
    for (const c of out) {
      expect(c.productCount).toBeGreaterThan(0);
      for (const sub of c.subcategories) expect(pub.some((p) => p.category === c.slug && p.subcategory === sub)).toBe(true);
    }
    expect(toPublicCategories(ctx, new Map(), [])).toEqual([]);
  });
});
