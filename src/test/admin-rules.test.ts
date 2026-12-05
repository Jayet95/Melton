import { describe, expect, it } from "vitest";

import { can } from "@/lib/admin/permissions";
import { applyPercent, validateProduct } from "@/lib/admin/product-schema";
import { slugify } from "@/lib/admin/slug";

describe("admin roles", () => {
  it("staff (עובד) handles orders and stock only", () => {
    expect(can("staff", "orders.manage")).toBe(true);
    expect(can("staff", "stock.edit")).toBe(true);
    expect(can("staff", "products.delete")).toBe(false);
    expect(can("staff", "products.price")).toBe(false);
    expect(can("staff", "users.manage")).toBe(false);
  });
  it("admin (מנהל) has full access", () => {
    expect(can("admin", "products.delete")).toBe(true);
    expect(can("admin", "users.manage")).toBe(true);
  });
});

describe("bulk price change", () => {
  it("+5% on ₪100 gives ₪105.00 and rounds to whole agorot", () => {
    expect(applyPercent(10000, 5)).toBe(10500);
    expect(applyPercent(3290, 5)).toBe(3455);
    expect(applyPercent(4990, -10)).toBe(4491);
  });
});

describe("product form validation", () => {
  const valid = {
    name: "מלט לבן",
    sku: "MC-9",
    brand: "נשר",
    categoryId: "cement-concrete",
    price: 40,
    salePrice: null,
    contractorPrice: null,
    unit: "bag",
    unitLabel: "שק 25 ק״ג",
    minQty: 1,
    step: 1,
    stockQty: 5,
    lowStockThreshold: 2,
    weightKg: 25,
    seoSlug: "mlt-lvn",
  };
  it("accepts a complete product", () => {
    expect(validateProduct(valid)).toEqual({});
  });
  it("requires name, SKU, category and a positive price", () => {
    const e = validateProduct({ ...valid, name: "", sku: "", categoryId: "", price: 0 });
    expect(e["name"]).toBe("נא למלא שם מוצר");
    expect(e["sku"]).toBe("נא למלא מק״ט");
    expect(e["categoryId"]).toBe("נא לבחור קטגוריה");
    expect(e["price"]).toBeDefined();
  });
  it("sale price must be lower than the regular price", () => {
    expect(validateProduct({ ...valid, salePrice: 45 })["salePrice"]).toBe("מחיר המבצע חייב להיות נמוך מהמחיר הרגיל");
  });
});

describe("slug from Hebrew name", () => {
  it("transliterates and keeps it URL-safe", () => {
    expect(slugify("מלט לבן 25")).toBe("mlt-lbn-25");
  });
});

import { parseImportRows, EXCEL_COLUMNS } from "@/lib/admin/excel";
import { createSeed } from "@/mocks/seed";

describe("Excel import preview", () => {
  const state = createSeed(new Date("2026-12-05T00:00:00.000Z"));
  const ctx = { products: state.products, categories: state.categories, now: "2026-12-05T00:00:00.000Z", makeId: () => "p-new" };
  const header = [...EXCEL_COLUMNS];

  it("creates a new product from a valid row", () => {
    const rows = parseImportRows([header, ["NEW-1", "מלט לבן", "נשר", "מלט ובטון", "מלט", 45, "", "שק", "שק 25 ק״ג", 10, 3, 25, "פעיל"]], ctx);
    expect(rows[0]?.errors).toEqual([]);
    expect(rows[0]?.isUpdate).toBe(false);
    expect(rows[0]?.product?.price).toBe(4500);
  });

  it("updates an existing product by SKU", () => {
    const rows = parseImportRows([header, ["MC-1001", "מלט פורטלנד אפור CEM II 42.5", "נשר", "מלט ובטון", "", 34.9, "", "שק", "", 50, "", "", ""]], ctx);
    expect(rows[0]?.isUpdate).toBe(true);
    expect(rows[0]?.product?.stockQty).toBe(50);
  });

  it("lists errors per row and skips invalid rows", () => {
    const rows = parseImportRows([header, ["", "בלי מק״ט", "", "קטגוריה לא קיימת", "", -5, "", "קילו", "", 1.5, "", "", ""]], ctx);
    const errors = rows[0]?.errors ?? [];
    expect(errors).toContain("חסר מק״ט");
    expect(errors).toContain("קטגוריה לא קיימת: קטגוריה לא קיימת");
    expect(errors).toContain("מחיר לא תקין");
    expect(errors).toContain("יחידת מכירה לא מוכרת: קילו");
    expect(errors).toContain("מלאי חייב להיות מספר שלם חיובי");
    expect(rows[0]?.product).toBeNull();
  });
});
