import type { AdminCalculator, AdminCategory, AdminProduct } from "@/types/admin";
import type { Calculator } from "@/types/catalog";
import type { Order, OrderItem } from "@/types/order";

import { categories as storeCategories, products as storeProducts } from "./catalog";
import type { MockDb } from "./db";
import { mockDeliveryZones } from "./delivery-zones";
import { heroImageUrl } from "./images";
import { DEFAULT_SETTINGS } from "@/lib/settings-defaults";

function subId(categorySlug: string, index: number) {
  return `${categorySlug}--${index + 1}`;
}

function toAdminCalc(c: Calculator | undefined): AdminCalculator {
  return c ?? { kind: "none" };
}

function item(slug: string, qty: number): OrderItem {
  const p = storeProducts.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown product ${slug}`);
  return { slug, name: p.name, sku: p.sku, unitLabel: p.unitLabel, price: p.price, qty, weightKg: p.weightKg };
}

function totalsFor(items: OrderItem[], delivery: number, crane: number) {
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const weightKg = items.reduce((s, i) => s + i.weightKg * i.qty, 0);
  return { subtotal, delivery, crane, total: subtotal + delivery + crane, weightKg };
}

function seedOrders(now: Date): Order[] {
  const ago = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();
  const a = [item("nesher-portland-cement-25kg", 40), item("sand-washed-bigbag", 2), item("concrete-block-pallet-20", 3)];
  const b = [item("gypsum-board-standard", 24), item("metal-stud-70", 30), item("drywall-screws-1000", 2)];
  const c = [item("tambour-supercryl-18l", 3), item("paint-roller-set", 2)];
  const d = [item("carmit-tile-adhesive-25kg", 12), item("porcelain-tile-60x60", 30), item("grout-gray-5kg", 4)];
  return [
    {
      number: "ML-100244",
      token: "demo-track-100244",
      createdAt: ago(0.5),
      customer: { name: "דוד פרץ", phone: "0546667788", email: "david@example.co.il", taxId: "", company: "פרץ שיפוצים" },
      fulfilment: { method: "delivery", city: "רמלה", address: "הרצל 15", notes: "", date: "", unloading: "manual", zoneId: "center" },
      items: d,
      totals: totalsFor(d, 25000, 0),
      status: "pending_payment",
      history: [{ status: "pending_payment", at: ago(0.5), by: "רוני" }],
      payment: { provider: "", reference: "" },
      source: "manual",
    },
    {
      number: "ML-100243",
      token: "demo-track-100243",
      createdAt: ago(1),
      customer: { name: "מוחמד חיר", phone: "0531112233", email: "m.kheir@example.co.il", taxId: "", company: "" },
      fulfilment: { method: "delivery", city: "נתניה", address: "שדרות בנימין 40", notes: "", date: "", unloading: "manual", zoneId: "sharon" },
      items: c,
      totals: totalsFor(c, 29000, 0),
      status: "paid",
      history: [{ status: "paid", at: ago(1) }],
      payment: { provider: "mock", reference: "MOCK-7795", paidAt: ago(1) },
      source: "web",
    },
    {
      number: "ML-100242",
      token: "demo-track-100242",
      createdAt: ago(5),
      customer: { name: "רונית אברהם", phone: "0507654321", email: "ronit@example.co.il", taxId: "", company: "" },
      fulfilment: { method: "pickup" },
      items: b,
      totals: totalsFor(b, 0, 0),
      status: "picking",
      history: [
        { status: "paid", at: ago(5) },
        { status: "seen", at: ago(4), by: "דנה" },
        { status: "picking", at: ago(2), by: "אבי" },
      ],
      payment: { provider: "mock", reference: "MOCK-7790", paidAt: ago(5) },
      source: "web",
    },
    {
      number: "ML-100241",
      token: "demo-track-100241",
      createdAt: ago(30),
      customer: { name: "יוסי כהן", phone: "0521234567", email: "yossi@example.co.il", taxId: "", company: "כהן בנייה בע״מ" },
      fulfilment: { method: "delivery", city: "רחובות", address: "הרצל 120", notes: "כניסה מהחניה האחורית", date: "", unloading: "crane", zoneId: "center" },
      items: a,
      totals: totalsFor(a, 25000, 35000),
      status: "out_for_delivery",
      history: [
        { status: "paid", at: ago(30) },
        { status: "seen", at: ago(29), by: "דנה" },
        { status: "picking", at: ago(26), by: "אבי" },
        { status: "ready", at: ago(22), by: "אבי" },
        { status: "out_for_delivery", at: ago(1), by: "אבי" },
      ],
      driver: { name: "משה לוי", phone: "0549876543" },
      payment: { provider: "mock", reference: "MOCK-7781", paidAt: ago(30) },
      source: "web",
    },
  ];
}

export function createSeed(now: Date): MockDb {
  const iso = now.toISOString();
  const categories: AdminCategory[] = [];
  storeCategories.forEach((c, i) => {
    categories.push({ id: c.slug, name: c.name, slug: c.slug, image: c.image, parentId: null, order: i, visible: true });
    c.subcategories.forEach((s, j) => {
      categories.push({ id: subId(c.slug, j), name: s, slug: `${c.slug}-${j + 1}`, image: null, parentId: c.slug, order: j, visible: true });
    });
  });

  const products: AdminProduct[] = storeProducts.map((p, i) => {
    const cat = storeCategories.find((c) => c.slug === p.category);
    const subIndex = cat ? cat.subcategories.indexOf(p.subcategory) : -1;
    const stockQty = p.stock === "out" ? 0 : p.stock === "low" ? 6 : 40 + ((i * 53) % 260);
    const specs = [
      { key: "משקל", value: p.specs.weight },
      { key: "מידות", value: p.specs.dimensions },
      { key: "תקן", value: p.specs.standard },
      { key: "חומר", value: p.specs.material },
      { key: "כיסוי", value: p.specs.coverage },
    ].filter((s) => s.value !== "—");
    return {
      id: p.slug,
      name: p.name,
      sku: p.sku,
      brand: p.brand,
      categoryId: p.category,
      subcategoryId: subIndex >= 0 ? subId(p.category, subIndex) : null,
      descriptionHtml: `<p>${p.description}</p>`,
      images: [...p.images],
      price: p.oldPrice ?? p.price,
      salePrice: p.oldPrice ? p.price : null,
      saleStart: null,
      saleEnd: null,
      contractorPrice: null,
      unit: p.saleUnit,
      unitLabel: p.unitLabel,
      minQty: 1,
      step: 1,
      stockQty,
      lowStockThreshold: 10,
      allowBackorder: false,
      weightKg: p.weightKg,
      requiresCrane: p.weightKg >= 500,
      pickup: p.pickup,
      specs,
      israeliStandard: p.israeliStandard,
      calculator: toAdminCalc(p.calculator),
      relatedIds: [...p.related],
      seo: { slug: p.slug, title: `${p.name} | מלטון`, description: p.description },
      status: "active",
      createdAt: iso,
      updatedAt: iso,
    };
  });

  return {
    version: 2,
    orders: seedOrders(now),
    paymentRequests: [],
    products,
    categories,
    banners: [
      { id: "banner-1", image: heroImageUrl, title: "כל חומרי הבנייה — עד אליך לאתר", subtitle: "מלט, בלוקים, ברזל, גבס ואיטום ממותגים מובילים.", buttonText: "לקטלוג", buttonLink: "/catalog", start: "", end: "", order: 0, active: true },
    ],
    saleProductIds: storeProducts.filter((p) => p.oldPrice).map((p) => p.slug),
    zones: mockDeliveryZones.map((z) => ({ ...z, cities: [...z.cities], days: [...z.days] })),
    quotes: [
      { id: "q-1", createdAt: iso, name: "אלי מזרחי", phone: "0524445566", email: "eli@mizrahi-build.co.il", company: "מזרחי קבלנות", site: "מודיעין, מגרש 214", date: "", items: "300 בלוקי 20\n40 שקי מלט 25 ק״ג\n3 באלות חול\n20 מוטות ברזל 12", status: "new", notes: "", orderNumber: null },
      { id: "q-2", createdAt: iso, name: "שרית לוי", phone: "0548889900", email: "sarit@example.co.il", company: "", site: "הוד השרון", date: "", items: "לוחות גבס ירוקים ל־2 חדרי רחצה, פרופילים וברגים", status: "in_progress", notes: "ביקשה גם הצעה לאיטום", orderNumber: null },
      { id: "q-3", createdAt: iso, name: "נועם בן דוד", phone: "0501239876", email: "noam@example.co.il", company: "בן דוד שיפוצים", site: "חולון", date: "", items: "80 מ״ר פורצלן 60×60 + דבק ורובה", status: "sent", notes: "נשלחה הצעה ב־₪9,850", orderNumber: null },
    ],
    users: [
      { id: "u-admin", name: "מנהל החנות", email: "admin@example.com", role: "admin", active: true, invited: false },
      { id: "u-staff", name: "אבי המחסנאי", email: "worker@example.com", role: "staff", active: true, invited: false },
    ],
    settings: structuredClone(DEFAULT_SETTINGS),
    audit: [],
    messages: [],
  };
}
