// Public store API. Mirrors src/mocks/public.ts against D1.
import { brandCounts, filterProducts, priceBounds, sortProducts, type CatalogFilters, type SortValue } from "@/lib/catalog-filters";
import { isIsraeliMobile, maskPhone, normalizePhone, quoteForZone } from "@/lib/checkout";
import { DEFAULT_SETTINGS } from "@/lib/settings-defaults";
import type { Product, ProductListResult, SaleUnit } from "@/types/catalog";
import type { Unloading } from "@/types/delivery";
import type { CreateOrderInput, CreateOrderResult, NeededWhen, Order, OrderItem, PublicOrder, StartPaymentResult } from "@/types/order";
import { NEEDED_WHEN_LABELS } from "@/types/order";
import type { PublicPaymentRequest } from "@/types/payment-request";

import { effectivePrice, stockStatus, toPublicCategories, toPublicProduct, type CatalogContext } from "../lib/catalog";
import type { Env } from "../lib/d1";
import { HttpError, json, newId, newToken, nowIso, readJson } from "../lib/http";
import type { Store } from "../lib/store";
import { notify } from "../lib/notify";
import { merchantFeedXml, sitemapXml } from "@/lib/seo";

import { currentCustomer } from "../lib/customer-auth";
import { beginPayment, getPayment, orderLines, paymentMatches, sumitConfigured, type SumitPayment } from "../lib/sumit";

export interface Ctx {
  request: Request;
  env: Env;
  store: Store;
  url: URL;
  params: Record<string, string>;
}

// ---------- Catalog ----------

export async function catalog(store: Store): Promise<{ ctx: CatalogContext; products: Product[] }> {
  const [categories, products, ranks] = await Promise.all([store.listCategories(), store.listActiveProducts(), store.productRanks()]);
  const ctx: CatalogContext = { categories, products, ranks };
  const now = new Date();
  return { ctx, products: products.map((p) => toPublicProduct(p, ctx, now)) };
}

export async function getSettings({ store }: Ctx) {
  return json(await store.getSettings());
}

export async function getCategories({ store }: Ctx) {
  const [{ ctx, products }, descriptions] = await Promise.all([catalog(store), store.categoryDescriptions()]);
  return json(toPublicCategories(ctx, descriptions, products));
}

