/** Mock implementations of the public API (mock mode only). Money in agorot. */
import { brandCounts, filterProducts, priceBounds, sortProducts, type CatalogFilters } from "@/lib/catalog-filters";
import { isIsraeliMobile, maskPhone, normalizePhone, quoteForZone } from "@/lib/checkout";
import { DEFAULT_SETTINGS } from "@/lib/settings-defaults";
import type { Category, Product, ProductListResult, ProductQuery, SaleUnit } from "@/types/catalog";
import type { DeliveryQuote, Unloading } from "@/types/delivery";
import type { CreateOrderInput, CreateOrderResult, Order, OrderStatus, PublicOrder, StartPaymentResult } from "@/types/order";
import type { PublicPaymentRequest } from "@/types/payment-request";
import type { StoreSettings } from "@/types/settings";

import { categories, products } from "./catalog";
import { commit, db, mockId, mockToken, type MockDb } from "./db";
import { delay, MockHttpError } from "./delay";

// ---------- Catalog (static) ----------

export async function getSettings(): Promise<StoreSettings> {
  return delay(db().settings, 0);
}

export async function getCategories(): Promise<Category[]> {
  return delay(categories, 60);
}

export async function getProducts(q: ProductQuery): Promise<ProductListResult> {
  const f: CatalogFilters = {
    q: q.q ?? "",
    sub: q.sub ?? "",
    brands: q.brands ?? [],
    units: q.units ?? [],
    inStock: q.inStock ?? false,
    israeliStandard: q.israeliStandard ?? false,
    pickup: q.pickup ?? false,
    ...(q.category ? { category: q.category } : {}),
    ...(q.minPrice !== undefined ? { min: q.minPrice } : {}),
    ...(q.maxPrice !== undefined ? { max: q.maxPrice } : {}),
  };
  const all = sortProducts(filterProducts(products, f), q.sort ?? "recommended");
  const unitCounts = new Map<SaleUnit, number>();
  for (const p of filterProducts(products, { ...f, units: [] })) unitCounts.set(p.saleUnit, (unitCounts.get(p.saleUnit) ?? 0) + 1);
  return delay({
    items: q.limit ? all.slice(0, q.limit) : all,
    total: all.length,
    facets: {
      brands: brandCounts(products, f),
      units: [...unitCounts.entries()].map(([unit, count]) => ({ unit, count })),
      priceRange: priceBounds(filterProducts(products, f, { ignorePrice: true })),
    },
  }, 80);
}

export async function getProduct(slug: string): Promise<Product | null> {
  return delay(products.find((p) => p.slug === slug) ?? null, 60);
}

export async function getSaleProducts(): Promise<Product[]> {
  return delay(products.filter((p) => p.oldPrice !== undefined && p.stock !== "out"), 60);
}

export async function getRelatedProducts(slug: string): Promise<Product[]> {
  const p = products.find((x) => x.slug === slug);
  if (!p) return [];
  return delay(p.related.map((s) => products.find((x) => x.slug === s)).filter((x): x is Product => !!x), 60);
}

// ---------- Delivery ----------

export async function getCities(): Promise<{ zoneId: string; zoneName: string; cities: string[] }[]> {
  return delay(db().zones.map((z) => ({ zoneId: z.id, zoneName: z.name, cities: z.cities })), 40);
}

export async function getDeliveryQuote(input: { city: string; subtotal: number; unloading: Unloading; weightKg?: number }): Promise<DeliveryQuote | null> {
  const zone = db().zones.find((z) => z.cities.includes(input.city));
  return delay(zone ? quoteForZone(zone, input.subtotal, input.unloading, input.weightKg ?? 0, DEFAULT_SETTINGS.truckCapacityKg) : null, 60);
}

// ---------- Orders ----------

function toPublic(o: Order): PublicOrder {
  return {
    number: o.number,
    token: o.token,
    createdAt: o.createdAt,
    customerFirstName: o.customer.name.split(" ")[0] ?? "",
    maskedPhone: maskPhone(o.customer.phone),
    fulfilment: o.fulfilment,
    items: o.items,
    totals: o.totals,
    status: o.status,
    history: o.history,
    ...(o.driver ? { driver: o.driver } : {}),
  };
}

