// Search-engine data for products: schema.org JSON-LD (product pages) and the Google
// Merchant Center feed. Shared by the product route and the Worker.
import type { Product } from "@/types/catalog";

/** Canonical public origin of the store (feeds and structured data need absolute URLs). */
export const SITE_ORIGIN = "https://shop.melton-g.com";

const PLACEHOLDER = "/placeholder-product.svg";

/** Absolute image URLs Google can use (no placeholder, no SVG). */
export function productImages(p: Pick<Product, "images">, origin = SITE_ORIGIN): string[] {
  return p.images
    .filter((src) => src && src !== PLACEHOLDER && !/\.svg(\?|$)/i.test(src))
    .map((src) => (/^https?:\/\//.test(src) ? src : `${origin}${src.startsWith("/") ? "" : "/"}${src}`));
}

const shekels = (agorot: number) => (agorot / 100).toFixed(2);

/** schema.org Product. Offers only when the product has a price ("price on request" has none). */
export function productJsonLd(p: Product, origin = SITE_ORIGIN): Record<string, unknown> {
  const url = `${origin}/product/${p.slug}`;
  const images = productImages(p, origin);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description || p.name,
    sku: p.sku,
    url,
    ...(images.length ? { image: images } : {}),
    ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
    ...(p.price > 0
      ? {
          offers: {
            "@type": "Offer",
            url,
            priceCurrency: "ILS",
            price: shekels(p.price),
            availability: p.stock === "out" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@type": "Organization", name: "מלטון מסחר וחומרי בנייה" },
          },
        }
      : {}),
  };
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Why a product is left out of the Google feed, or null if it can be listed. */
export function feedSkipReason(p: Product): string | null {
  if (p.price <= 0) return "אין מחיר (לפי הצעה)";
  if (productImages(p).length === 0) return "אין תמונה";
  return null;
}

/**
 * Google Merchant Center product feed (RSS 2.0 + g: namespace). Lists products that have a
 * price and a real image; shipping and returns are set once in Merchant Center.
 */
export function merchantFeedXml(products: Product[], categoryNames: Map<string, string>, origin = SITE_ORIGIN): string {
  const listed = products.filter((p) => feedSkipReason(p) === null);
  const items = listed.map((p) => {
    const [image, ...more] = productImages(p, origin);
    const onSale = p.oldPrice !== undefined && p.oldPrice > p.price;
    const fields: [string, string][] = [
      ["g:id", p.sku || p.slug],
      ["g:title", `${p.name}${p.unitLabel ? ` – ${p.unitLabel}` : ""}`.slice(0, 150)],
      ["g:description", (p.description || p.name).slice(0, 5000)],
      ["g:link", `${origin}/product/${p.slug}`],
      ["g:image_link", image ?? ""],
      ...more.slice(0, 10).map((m): [string, string] => ["g:additional_image_link", m]),
      ["g:availability", p.stock === "out" ? "out_of_stock" : "in_stock"],
      ["g:price", `${shekels(onSale ? (p.oldPrice as number) : p.price)} ILS`],
      ...(onSale ? [["g:sale_price", `${shekels(p.price)} ILS`] as [string, string]] : []),
      ["g:condition", "new"],
      ...(p.brand ? [["g:brand", p.brand] as [string, string]] : []),
      ["g:identifier_exists", "no"],
      ["g:product_type", [categoryNames.get(p.category), p.subcategory].filter(Boolean).join(" > ")],
      ...(p.weightKg > 0 ? [["g:shipping_weight", `${p.weightKg} kg`] as [string, string]] : []),
    ];
    return `    <item>\n${fields.filter(([, v]) => v).map(([k, v]) => `      <${k}>${xml(v)}</${k}>`).join("\n")}\n    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>מלטון מסחר וחומרי בנייה</title>
    <link>${origin}</link>
    <description>קטלוג המוצרים של מלטון. ${listed.length} מתוך ${products.length} מוצרים (מוצרים בלי מחיר או בלי תמונה לא נכללים).</description>
${items.join("\n")}
  </channel>
</rss>
`;
}

/** sitemap.xml for the public pages, categories and products. */
export function sitemapXml(products: Product[], categorySlugs: string[], origin = SITE_ORIGIN): string {
  const pages = ["/", "/catalog", "/about", "/contact", "/quote", "/terms", "/cancellation", "/privacy", "/accessibility"];
  const urls = [...pages, ...categorySlugs.map((s) => `/catalog/${s}`), ...products.map((p) => `/product/${p.slug}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${xml(origin + u)}</loc></url>`).join("\n")}
</urlset>
`;
}
