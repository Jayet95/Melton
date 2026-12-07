// Maps the admin data model (AdminProduct / AdminCategory) to what the public store receives.
import type { AdminCategory, AdminProduct } from "@/types/admin";
import type { Calculator, Category, Product, ProductSpecs, StockStatus } from "@/types/catalog";

const SPEC_KEYS: Record<keyof ProductSpecs, string> = { weight: "משקל", dimensions: "מידות", standard: "תקן", material: "חומר", coverage: "כיסוי" };
const NO_SPEC = "—";

/** Is the product's sale price active right now (inside the optional start/end window)? */
export function saleActive(p: AdminProduct, now = new Date()): boolean {
  if (p.salePrice === null || p.salePrice >= p.price) return false;
  const t = now.getTime();
  if (p.saleStart && new Date(p.saleStart).getTime() > t) return false;
  if (p.saleEnd && new Date(`${p.saleEnd.length <= 10 ? `${p.saleEnd}T23:59:59` : p.saleEnd}`).getTime() < t) return false;
  return true;
}

/** Customer-facing price in agorot (sale price when active). */
export function effectivePrice(p: AdminProduct, now = new Date()): number {
  return saleActive(p, now) ? (p.salePrice as number) : p.price;
}

/**
 * Stock shown to customers. With "allow backorder" on and no quantity entered, the store
 * doesn't track stock for the product, so it's simply available (no "low stock" label).
 */
export function stockStatus(p: AdminProduct): StockStatus {
  if (p.stockQty <= 0) return p.allowBackorder ? "in" : "out";
  return p.stockQty <= p.lowStockThreshold ? "low" : "in";
}

const stripHtml = (html: string) =>
  html
    .replace(/<\/(p|li|h\d)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

export interface CatalogContext {
  categories: AdminCategory[];
  products: AdminProduct[];
  ranks: Map<string, number>;
}

export function toPublicProduct(p: AdminProduct, ctx: CatalogContext, now = new Date()): Product {
  const parent = ctx.categories.find((c) => c.id === p.categoryId);
  const sub = p.subcategoryId ? ctx.categories.find((c) => c.id === p.subcategoryId) : undefined;
  const specs = Object.fromEntries(
    (Object.entries(SPEC_KEYS) as [keyof ProductSpecs, string][]).map(([k, label]) => [k, p.specs.find((s) => s.key === label)?.value || NO_SPEC]),
  ) as unknown as ProductSpecs;
  const onSale = saleActive(p, now);
  const slugOf = (id: string) => ctx.products.find((x) => x.id === id && x.status === "active")?.seo.slug;
  const product: Product = {
    slug: p.seo.slug,
    name: p.name,
    ...(p.nameEn ? { nameEn: p.nameEn } : {}),
    ...(p.descriptionEn ? { descriptionEn: p.descriptionEn } : {}),
    ...(p.cutToSize ? { cutToSize: true } : {}),
    brand: p.brand,
    sku: p.sku,
    category: parent?.slug ?? p.categoryId,
    subcategory: sub?.name ?? "",
    price: onSale ? (p.salePrice as number) : p.price,
    saleUnit: p.unit,
    unitLabel: p.unitLabel,
    stock: stockStatus(p),
    israeliStandard: p.israeliStandard,
    pickup: p.pickup,
    weightKg: p.weightKg,
    specs,
    description: stripHtml(p.descriptionHtml) || p.seo.description,
    images: p.images.length ? p.images : ["/placeholder-product.svg"],
    related: p.relatedIds.map(slugOf).filter((s): s is string => !!s),
    rank: ctx.ranks.get(p.id) ?? 50,
    addedOrder: Math.floor(new Date(p.createdAt).getTime() / 1000),
  };
  if (onSale) product.oldPrice = p.price;
  if (p.calculator.kind !== "none") product.calculator = p.calculator as Calculator;
  return product;
}

export function toPublicCategories(ctx: CatalogContext, descriptions: Map<string, string>, publicProducts: Product[]): Category[] {
  // Customers only see categories (and subcategories) that have products to show.
  const visible = ctx.categories.filter((c) => c.visible);
  return visible
    .filter((c) => c.parentId === null)
    .sort((a, b) => a.order - b.order)
    .map((c) => {
      const inCategory = publicProducts.filter((p) => p.category === c.slug);
      return {
        slug: c.slug,
        name: c.name,
        description: descriptions.get(c.id) ?? "",
        image: c.image ?? "/placeholder-product.svg",
        subcategories: visible
          .filter((s) => s.parentId === c.id && inCategory.some((p) => p.subcategory === s.name))
          .sort((a, b) => a.order - b.order)
          .map((s) => s.name),
        productCount: inCategory.length,
      };
    })
    .filter((c) => c.productCount > 0);
}