export function nextOrderNumber(d: MockDb): string {
  const max = d.orders.reduce((m, o) => Math.max(m, Number(o.number.replace(/\D/g, "")) || 0), 100240);
  return `ML-${max + 1}`;
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  if (!isIsraeliMobile(input.customer.phone)) throw new MockHttpError(400, "מספר נייד לא תקין");
  // Prices always come from the catalog, never from the browser.
  const items = input.items.map(({ slug, qty }) => {
    const p = products.find((x) => x.slug === slug);
    if (!p) throw new MockHttpError(400, "מוצר לא קיים בקטלוג");
    if (p.stock === "out") throw new MockHttpError(409, `${p.name} אזל מהמלאי`);
    return { slug, name: p.name, sku: p.sku, unitLabel: p.unitLabel, price: p.price, qty: Math.max(1, Math.floor(qty)), weightKg: p.weightKg };
  });
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const weightKg = items.reduce((s, i) => s + i.weightKg * i.qty, 0);
  let delivery = 0;
  let crane = 0;
  if (input.fulfilment.method === "delivery") {
    const zone = db().zones.find((z) => z.cities.includes(input.fulfilment.city ?? ""));
    if (!zone) throw new MockHttpError(400, "אין משלוח לעיר שנבחרה");
    const q = quoteForZone(zone, subtotal, input.fulfilment.unloading ?? "manual", weightKg, DEFAULT_SETTINGS.truckCapacityKg);
    if (q.belowMinimum) throw new MockHttpError(400, "ההזמנה מתחת למינימום לאזור");
    delivery = q.baseFee;
    crane = q.craneFee;
  }
  const now = new Date().toISOString();
  let created: Order | null = null;
  commit((d) => {
    created = {
      number: nextOrderNumber(d),
      token: mockToken(),
      createdAt: now,
      customer: { ...input.customer, phone: normalizePhone(input.customer.phone) },
      fulfilment: input.fulfilment,
      items,
      totals: { subtotal, delivery, crane, total: subtotal + delivery + crane, weightKg },
      status: "pending_payment",
      history: [{ status: "pending_payment", at: now }],
      payment: { provider: "", reference: "" },
      source: "web",
    };
    return { ...d, orders: [created, ...d.orders] };
  });
  const o = created as unknown as Order;
  return delay({ orderNumber: o.number, trackingToken: o.token, total: o.totals.total }, 200);
}

function markOrderPaidInDb(number: string, provider: string, reference: string, extra: Partial<Order["payment"]> = {}) {
  const at = new Date().toISOString();
  commit((d) => ({
    ...d,
    orders: d.orders.map((o) =>
      o.number === number && o.status === "pending_payment"
        ? { ...o, status: "paid" as OrderStatus, payment: { ...o.payment, provider, reference, paidAt: at, ...extra }, history: [...o.history, { status: "paid" as OrderStatus, at }] }
        : o,
    ),
  }));
}

/** Mock of the hosted payment page round-trip: waits 1.5s and marks the order paid. */
export async function startCheckoutPayment(orderNumber: string): Promise<StartPaymentResult> {
  await delay(null, 1500);
  markOrderPaidInDb(orderNumber, "mock", `MOCK-${orderNumber.replace(/\D/g, "")}`);
  return { redirectUrl: null, paid: true };
}

export async function getOrderConfirmation(orderNumber: string): Promise<{ number: string; token: string; total: number } | null> {
  const o = db().orders.find((x) => x.number === orderNumber);
  return delay(o ? { number: o.number, token: o.token, total: o.totals.total } : null, 60);
}

export async function trackOrder(token: string): Promise<PublicOrder | null> {
  const o = db().orders.find((x) => x.token === token);
  return delay(o ? toPublic(o) : null, 80);
}

export async function findOrder(number: string, phone: string): Promise<{ token: string } | null> {
  const n = number.trim().toUpperCase().replace(/^(\d)/, "ML-$1");
  const p = normalizePhone(phone);
  const o = db().orders.find((x) => x.number === n && normalizePhone(x.customer.phone) === p);
  return delay(o ? { token: o.token } : null, 200);
}

// ---------- Forms ----------

export async function createQuoteRequest(input: { name: string; phone: string; email: string; company: string; site: string; date: string; items: string }): Promise<{ id: string }> {
  const id = mockId("q");
  commit((d) => ({ ...d, quotes: [{ id, createdAt: new Date().toISOString(), ...input, status: "new", notes: "", orderNumber: null }, ...d.quotes] }));
  return delay({ id }, 300);
}