const list = (v: string | null) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);
const num = (v: string | null) => (v !== null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const bool = (v: string | null) => v === "true" || v === "1";
const SORTS: SortValue[] = ["recommended", "price-asc", "price-desc", "new"];

export async function getProducts({ store, url }: Ctx) {
  const sp = url.searchParams;
  const { products } = await catalog(store);
  const min = num(sp.get("minPrice"));
  const max = num(sp.get("maxPrice"));
  const f: CatalogFilters = {
    q: sp.get("q") ?? "",
    sub: sp.get("sub") ?? "",
    brands: list(sp.get("brands")),
    units: list(sp.get("units")) as SaleUnit[],
    inStock: bool(sp.get("inStock")),
    israeliStandard: bool(sp.get("israeliStandard")),
    pickup: bool(sp.get("pickup")),
    ...(sp.get("category") ? { category: sp.get("category") as string } : {}),
    ...(min !== undefined ? { min } : {}),
    ...(max !== undefined ? { max } : {}),
  };
  const sortParam = sp.get("sort") as SortValue | null;
  const sorted = sortProducts(filterProducts(products, f), sortParam && SORTS.includes(sortParam) ? sortParam : "recommended");
  const unitCounts = new Map<SaleUnit, number>();
  for (const p of filterProducts(products, { ...f, units: [] })) unitCounts.set(p.saleUnit, (unitCounts.get(p.saleUnit) ?? 0) + 1);
  const limit = num(sp.get("limit"));
  const result: ProductListResult = {
    items: limit ? sorted.slice(0, limit) : sorted,
    total: sorted.length,
    facets: {
      brands: brandCounts(products, f),
      units: [...unitCounts.entries()].map(([unit, count]) => ({ unit, count })),
      priceRange: priceBounds(filterProducts(products, f, { ignorePrice: true })),
    },
  };
  return json(result);
}

export async function getProduct({ store, params }: Ctx) {
  const { products } = await catalog(store);
  return json(products.find((p) => p.slug === params["slug"]) ?? null);
}

export async function getSaleProducts({ store }: Ctx) {
  const [{ products }, ids, all] = await Promise.all([catalog(store), store.getSaleProductIds(), store.listActiveProducts()]);
  const slugs = new Set(all.filter((p) => ids.includes(p.id)).map((p) => p.seo.slug));
  return json(products.filter((p) => (slugs.has(p.slug) || p.oldPrice !== undefined) && p.stock !== "out"));
}

/** GET /api/products/featured — the home page "featured products", in the order chosen. */
export async function getFeaturedProducts({ store }: Ctx) {
  const [{ products }, ids, all] = await Promise.all([catalog(store), store.getFeaturedProductIds(), store.listActiveProducts()]);
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  return json(ids.map((id) => all.find((p) => p.id === id)?.seo.slug).map((slug) => (slug ? bySlug.get(slug) : undefined)).filter((p): p is Product => !!p));
}

// ---------- Product photos ----------

/** GET /media/:id — an uploaded product photo (ids are random and never reused, so cache forever). */
export async function getMedia({ store, params }: Ctx) {
  const row = await store.getImage(params["id"] ?? "");
  if (!row) return new Response("Not found", { status: 404 });
  const body = row.data instanceof ArrayBuffer ? row.data : new Uint8Array(row.data).buffer;
  return new Response(body, { headers: { "content-type": row.content_type, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}

// ---------- Search engines ----------

const xmlResponse = (body: string) =>
  new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });

/** GET /sitemap.xml */
export async function sitemap({ store, url }: Ctx) {
  const [{ ctx, products }, descriptions] = await Promise.all([catalog(store), store.categoryDescriptions()]);
  const cats = toPublicCategories(ctx, descriptions, products);
  return xmlResponse(sitemapXml(products, cats.map((c) => c.slug), url.origin));
}

/** GET /google-feed.xml — product feed for Google Merchant Center. */
export async function googleFeed({ store, url }: Ctx) {
  const { ctx, products } = await catalog(store);
  const names = new Map(ctx.categories.filter((c) => c.parentId === null).map((c) => [c.slug, c.name]));
  return xmlResponse(merchantFeedXml(products, names, url.origin));
}

export async function getRelatedProducts({ store, params }: Ctx) {
  const { products } = await catalog(store);
  const p = products.find((x) => x.slug === params["slug"]);
  return json(p ? p.related.map((s) => products.find((x) => x.slug === s)).filter((x): x is Product => !!x) : []);
}

// ---------- Delivery ----------

export async function getCities({ store }: Ctx) {
  const zones = await store.listZones();
  return json(zones.map((z) => ({ zoneId: z.id, zoneName: z.name, cities: z.cities })));
}

export async function getDeliveryQuote({ store, request }: Ctx) {
  const input = await readJson<{ city: string; subtotal: number; unloading: Unloading; weightKg?: number }>(request);
  const zone = (await store.listZones()).find((z) => z.cities.includes(input.city));
  const settings = await store.getSettings();
  const capacity = settings.truckCapacityKg ?? DEFAULT_SETTINGS.truckCapacityKg;
  return json(zone ? quoteForZone(zone, Number(input.subtotal) || 0, input.unloading === "crane" ? "crane" : "manual", Math.max(0, Number(input.weightKg) || 0), capacity) : null);
}

// ---------- Orders ----------

async function verifyTurnstile(env: Env, token: string | undefined, request: Request): Promise<void> {
  if (!env.TURNSTILE_SECRET) return;
  if (!token) throw new HttpError(400, "אימות האבטחה לא הושלם, נסו שוב");
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET);
  form.append("response", token);
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) form.append("remoteip", ip);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const out = (await res.json()) as { success?: boolean };
  if (!out.success) throw new HttpError(400, "אימות האבטחה נכשל, נסו שוב");
}

