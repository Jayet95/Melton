import { z } from "zod";

import { SALE_UNIT_LABELS } from "@/types/catalog";

const UNITS = Object.keys(SALE_UNIT_LABELS) as [string, ...string[]];

const optionalPrice = z.number().positive("המחיר חייב להיות גדול מ־0").nullable();

/** Validation for the product form (prices as typed, in shekels). */
export const productSchema = z
  .object({
    name: z.string().trim().min(2, "נא למלא שם מוצר"),
    sku: z.string().trim().min(1, "נא למלא מק״ט"),
    brand: z.string().trim(),
    categoryId: z.string().min(1, "נא לבחור קטגוריה"),
    price: z.number({ error: "נא למלא מחיר" }).positive("המחיר חייב להיות גדול מ־0"),
    salePrice: optionalPrice,
    contractorPrice: optionalPrice,
    unit: z.enum(UNITS, { error: "נא לבחור יחידת מכירה" }),
    unitLabel: z.string().trim(),
    minQty: z.number().int("מספר שלם בלבד").min(1, "מינימום 1"),
    step: z.number().positive("חייב להיות גדול מ־0"),
    stockQty: z.number().int("מספר שלם בלבד").min(0, "לא יכול להיות שלילי"),
    lowStockThreshold: z.number().int("מספר שלם בלבד").min(0, "לא יכול להיות שלילי"),
    weightKg: z.number().min(0, "לא יכול להיות שלילי"),
    seoSlug: z
      .string()
      .trim()
      .min(1, "נא למלא כתובת (slug)")
      .regex(/^[a-z0-9-]+$/, "אותיות באנגלית, מספרים ומקפים בלבד"),
  })
  .refine((v) => v.salePrice === null || v.salePrice < v.price, { path: ["salePrice"], message: "מחיר המבצע חייב להיות נמוך מהמחיר הרגיל" });

export type ProductFormErrors = Partial<Record<string, string>>;

export function validateProduct(input: z.input<typeof productSchema>): ProductFormErrors {
  const r = productSchema.safeParse(input);
  if (r.success) return {};
  const errors: ProductFormErrors = {};
  for (const issue of r.error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

/** Change an agorot price by `percent` (e.g. 5 for +5%), rounded to whole agorot. */
export function applyPercent(priceAgorot: number, percent: number): number {
  return Math.max(1, Math.round(priceAgorot * (1 + percent / 100)));
}
