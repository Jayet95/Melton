import { describe, expect, it } from "vitest";

import { feedSkipReason, merchantFeedXml, productJsonLd, sitemapXml } from "@/lib/seo";
import type { Product } from "@/types/catalog";

const p = (over: Partial<Product>): Product =>
  ({
    slug: "mesh-6",
    name: "רשת ברזל 6 מ״מ",
    brand: "",
    sku: "M6",
    category: "steel-mesh",
    subcategory: "רשתות",
    price: 12000,
    saleUnit: "unit",
    unitLabel: "יחידה",
    stock: "in",
    weightKg: 20,
    description: "רשת & ברזל",
    images: ["/images/mesh.jpg"],
    ...over,
  }) as Product;

describe("Google data", () => {
  it("lists only products with a price and a real image", () => {
    expect(feedSkipReason(p({}))).toBeNull();
    expect(feedSkipReason(p({ price: 0 }))).toMatch(/מחיר/);
    expect(feedSkipReason(p({ images: ["/placeholder-product.svg"] }))).toMatch(/תמונה/);
    const feed = merchantFeedXml([p({}), p({ slug: "x", price: 0 })], new Map([["steel-mesh", "ברזל ורשתות"]]), "https://shop.example");
    expect(feed.match(/<item>/g)).toHaveLength(1);
    expect(feed).toContain("<g:price>120.00 ILS</g:price>");
    expect(feed).toContain("<g:image_link>https://shop.example/images/mesh.jpg</g:image_link>");
    expect(feed).toContain("<g:product_type>ברזל ורשתות &gt; רשתות</g:product_type>");
    expect(feed).toContain("רשת &amp; ברזל");
  });

  it("adds an offer to the JSON-LD only when there is a price", () => {
    expect(productJsonLd(p({}))["offers"]).toMatchObject({ price: "120.00", priceCurrency: "ILS" });
    expect(productJsonLd(p({ price: 0 }))["offers"]).toBeUndefined();
  });

  it("builds the sitemap", () => {
    const xml = sitemapXml([p({})], ["steel-mesh"], "https://shop.example");
    expect(xml).toContain("<loc>https://shop.example/product/mesh-6</loc>");
    expect(xml).toContain("<loc>https://shop.example/catalog/steel-mesh</loc>");
  });
});