const clean = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function toPublicOrder(o: Order): PublicOrder {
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

export async function createOrder({ store, env, request, url }: Ctx) {
  const input = await readJson<CreateOrderInput>(request);
  await verifyTurnstile(env, input.turnstileToken, request);
  const c = input.customer ?? ({} as CreateOrderInput["customer"]);
  const customer = { name: clean(c.name, 100), phone: normalizePhone(clean(c.phone, 20)), email: clean(c.email, 255), taxId: clean(c.taxId, 9), company: clean(c.company, 100) };
  if (customer.name.length < 2) throw new HttpError(400, "נא למלא שם מלא");
  if (!isIsraeliMobile(customer.phone)) throw new HttpError(400, "מספר נייד לא תקין");
  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 100) throw new HttpError(400, "העגלה ריקה");

  // Prices always come from the catalog, never from the browser.
  const active = await store.listActiveProducts();
  const now = new Date();
  const items: OrderItem[] = input.items.map(({ slug, qty, note }) => {
    const p = active.find((x) => x.seo.slug === slug);
    if (!p) throw new HttpError(400, "מוצר לא קיים בקטלוג");
    if (stockStatus(p) === "out") throw new HttpError(409, `${p.name} אזל מהמלאי`);
    if (effectivePrice(p, now) <= 0) throw new HttpError(400, `${p.name}: מחיר לפי הצעה – נא לבקש הצעת מחיר`);
    const q = Math.max(p.minQty || 1, Math.min(100000, Math.floor(Number(qty) || 0)));
    const lineNote = p.cutToSize ? clean(note, 320) : "";
    return { slug, name: p.name, sku: p.sku, unitLabel: p.unitLabel, price: effectivePrice(p, now), qty: q, weightKg: p.weightKg, ...(lineNote ? { note: lineNote } : {}) };
  });
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const weightKg = items.reduce((s, i) => s + i.weightKg * i.qty, 0);

  const f = input.fulfilment ?? { method: "pickup" };
  // When the goods are needed (the store calls to coordinate); today/tomorrow get their date here.
  const when: NeededWhen = f.when && f.when in NEEDED_WHEN_LABELS ? f.when : "flexible";
  const dayKey = (offset: number) => new Date(Date.now() + offset * 86400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
  const neededDate = when === "today" ? dayKey(0) : when === "tomorrow" ? dayKey(1) : when === "date" && /^\d{4}-\d{2}-\d{2}$/.test(clean(f.date, 10)) ? clean(f.date, 10) : "";
  let fulfilment: Order["fulfilment"] = { method: "pickup", when, ...(neededDate ? { date: neededDate } : {}), ...(clean(f.notes, 500) ? { notes: clean(f.notes, 500) } : {}) };
  let delivery = 0;
  let crane = 0;
  if (f.method === "delivery") {
    const city = clean(f.city, 80);
    const zone = (await store.listZones()).find((z) => z.cities.includes(city));
    if (!zone) throw new HttpError(400, "אין משלוח לעיר שנבחרה");
    const unloading: Unloading = f.unloading === "crane" ? "crane" : "manual";
    const settings = await store.getSettings();
    const q = quoteForZone(zone, subtotal, unloading, weightKg, settings.truckCapacityKg ?? DEFAULT_SETTINGS.truckCapacityKg);
    if (q.belowMinimum) throw new HttpError(400, "ההזמנה מתחת למינימום לאזור");
    delivery = q.baseFee;
    crane = q.craneFee;
    fulfilment = { method: "delivery", city, address: clean(f.address, 200), notes: clean(f.notes, 500), when, ...(neededDate ? { date: neededDate } : {}), unloading, zoneId: zone.id };
  }

  const at = nowIso();
  const signedIn = await currentCustomer(request, store);
  const order = await store.insertOrder((number) => ({
    number,
    token: newToken(),
    createdAt: at,
    customer,
    fulfilment,
    items,
    totals: { subtotal, delivery, crane, total: subtotal + delivery + crane, weightKg },
    status: "pending_payment",
    history: [{ status: "pending_payment", at }],
    payment: { provider: "", reference: "" },
    source: "web",
  }), signedIn?.id ?? null);
  await notify(env, { kind: "order_created", order, origin: url.origin });
  const result: CreateOrderResult = { orderNumber: order.number, trackingToken: order.token, total: order.totals.total };
  return json(result);
}

/**
 * Starts the hosted payment for a web order. With SUMIT configured the customer is sent to
 * SUMIT's payment page; otherwise the order stays "pending_payment" and the store completes
 * payment by phone / payment request.
 */
export async function startCheckoutPayment({ store, env, params, url }: Ctx) {
  const order = await store.getOrder(params["number"] ?? "");
  if (!order) throw new HttpError(404, "ההזמנה לא נמצאה");
  if (order.status !== "pending_payment" || !sumitConfigured(env)) {
    const result: StartPaymentResult = { redirectUrl: null, paid: order.status !== "pending_payment" };
    return json(result);
  }
  const n = encodeURIComponent(order.number);
  const redirectUrl = await startSumit(env, {
    order,
    lines: orderLines(order),
    externalId: order.number,
    description: `הזמנה ${order.number} – מלטון`,
    successUrl: `${url.origin}/api/payments/sumit/return?order=${n}`,
    cancelUrl: `${url.origin}/checkout?payment=cancelled`,
  });
  const result: StartPaymentResult = { redirectUrl, paid: false };
  return json(result);
}

async function startSumit(env: Env, input: Parameters<typeof beginPayment>[1]): Promise<string> {
  try {
    return await beginPayment(env, input);
  } catch (e) {
    console.error("[sumit] begin failed", e);
    throw new HttpError(502, "לא הצלחנו לפתוח את דף התשלום. אפשר לנסות שוב או להתקשר אלינו.");
  }
}

/** The order after a verified SUMIT payment. */
function sumitPaidOrder(o: Order, p: SumitPayment): Order {
  const at = nowIso();
  return {
    ...o,
    status: o.status === "pending_payment" ? "paid" : o.status,
    payment: { provider: "SUMIT", reference: String(p.ID), paidAt: at, method: "gateway", last4: p.PaymentMethod?.CreditCard_LastDigits ?? "", approval: p.AuthNumber ?? "" },
    history: o.status === "pending_payment" ? [...o.history, { status: "paid", at, by: "SUMIT" }] : o.history,
  };
}

function redirectTo(location: string): Response {
  return new Response(null, { status: 302, headers: { location, "cache-control": "no-store" } });
}

/**
 * GET /api/payments/sumit/return?order=ML-1001[&pr=<token>]&OG-PaymentID=…
 * SUMIT sends the browser here after a successful payment. The payment is re-read from SUMIT
 * and must be valid, carry our reference and cover the amount before anything is marked paid.
 */
export async function sumitReturn({ store, env, url }: Ctx) {
  const sp = url.searchParams;
  const order = await store.getOrder(sp.get("order") ?? "");
  const prToken = sp.get("pr");
  const request = prToken ? await store.getPaymentRequestByToken(prToken) : null;
  if (!order || (prToken && (!request || request.orderNumber !== order.number))) return redirectTo("/track");

  const done = request ? `/pay/${encodeURIComponent(request.token)}/return` : `/order/success/${encodeURIComponent(order.number)}`;
  const failed = request ? `/pay/${encodeURIComponent(request.token)}?payment=failed` : `/checkout?payment=failed`;
  const alreadyPaid = request ? request.status === "paid" : order.status !== "pending_payment" && order.status !== "cancelled";
  if (alreadyPaid) return redirectTo(done);

  const paymentId = Number(sp.get("OG-PaymentID"));
  if (!Number.isInteger(paymentId) || paymentId <= 0 || !sumitConfigured(env)) return redirectTo(failed);
  let p: SumitPayment;
  try {
    p = await getPayment(env, paymentId);
  } catch (e) {
    console.error("[sumit] verify failed", e);
    return redirectTo(failed);
  }
  const externalId = request ? requestExternalId(order.number, request.token) : order.number;
  const amount = request ? request.amount : order.totals.total;
  if (!paymentMatches(p, externalId, amount)) {
    console.error("[sumit] payment mismatch", JSON.stringify({ order: order.number, paymentId, valid: p.ValidPayment, ext: p.ExternalIdentifier, amount: p.Amount }));
    return redirectTo(failed);
  }

  const paid = sumitPaidOrder(order, p);
  const at = nowIso();
  await store.commit(
    store.putOrder(paid),
    ...(request
      ? [store.putPaymentRequest({ ...request, status: "paid", paidAt: at, paidDetails: { method: "gateway", reference: String(p.ID), last4: paid.payment.last4 ?? "", approval: paid.payment.approval ?? "" } })]
      : []),
  );
  if (order.status === "pending_payment") await notify(env, { kind: "order_status", order: paid, origin: url.origin });
  return redirectTo(done);
}

/** Each payment request gets its own SUMIT reference so one payment can't settle another request. */
const requestExternalId = (orderNumber: string, token: string) => `${orderNumber}/${token.slice(0, 10)}`;

export async function getOrderConfirmation({ store, params }: Ctx) {
  const o = await store.getOrder(params["number"] ?? "");
  return json(o ? { number: o.number, token: o.token, total: o.totals.total } : null);
}

export async function trackOrder({ store, params }: Ctx) {
  const o = await store.getOrderByToken(params["token"] ?? "");
  return json(o ? toPublicOrder(o) : null);
}

export async function findOrder({ store, request }: Ctx) {
  const { number, phone } = await readJson<{ number: string; phone: string }>(request);
  const n = clean(number, 20).toUpperCase().replace(/^(\d)/, "ML-$1");
  const o = await store.findOrderByPhone(n, normalizePhone(clean(phone, 20)));
  return json(o ? { token: o.token } : null);
}

// ---------- Forms ----------

export async function createQuoteRequest({ store, env, request, url }: Ctx) {
  const input = await readJson<{ name: string; phone: string; email: string; company: string; site: string; date: string; items: string; turnstileToken?: string }>(request);
  await verifyTurnstile(env, input.turnstileToken, request);
  if (clean(input.name).length < 2 || !clean(input.phone)) throw new HttpError(400, "נא למלא שם וטלפון");
  const id = newId("q");
  await store.commit(
    store.putQuote({
      id,
      createdAt: nowIso(),
      name: clean(input.name, 100),
      phone: normalizePhone(clean(input.phone, 20)),
      email: clean(input.email, 255),
      company: clean(input.company, 100),
      site: clean(input.site, 200),
      date: clean(input.date, 10),
      items: clean(input.items, 5000),
      status: "new",
      notes: "",
      orderNumber: null,
    }),
  );
  await notify(env, { kind: "quote", name: clean(input.name), origin: url.origin });
  return json({ id });
}

export async function sendMessage({ store, env, request, url }: Ctx) {
  const input = await readJson<{ kind: "contact" | "accessibility"; name: string; phone: string; email: string; message: string; turnstileToken?: string }>(request);
  await verifyTurnstile(env, input.turnstileToken, request);
  if (!clean(input.message)) throw new HttpError(400, "נא לכתוב הודעה");
  await store.commit(
    store.putMessage({ kind: input.kind === "accessibility" ? "accessibility" : "contact", name: clean(input.name, 100), phone: clean(input.phone, 20), email: clean(input.email, 255), message: clean(input.message, 5000) }),
  );
  await notify(env, { kind: "message", name: clean(input.name), origin: url.origin });
  return json({ ok: true });
}

// ---------- Payment requests (public) ----------

export async function getPaymentRequest({ store, params }: Ctx) {
  await store.expirePaymentRequests();
  let r = await store.getPaymentRequestByToken(params["token"] ?? "");
  if (!r) return json(null);
  if (r.status === "sent") {
    r = { ...r, status: "opened", openedAt: nowIso() };
    await store.commit(store.putPaymentRequest(r));
  }
  const order = await store.getOrder(r.orderNumber);
  const out: PublicPaymentRequest = {
    token: r.token,
    orderNumber: r.orderNumber,
    customerFirstName: r.customerName.split(" ")[0] ?? "",
    items: order?.items ?? [],
    fulfilment: order
      ? { method: order.fulfilment.method, ...(order.fulfilment.city ? { city: order.fulfilment.city } : {}), ...(order.fulfilment.address ? { address: order.fulfilment.address } : {}), ...(order.fulfilment.date ? { date: order.fulfilment.date } : {}) }
      : { method: "pickup" },
    amount: r.amount,
    note: r.note,
    expiresAt: r.expiresAt,
    mode: r.mode,
    status: r.status,
    trackingToken: order?.token ?? "",
  };
  return json(out);
}

export async function startPayment({ store, env, params, url }: Ctx) {
  await store.expirePaymentRequests();
  const r = await store.getPaymentRequestByToken(params["token"] ?? "");
  if (!r || (r.status !== "sent" && r.status !== "opened")) throw new HttpError(409, "דרישת התשלום אינה פעילה");
  if (r.mode === "external_link" && /^https:\/\//.test(r.externalUrl)) return json({ redirectUrl: r.externalUrl });
  const order = r.mode === "gateway" && sumitConfigured(env) ? await store.getOrder(r.orderNumber) : null;
  if (!order) throw new HttpError(503, "התשלום אונליין עדיין לא זמין. נציג יחזור אליך להשלמת התשלום בטלפון.");
  const redirectUrl = await startSumit(env, {
    order,
    lines: [{ name: r.note ? `תשלום עבור הזמנה ${order.number} – ${r.note}`.slice(0, 200) : `תשלום עבור הזמנה ${order.number}`, unitPrice: r.amount, qty: 1 }],
    externalId: requestExternalId(order.number, r.token),
    description: `הזמנה ${order.number} – מלטון`,
    successUrl: `${url.origin}/api/payments/sumit/return?order=${encodeURIComponent(order.number)}&pr=${encodeURIComponent(r.token)}`,
    cancelUrl: `${url.origin}/pay/${encodeURIComponent(r.token)}`,
  });
  return json({ redirectUrl });
}

export async function getPaymentStatus({ store, params }: Ctx) {
  await store.expirePaymentRequests();
  const r = await store.getPaymentRequestByToken(params["token"] ?? "");
  if (!r) return json(null);
  const order = await store.getOrder(r.orderNumber);
  return json({ status: r.status, trackingToken: order?.token ?? "" });
}

export async function requestCallback({ store, env, params, url }: Ctx) {
  const r = await store.getPaymentRequestByToken(params["token"] ?? "");
  if (!r) throw new HttpError(404, "דרישת התשלום לא נמצאה");
  await store.commit(store.putPaymentRequest({ ...r, callbackRequestedAt: nowIso() }));
  await notify(env, { kind: "callback", orderNumber: r.orderNumber, name: r.customerName, origin: url.origin });
  return json({ ok: true });
}