export async function sendMessage(input: { kind: "contact" | "accessibility"; name: string; phone: string; email: string; message: string }): Promise<{ ok: true }> {
  commit((d) => ({ ...d, messages: [{ id: mockId("m"), at: new Date().toISOString(), ...input }, ...d.messages] }));
  return delay({ ok: true as const }, 300);
}

// ---------- Payment requests (public) ----------

function refreshExpiry(d: MockDb): MockDb {
  const now = Date.now();
  let changed = false;
  const paymentRequests = d.paymentRequests.map((r) => {
    if ((r.status === "sent" || r.status === "opened") && new Date(r.expiresAt).getTime() < now) {
      changed = true;
      return { ...r, status: "expired" as const };
    }
    return r;
  });
  return changed ? { ...d, paymentRequests } : d;
}

export async function getPaymentRequest(token: string): Promise<PublicPaymentRequest | null> {
  let d = commit(refreshExpiry);
  const r = d.paymentRequests.find((x) => x.token === token);
  if (!r) return delay(null, 80);
  if (r.status === "sent") {
    d = commit((x) => ({ ...x, paymentRequests: x.paymentRequests.map((p) => (p.id === r.id ? { ...p, status: "opened", openedAt: new Date().toISOString() } : p)) }));
  }
  const fresh = d.paymentRequests.find((x) => x.token === token)!;
  const order = d.orders.find((o) => o.number === r.orderNumber);
  return delay({
    token: fresh.token,
    orderNumber: fresh.orderNumber,
    customerFirstName: fresh.customerName.split(" ")[0] ?? "",
    items: order?.items ?? [],
    fulfilment: order ? { method: order.fulfilment.method, ...(order.fulfilment.city ? { city: order.fulfilment.city } : {}), ...(order.fulfilment.address ? { address: order.fulfilment.address } : {}), ...(order.fulfilment.date ? { date: order.fulfilment.date } : {}) } : { method: "pickup" },
    amount: fresh.amount,
    note: fresh.note,
    expiresAt: fresh.expiresAt,
    mode: fresh.mode,
    status: fresh.status,
    trackingToken: order?.token ?? "",
  }, 80);
}

/**
 * Mock of starting a hosted payment: returns the return-page URL as the "redirect". The
 * mock gateway marks the request paid a moment later, as a webhook would.
 */
export async function startPayment(token: string): Promise<{ redirectUrl: string }> {
  const r = db().paymentRequests.find((x) => x.token === token);
  if (!r || (r.status !== "sent" && r.status !== "opened")) throw new MockHttpError(409, "דרישת התשלום אינה פעילה");
  if (r.mode === "external_link" && r.externalUrl) return { redirectUrl: r.externalUrl };
  setTimeout(() => {
    const at = new Date().toISOString();
    commit((d) => ({ ...d, paymentRequests: d.paymentRequests.map((p) => (p.token === token ? { ...p, status: "paid", paidAt: at, paidDetails: { reference: `MOCK-${token.slice(0, 6)}`, last4: "4242", approval: "0012345", method: "gateway" } } : p)) }));
    const req = db().paymentRequests.find((p) => p.token === token);
    if (req) markOrderPaidInDb(req.orderNumber, "mock", `MOCK-${token.slice(0, 6)}`);
  }, 2500);
  return delay({ redirectUrl: `/pay/${token}/return` }, 600);
}

export async function getPaymentStatus(token: string): Promise<{ status: PublicPaymentRequest["status"]; trackingToken: string } | null> {
  const r = commit(refreshExpiry).paymentRequests.find((x) => x.token === token);
  if (!r) return null;
  const order = db().orders.find((o) => o.number === r.orderNumber);
  return delay({ status: r.status, trackingToken: order?.token ?? "" }, 100);
}

export async function requestCallback(token: string): Promise<{ ok: true }> {
  commit((d) => ({ ...d, paymentRequests: d.paymentRequests.map((p) => (p.token === token ? { ...p, callbackRequestedAt: new Date().toISOString() } : p)) }));
  return delay({ ok: true as const }, 300);
}

// ---------- Dev tools ----------

export async function simulateOrderStatus(token: string, status: OrderStatus): Promise<void> {
  const at = new Date().toISOString();
  commit((d) => ({
    ...d,
    orders: d.orders.map((o) =>
      o.token === token
        ? {
            ...o,
            status,
            history: [...o.history, { status, at, by: "סימולציה" }],
            ...(status === "out_for_delivery" && !o.driver ? { driver: { name: "משה לוי", phone: "0549876543" } } : {}),
          }
        : o,
    ),
  }));
}
