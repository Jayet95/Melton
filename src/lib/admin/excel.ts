import { slugify } from "./slug";
import { PRODUCT_STATUS_LABELS, type AdminCategory, type AdminProduct, type ProductStatus } from "@/types/admin";
import { SALE_UNIT_LABELS, type SaleUnit } from "@/types/catalog";

export const EXCEL_COLUMNS = [
  "מק״ט",
  "שם המוצר",
  "מותג",
  "קטגוריה",
  "תת-קטגוריה",
  "מחיר כולל מע״מ",
  "מחיר מבצע",
  "יחידת מכירה",
  "תיאור יחידה",
  "מלאי",
  "סף מלאי נמוך",
  "משקל ליחידה (ק״ג)",
  "סטטוס",
] as const;

type Cell = string | number | boolean | Date | null | undefined;

export function productsToRows(products: AdminProduct[], categories: AdminCategory[]): (string | number)[][] {
  const name = (id: string | null) => (id ? (categories.find((c) => c.id === id)?.name ?? "") : "");
  return products.map((p) => [
    p.sku,
    p.name,
    p.brand,
    name(p.categoryId),
    name(p.subcategoryId),
    p.price / 100,
    p.salePrice === null ? "" : p.salePrice / 100,
    SALE_UNIT_LABELS[p.unit],
    p.unitLabel,
    p.stockQty,
    p.lowStockThreshold,
    p.weightKg,
    PRODUCT_STATUS_LABELS[p.status],
  ]);
}

export interface ImportRow {
  rowNumber: number;
  sku: string;
  name: string;
  errors: string[];
  isUpdate: boolean;
  product: AdminProduct | null;
}

const text = (c: Cell) => (c === null || c === undefined ? "" : String(c).trim());
const num = (c: Cell): number | null => {
  if (c === null || c === undefined || text(c) === "") return null;
  const n = typeof c === "number" ? c : Number(String(c).replace(/[₪,\s]/g, ""));
  return Number.isFinite(n) ? n : NaN;
};

/**
 * Validate spreadsheet rows (first row = headers) into products. Existing SKUs update the
 * existing product; new SKUs create drafts-ready products. Each row lists its own errors.
 */
