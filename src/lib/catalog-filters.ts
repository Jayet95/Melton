import type { Product, SaleUnit } from "@/types/catalog";

export interface CatalogFilters {
  category?: string;
  q: string;
  sub: string;
  brands: string[];
  min?: number;
  max?: number;
  units: SaleUnit[];
  inStock: boolean;
  israeliStandard: boolean;
  pickup: boolean;
}

export const SORT_OPTIONS = [
  { value: "recommended", label: "מומלץ" },
  { value: "price-asc", label: "מחיר נמוך-גבוה" },
  { value: "price-desc", label: "מחיר גבוה-נמוך" },
  { value: "new", label: "חדש" },
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

export function isSortValue(value: string): value is SortValue {
  return SORT_OPTIONS.some((o) => o.value === value);
}

function matchesQuery(p: Product, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [p.name, p.brand, p.sku, p.subcategory, p.unitLabel].join(" ").toLowerCase();
  return needle.split(/\s+/).every((word) => haystack.includes(word));
}

export function filterProducts(
  products: Product[],
  f: CatalogFilters,
  options: { ignoreBrands?: boolean; ignorePrice?: boolean } = {},
): Product[] {
  return products.filter((p) => {
    if (f.category && p.category !== f.category) return false;
    if (f.sub && p.subcategory !== f.sub) return false;
    if (!matchesQuery(p, f.q)) return false;
    if (!options.ignoreBrands && f.brands.length > 0 && !f.brands.includes(p.brand)) return false;
    if (!options.ignorePrice) {
      if (f.min !== undefined && p.price < f.min) return false;
      if (f.max !== undefined && p.price > f.max) return false;
    }
    if (f.units.length > 0 && !f.units.includes(p.saleUnit)) return false;
    if (f.inStock && p.stock === "out") return false;
    if (f.israeliStandard && !p.israeliStandard) return false;
    if (f.pickup && !p.pickup) return false;
    return true;
  });
}

export function sortProducts(products: Product[], sort: SortValue): Product[] {
  const list = [...products];
  switch (sort) {
    case "price-asc":
      return list.sort((a, b) => a.price - b.price);
    case "price-desc":
      return list.sort((a, b) => b.price - a.price);
    case "new":
      return list.sort((a, b) => b.addedOrder - a.addedOrder);
    case "recommended":
      // Out-of-stock items sink to the bottom.
      return list.sort((a, b) => Number(a.stock === "out") - Number(b.stock === "out") || a.rank - b.rank);
  }
}

/** Brands with how many products each would show, given every other active filter. */
export function brandCounts(products: Product[], f: CatalogFilters): { brand: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of filterProducts(products, f, { ignoreBrands: true })) {
    counts.set(p.brand, (counts.get(p.brand) ?? 0) + 1);
  }
  for (const b of f.brands) if (!counts.has(b)) counts.set(b, 0);
  return [...counts.entries()]
    .map(([brand, count]) => ({ brand, count }))
    .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand, "he"));
}

export function priceBounds(products: Product[]): { min: number; max: number } {
  if (products.length === 0) return { min: 0, max: 0 };
  let min = Infinity;
  let max = 0;
  for (const p of products) {
    min = Math.min(min, p.price);
    max = Math.max(max, p.price);
  }
  // Agorot, rounded out to whole shekels for the slider.
  return { min: Math.floor(min / 100) * 100, max: Math.ceil(max / 100) * 100 };
}