export function parseImportRows(
  sheet: Cell[][],
  ctx: { products: AdminProduct[]; categories: AdminCategory[]; now: string; makeId: () => string },
): ImportRow[] {
  const [header, ...rows] = sheet;
  const headers = (header ?? []).map(text);
  const col = (label: (typeof EXCEL_COLUMNS)[number]) => headers.indexOf(label);
  const missing = EXCEL_COLUMNS.slice(0, 2).filter((c) => col(c) < 0);
  if (missing.length > 0) {
    return [{ rowNumber: 1, sku: "", name: "", errors: [`חסרות עמודות חובה: ${missing.join(", ")}`], isUpdate: false, product: null }];
  }
  const unitByLabel = new Map(Object.entries(SALE_UNIT_LABELS).map(([k, v]) => [v, k as SaleUnit]));
  const statusByLabel = new Map(Object.entries(PRODUCT_STATUS_LABELS).map(([k, v]) => [v, k as ProductStatus]));
  const seen = new Set<string>();

  return rows
    .map((r, i) => ({ r, rowNumber: i + 2 }))
    .filter(({ r }) => r.some((c) => text(c) !== ""))
    .map(({ r, rowNumber }) => {
      const get = (label: (typeof EXCEL_COLUMNS)[number]) => {
        const idx = col(label);
        return idx >= 0 ? r[idx] : undefined;
      };
      const errors: string[] = [];
      const sku = text(get("מק״ט"));
      const name = text(get("שם המוצר"));
      if (!sku) errors.push("חסר מק״ט");
      if (!name) errors.push("חסר שם מוצר");
      if (sku && seen.has(sku.toLowerCase())) errors.push("מק״ט כפול בקובץ");
      seen.add(sku.toLowerCase());

      const existing = ctx.products.find((p) => p.sku.toLowerCase() === sku.toLowerCase());
      const catName = text(get("קטגוריה"));
      const cat = ctx.categories.find((c) => c.parentId === null && c.name === catName);
      if (!cat && !existing) errors.push(catName ? `קטגוריה לא קיימת: ${catName}` : "חסרה קטגוריה");
      const subName = text(get("תת-קטגוריה"));
      const parentId = cat?.id ?? existing?.categoryId ?? "";
      const sub = subName ? ctx.categories.find((c) => c.parentId === parentId && c.name === subName) : undefined;
      if (subName && !sub) errors.push(`תת-קטגוריה לא קיימת: ${subName}`);

      const price = num(get("מחיר כולל מע״מ"));
      if (price === null && !existing) errors.push("חסר מחיר");
      if (price !== null && (Number.isNaN(price) || price <= 0)) errors.push("מחיר לא תקין");
      const salePrice = num(get("מחיר מבצע"));
      if (salePrice !== null && (Number.isNaN(salePrice) || salePrice <= 0)) errors.push("מחיר מבצע לא תקין");
      // Spreadsheet prices are in shekels; stored prices are agorot.
      const finalPrice = price !== null && !Number.isNaN(price) ? Math.round(price * 100) : (existing?.price ?? 0);
      const saleAgorot = salePrice !== null && !Number.isNaN(salePrice) ? Math.round(salePrice * 100) : null;
      if (saleAgorot !== null && saleAgorot >= finalPrice) errors.push("מחיר מבצע חייב להיות נמוך מהמחיר");

      const unitLabelHe = text(get("יחידת מכירה"));
      const unit = unitLabelHe ? unitByLabel.get(unitLabelHe) : existing?.unit;
      if (!unit) errors.push(unitLabelHe ? `יחידת מכירה לא מוכרת: ${unitLabelHe}` : "חסרה יחידת מכירה");
      const stock = num(get("מלאי"));
      if (stock !== null && (Number.isNaN(stock) || stock < 0 || !Number.isInteger(stock))) errors.push("מלאי חייב להיות מספר שלם חיובי");
      const threshold = num(get("סף מלאי נמוך"));
      if (threshold !== null && (Number.isNaN(threshold) || threshold < 0)) errors.push("סף מלאי לא תקין");
      const weight = num(get("משקל ליחידה (ק״ג)"));
      if (weight !== null && (Number.isNaN(weight) || weight < 0)) errors.push("משקל לא תקין");
      const statusHe = text(get("סטטוס"));
      const status = statusHe ? statusByLabel.get(statusHe) : (existing?.status ?? "active");
      if (!status) errors.push(`סטטוס לא מוכר: ${statusHe}`);

      if (errors.length > 0 || !unit || !status) {
        return { rowNumber, sku, name, errors, isUpdate: !!existing, product: null };
      }
      const id = existing?.id ?? ctx.makeId();
      const product: AdminProduct = {
        ...(existing ?? {
          id,
          descriptionHtml: "",
          images: [],
          saleStart: null,
          saleEnd: null,
          contractorPrice: null,
          minQty: 1,
          step: 1,
          allowBackorder: false,
          requiresCrane: false,
          pickup: true,
          specs: [],
          israeliStandard: false,
          calculator: { kind: "none" as const },
          relatedIds: [],
          seo: { slug: slugify(name) || id, title: name, description: "" },
          createdAt: ctx.now,
          lowStockThreshold: 10,
          stockQty: 0,
          weightKg: 0,
        }),
        id,
        sku,
        name,
        brand: text(get("מותג")) || existing?.brand || "",
        categoryId: parentId,
        subcategoryId: sub?.id ?? (subName ? null : (existing?.subcategoryId ?? null)),
        price: finalPrice,
        salePrice: saleAgorot,
        unit,
        unitLabel: text(get("תיאור יחידה")) || existing?.unitLabel || "",
        stockQty: stock ?? existing?.stockQty ?? 0,
        lowStockThreshold: threshold ?? existing?.lowStockThreshold ?? 10,
        weightKg: weight ?? existing?.weightKg ?? 0,
        status,
        updatedAt: ctx.now,
      };
      return { rowNumber, sku, name, errors, isUpdate: !!existing, product };
    });
}
