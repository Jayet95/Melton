/**
 * Mock implementations of the admin API (mock mode only). The real Worker enforces the
 * same permission rules server-side; this mock mirrors them so the UI behaves the same.
 */
import { can, type Permission } from "@/lib/admin/permissions";
import { applyPercent } from "@/lib/admin/product-schema";
import { normalizePhone } from "@/lib/checkout";
import { STATUS_LABELS } from "@/lib/order-status";
import type { AdminCategory, AdminMe, AdminProduct, AdminUser, AuditEntry, Banner, ProductStatus, QuoteRequest, Role } from "@/types/admin";
import { PRODUCT_STATUS_LABELS } from "@/types/admin";
import type { DeliveryZone } from "@/types/delivery";
import type { Order, OrderCustomer, OrderFulfilment, OrderItem, OrderStatus } from "@/types/order";
import type { CreatePaymentRequestInput, ManualPaymentMethod, PaymentRequest, PaymentRequestStatus } from "@/types/payment-request";
import { MANUAL_PAYMENT_LABELS } from "@/types/payment-request";
import type { StoreSettings } from "@/types/settings";

import { commit, db, mockId, mockToken, type MockDb } from "./db";
import { delay, MockHttpError } from "./delay";
import { nextOrderNumber } from "./public";

// ---------- Identity ----------

export const MOCK_ROLE_KEY = "melton-mock-role";

/** Mock of GET /api/admin/me. In dev the role can be switched to preview the staff view. */
export async function getMe(): Promise<AdminMe> {
  const stored = typeof window !== "undefined" ? window.localStorage.getItem(MOCK_ROLE_KEY) : null;
  if (stored === "none") throw new MockHttpError(403, "אין לך הרשאה");
  const role: Role = stored === "staff" ? "staff" : "admin";
  return delay(role === "admin" ? { email: "admin@example.com", role, name: "מנהל החנות" } : { email: "worker@example.com", role, name: "אבי המחסנאי" }, 50);
}

async function me(permission: Permission): Promise<AdminMe & { name: string }> {
  const m = await getMe();
  if (!can(m.role, permission)) throw new MockHttpError(403, "אין לך הרשאה לפעולה זו");
  return { ...m, name: m.name ?? m.email };
}

function withAudit(d: MockDb, by: string, entry: Omit<AuditEntry, "id" | "at" | "by">): MockDb {
  return { ...d, audit: [{ ...entry, by, id: mockId("a"), at: new Date().toISOString() }, ...d.audit].slice(0, 1000) };
}

const now = () => new Date().toISOString();

// ---------- Products ----------

export async function listProducts(): Promise<AdminProduct[]> {
  await me("products.view");
  return delay(db().products, 80);
}

export async function getProduct(id: string): Promise<AdminProduct | null> {
  await me("products.view");
  return delay(db().products.find((p) => p.id === id) ?? null, 60);
}

const FIELD_LABELS: Partial<Record<keyof AdminProduct, string>> = {
  name: "שם", sku: "מק״ט", brand: "מותג", categoryId: "קטגוריה", price: "מחיר", salePrice: "מחיר מבצע", contractorPrice: "מחיר קבלן",
  unit: "יחידה", unitLabel: "תיאור יחידה", stockQty: "מלאי", lowStockThreshold: "סף מלאי נמוך", status: "סטטוס", weightKg: "משקל", images: "תמונות", descriptionHtml: "תיאור",
};
const money = (v: unknown) => (typeof v === "number" ? `₪${(v / 100).toFixed(2)}` : "—");

function diffProduct(a: AdminProduct, b: AdminProduct): AuditEntry["changes"] {
  const out: AuditEntry["changes"] = [];
  for (const [field, label] of Object.entries(FIELD_LABELS) as [keyof AdminProduct, string][]) {
    if (JSON.stringify(a[field]) === JSON.stringify(b[field])) continue;
    const show = (v: unknown) =>
      field === "images" ? `${(v as string[]).length} תמונות` : field === "descriptionHtml" ? "…" : field === "status" ? PRODUCT_STATUS_LABELS[v as ProductStatus] : ["price", "salePrice", "contractorPrice"].includes(field) ? money(v) : String(v ?? "—");
    out.push({ field: label, from: show(a[field]), to: show(b[field]) });
  }
  return out;
}

const PRICE_FIELDS: (keyof AdminProduct)[] = ["price", "salePrice", "contractorPrice", "saleStart", "saleEnd"];

export async function saveProduct(product: AdminProduct): Promise<AdminProduct> {
  const m = await getMe();
  const user = m.name ?? m.email;
  const d = db();
  const existing = d.products.find((p) => p.id === product.id);
  if (!existing && !can(m.role, "products.create")) throw new MockHttpError(403, "אין לך הרשאה לפעולה זו");
  let next = product;
  if (existing && !can(m.role, "products.edit")) {
    if (!can(m.role, "stock.edit")) throw new MockHttpError(403, "אין לך הרשאה לפעולה זו");
    next = { ...existing, stockQty: product.stockQty, lowStockThreshold: product.lowStockThreshold, allowBackorder: product.allowBackorder };
  }
  if (existing && !can(m.role, "products.price") && PRICE_FIELDS.some((f) => existing[f] !== next[f])) throw new MockHttpError(403, "אין לך הרשאה לשנות מחירים");
  if (d.products.some((p) => p.id !== next.id && p.sku.trim().toLowerCase() === next.sku.trim().toLowerCase())) throw new MockHttpError(409, "המק״ט כבר קיים במוצר אחר");
  if (d.products.some((p) => p.id !== next.id && p.seo.slug === next.seo.slug)) throw new MockHttpError(409, "כתובת ה־slug כבר בשימוש");
  const saved = { ...next, updatedAt: now() };
  commit((x) =>
    withAudit({ ...x, products: existing ? x.products.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...x.products] }, user, {
      entity: "product", entityId: saved.id, action: existing ? "update" : "create",
      summary: existing ? `עודכן המוצר "${saved.name}"` : `נוצר המוצר "${saved.name}"`,
      changes: existing ? diffProduct(existing, saved) : [],
    }),
  );
  return delay(saved, 150);
}

export async function quickUpdateProduct(id: string, field: "price" | "stockQty", value: number): Promise<void> {
  const m = await me(field === "price" ? "products.price" : "stock.edit");
  if (!Number.isInteger(value) || value < 0 || (field === "price" && value === 0)) throw new MockHttpError(400, "ערך לא תקין");
  const before = db().products.find((p) => p.id === id);
  if (!before) throw new MockHttpError(404, "המוצר לא נמצא");
  const after = { ...before, [field]: value, updatedAt: now() };
  commit((x) => withAudit({ ...x, products: x.products.map((p) => (p.id === id ? after : p)) }, m.name, { entity: "product", entityId: id, action: "update", summary: `עדכון מהיר: ${before.name}`, changes: diffProduct(before, after) }));
  await delay(null, 80);
}

export async function setProductsStatus(ids: string[], status: ProductStatus): Promise<void> {
  const m = await me("products.edit");
  commit((x) => {
    let next: MockDb = { ...x, products: x.products.map((p) => (ids.includes(p.id) ? { ...p, status, updatedAt: now() } : p)) };
    for (const p of x.products.filter((y) => ids.includes(y.id) && y.status !== status)) {
      next = withAudit(next, m.name, { entity: "product", entityId: p.id, action: "status", summary: `${p.name}: ${PRODUCT_STATUS_LABELS[status]}`, changes: [{ field: "סטטוס", from: PRODUCT_STATUS_LABELS[p.status], to: PRODUCT_STATUS_LABELS[status] }] });
    }
    return next;
  });
  await delay(null, 80);
}

export async function duplicateProduct(id: string): Promise<{ id: string }> {
  const m = await me("products.create");
  const src = db().products.find((p) => p.id === id);
  if (!src) throw new MockHttpError(404, "המוצר לא נמצא");
  const copyId = mockId("p");
  const tail = copyId.slice(-4);
  const copy: AdminProduct = { ...src, id: copyId, name: `${src.name} (עותק)`, sku: `${src.sku}-COPY-${tail}`, seo: { ...src.seo, slug: `${src.seo.slug}-copy-${tail}` }, status: "draft", createdAt: now(), updatedAt: now() };
  commit((x) => withAudit({ ...x, products: [copy, ...x.products] }, m.name, { entity: "product", entityId: copyId, action: "create", summary: `שוכפל מ"${src.name}" כטיוטה`, changes: [] }));
  return delay({ id: copyId }, 100);
}

/** Product ids that appear in past orders and therefore can't be hard-deleted. */
export async function productsInOrders(ids: string[]): Promise<string[]> {
  const used = new Set(db().orders.flatMap((o) => o.items.map((i) => i.slug)));
  return delay(ids.filter((id) => used.has(id)), 60);
}

export async function deleteProducts(ids: string[]): Promise<{ deleted: string[]; blocked: string[] }> {
  const m = await me("products.delete");
  const blocked = await productsInOrders(ids);
  const deletable = ids.filter((id) => !blocked.includes(id));
  const before = db().products;
  commit((x) => {
    let next: MockDb = { ...x, products: x.products.filter((p) => !deletable.includes(p.id)), saleProductIds: x.saleProductIds.filter((s) => !deletable.includes(s)) };
    for (const p of before.filter((y) => deletable.includes(y.id))) next = withAudit(next, m.name, { entity: "product", entityId: p.id, action: "delete", summary: `נמחק המוצר "${p.name}"`, changes: [] });
    return next;
  });
  return delay({ deleted: deletable, blocked }, 100);
}

export async function moveProductsToCategory(ids: string[], categoryId: string): Promise<void> {
  const m = await me("products.edit");
  const cat = db().categories.find((c) => c.id === categoryId);
  if (!cat) throw new MockHttpError(404, "הקטגוריה לא נמצאה");
  const parentId = cat.parentId ?? cat.id;
  const subId = cat.parentId ? cat.id : null;
  commit((x) => withAudit({ ...x, products: x.products.map((p) => (ids.includes(p.id) ? { ...p, categoryId: parentId, subcategoryId: subId, updatedAt: now() } : p)) }, m.name, { entity: "product", entityId: ids.join(","), action: "update", summary: `${ids.length} מוצרים הועברו לקטגוריה "${cat.name}"`, changes: [] }));
  await delay(null, 80);
}

export async function changePricesByPercent(ids: string[], percent: number): Promise<void> {
  const m = await me("products.price");
  if (!Number.isFinite(percent) || percent <= -100) throw new MockHttpError(400, "אחוז לא תקין");
  commit((x) => withAudit({ ...x, products: x.products.map((p) => (ids.includes(p.id) ? { ...p, price: applyPercent(p.price, percent), salePrice: p.salePrice === null ? null : applyPercent(p.salePrice, percent), updatedAt: now() } : p)) }, m.name, { entity: "product", entityId: ids.join(","), action: "update", summary: `שינוי מחיר ${percent > 0 ? "+" : ""}${percent}% ל־${ids.length} מוצרים`, changes: [] }));
  await delay(null, 80);
}

export async function importProducts(products: AdminProduct[]): Promise<void> {
  const m = await me("products.create");
  commit((x) => {
    const bySku = new Map(x.products.map((p) => [p.sku.toLowerCase(), p]));
    let list = [...x.products];
    for (const p of products) {
      const existing = bySku.get(p.sku.toLowerCase());
      list = existing ? list.map((y) => (y.id === existing.id ? { ...existing, ...p, id: existing.id, images: existing.images, updatedAt: now() } : y)) : [p, ...list];
    }
    return withAudit({ ...x, products: list }, m.name, { entity: "product", entityId: "import", action: "update", summary: `ייבוא מאקסל: ${products.length} מוצרים`, changes: [] });
  });
  await delay(null, 150);
}

// ---------- Categories ----------

export async function listCategories(): Promise<AdminCategory[]> {
  await me("products.view");
  return delay([...db().categories].sort((a, b) => a.order - b.order), 60);
}

export async function saveCategory(category: AdminCategory): Promise<void> {
  const m = await me("categories.manage");
  const exists = db().categories.some((c) => c.id === category.id);
  commit((x) => withAudit({ ...x, categories: exists ? x.categories.map((c) => (c.id === category.id ? category : c)) : [...x.categories, category] }, m.name, { entity: "category", entityId: category.id, action: exists ? "update" : "create", summary: exists ? `עודכנה הקטגוריה "${category.name}"` : `נוספה הקטגוריה "${category.name}"`, changes: [] }));
  await delay(null, 80);
}

function productsIn(d: MockDb, categoryId: string): AdminProduct[] {
  return d.products.filter((p) => p.categoryId === categoryId || p.subcategoryId === categoryId);
}

export async function deleteCategory(id: string): Promise<void> {
  const m = await me("categories.manage");
  const d = db();
  const cat = d.categories.find((c) => c.id === id);
  if (!cat) throw new MockHttpError(404, "הקטגוריה לא נמצאה");
  const ids = [id, ...d.categories.filter((c) => c.parentId === id).map((c) => c.id)];
  if (ids.some((cid) => productsIn(d, cid).length > 0)) throw new MockHttpError(409, "בקטגוריה יש מוצרים. העבירו אותם קודם לקטגוריה אחרת.");
  commit((x) => withAudit({ ...x, categories: x.categories.filter((c) => !ids.includes(c.id)) }, m.name, { entity: "category", entityId: id, action: "delete", summary: `נמחקה הקטגוריה "${cat.name}"`, changes: [] }));
  await delay(null, 80);
}

export async function reorderCategories(parentId: string | null, orderedIds: string[]): Promise<void> {
  await me("categories.manage");
  commit((x) => ({ ...x, categories: x.categories.map((c) => (orderedIds.includes(c.id) ? { ...c, parentId, order: orderedIds.indexOf(c.id) } : c)) }));
  await delay(null, 40);
}

export async function moveCategoryProducts(fromId: string, toId: string): Promise<void> {
  const d = db();
  const ids = [fromId, ...d.categories.filter((c) => c.parentId === fromId).map((c) => c.id)].flatMap((cid) => productsIn(d, cid).map((p) => p.id));
  await moveProductsToCategory(ids, toId);
}

// ---------- Promotions ----------

export async function getPromotions(): Promise<{ banners: Banner[]; saleProductIds: string[] }> {
  await me("promotions.manage");
  const d = db();
  return delay({ banners: [...d.banners].sort((a, b) => a.order - b.order), saleProductIds: d.saleProductIds }, 60);
}

export async function saveBanners(banners: Banner[]): Promise<void> {
  const m = await me("promotions.manage");
  commit((x) => withAudit({ ...x, banners }, m.name, { entity: "promotion", entityId: "banners", action: "update", summary: "עודכנו באנרי דף הבית", changes: [] }));
  await delay(null, 80);
}

export async function saveSaleProducts(ids: string[]): Promise<void> {
  const m = await me("promotions.manage");
  commit((x) => withAudit({ ...x, saleProductIds: ids }, m.name, { entity: "promotion", entityId: "sale", action: "update", summary: `קרוסלת "מבצעים החודש": ${ids.length} מוצרים`, changes: [] }));
  await delay(null, 80);
}

// ---------- Delivery zones ----------

export async function listZones(): Promise<DeliveryZone[]> {
  await me("zones.manage");
  return delay(db().zones, 60);
}

export async function saveZone(zone: DeliveryZone): Promise<void> {
  const m = await me("zones.manage");
  const d = db();
  const clash = zone.cities.find((city) => d.zones.some((z) => z.id !== zone.id && z.cities.includes(city)));
  if (clash) throw new MockHttpError(409, `העיר ${clash} כבר משויכת לאזור אחר`);
  const exists = d.zones.some((z) => z.id === zone.id);
  commit((x) => withAudit({ ...x, zones: exists ? x.zones.map((z) => (z.id === zone.id ? zone : z)) : [...x.zones, zone] }, m.name, { entity: "zone", entityId: zone.id, action: exists ? "update" : "create", summary: `${exists ? "עודכן" : "נוסף"} אזור המשלוח "${zone.name}"`, changes: [] }));
  await delay(null, 80);
}

export async function deleteZone(id: string): Promise<void> {
  const m = await me("zones.manage");
  const zone = db().zones.find((z) => z.id === id);
  commit((x) => withAudit({ ...x, zones: x.zones.filter((z) => z.id !== id) }, m.name, { entity: "zone", entityId: id, action: "delete", summary: `נמחק אזור המשלוח "${zone?.name ?? id}"`, changes: [] }));
  await delay(null, 80);
}

// ---------- Quotes ----------

export async function listQuotes(): Promise<QuoteRequest[]> {
  await me("quotes.manage");
  return delay(db().quotes, 60);
}

export async function updateQuote(id: string, patch: Partial<Pick<QuoteRequest, "status" | "notes" | "orderNumber">>): Promise<void> {
  const m = await me("quotes.manage");
  const q = db().quotes.find((x) => x.id === id);
  commit((x) => {
    const next = { ...x, quotes: x.quotes.map((y) => (y.id === id ? { ...y, ...patch } : y)) };
    return patch.status && q && patch.status !== q.status ? withAudit(next, m.name, { entity: "quote", entityId: id, action: "status", summary: `הצעת מחיר של ${q.name} עודכנה`, changes: [] }) : next;
  });
  await delay(null, 60);
}

// ---------- Users ----------

export async function listUsers(): Promise<AdminUser[]> {
  await me("users.manage");
  return delay(db().users, 60);
}

export async function inviteUser(input: { email: string; name: string; role: Role }): Promise<void> {
  const m = await me("users.manage");
  const email = input.email.trim().toLowerCase();
  if (db().users.some((u) => u.email.toLowerCase() === email)) throw new MockHttpError(409, "המשתמש כבר קיים");
  const user: AdminUser = { id: mockId("u"), name: input.name.trim() || email, email, role: input.role, active: true, invited: true };
  commit((x) => withAudit({ ...x, users: [...x.users, user] }, m.name, { entity: "user", entityId: user.id, action: "create", summary: `נשלחה הזמנה ל־${email}`, changes: [] }));
  await delay(null, 100);
}

export async function updateUser(id: string, patch: Partial<Pick<AdminUser, "role" | "active">>): Promise<void> {
  const m = await me("users.manage");
  const target = db().users.find((u) => u.id === id);
  if (target?.email === m.email && (patch.active === false || patch.role === "staff")) throw new MockHttpError(400, "אי אפשר להוריד הרשאות או להשבית את עצמך");
  commit((x) => withAudit({ ...x, users: x.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) }, m.name, { entity: "user", entityId: id, action: "update", summary: `עודכן המשתמש ${target?.email ?? id}`, changes: [] }));
  await delay(null, 60);
}

// ---------- Settings ----------

export async function getSettings(): Promise<StoreSettings> {
  await me("settings.manage");
  return delay(db().settings, 40);
}

export async function saveSettings(settings: StoreSettings): Promise<void> {
  const m = await me("settings.manage");
  commit((x) => withAudit({ ...x, settings }, m.name, { entity: "settings", entityId: "store", action: "update", summary: "עודכנו הגדרות החנות", changes: [] }));
  await delay(null, 100);
}

// ---------- Orders ----------

export async function listOrders(): Promise<Order[]> {
  await me("orders.manage");
  return delay([...db().orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), 80);
}

export async function getOrder(number: string): Promise<Order | null> {
  await me("orders.manage");
  return delay(db().orders.find((o) => o.number === number) ?? null, 60);
}

export async function changeOrderStatus(number: string, status: OrderStatus, note?: string): Promise<void> {
  const m = await me("orders.manage");
  const before = db().orders.find((o) => o.number === number);
  if (!before) throw new MockHttpError(404, "ההזמנה לא נמצאה");
  if (before.status === status) return;
  const at = now();
  commit((x) =>
    withAudit({
      ...x,
      orders: x.orders.map((o) =>
        o.number === number
          ? { ...o, status, history: [...o.history, { status, at, by: m.name, ...(note ? { note } : {}) }], ...(status === "out_for_delivery" && !o.driver ? { driver: { name: "משה לוי", phone: "0549876543" } } : {}) }
          : o,
      ),
    }, m.name, { entity: "order", entityId: number, action: "status", summary: `הזמנה ${number}: ${STATUS_LABELS[status]}`, changes: [{ field: "סטטוס", from: STATUS_LABELS[before.status], to: STATUS_LABELS[status] }] }),
  );
  await delay(null, 80);
}

export async function updateOrder(number: string, patch: { items?: OrderItem[]; internalNote?: string; driver?: { name: string; phone: string } }): Promise<void> {
  const m = await me("orders.manage");
  commit((x) =>
    withAudit({
      ...x,
      orders: x.orders.map((o) => {
        if (o.number !== number) return o;
        const items = patch.items ?? o.items;
        const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
        const weightKg = items.reduce((s, i) => s + i.weightKg * i.qty, 0);
        return { ...o, ...patch, items, totals: { ...o.totals, subtotal, weightKg, total: subtotal + o.totals.delivery + o.totals.crane } };
      }),
    }, m.name, { entity: "order", entityId: number, action: "update", summary: patch.items ? `עודכנו פריטי הזמנה ${number}` : `עודכנה הזמנה ${number}`, changes: [] }),
  );
  await delay(null, 80);
}

export async function markOrderPaid(number: string, details: { method: ManualPaymentMethod; reference: string; last4: string; approval: string }): Promise<void> {
  const m = await me("orders.manage");
  const at = now();
  commit((x) =>
    withAudit({
      ...x,
      orders: x.orders.map((o) =>
        o.number === number
          ? { ...o, status: o.status === "pending_payment" ? "paid" : o.status, payment: { provider: MANUAL_PAYMENT_LABELS[details.method], reference: details.reference, paidAt: at, method: details.method, last4: details.last4, approval: details.approval }, history: o.status === "pending_payment" ? [...o.history, { status: "paid" as const, at, by: m.name }] : o.history }
          : o,
      ),
    }, m.name, { entity: "order", entityId: number, action: "status", summary: `הזמנה ${number} סומנה כשולמה (${MANUAL_PAYMENT_LABELS[details.method]})`, changes: [] }),
  );
  await delay(null, 80);
}

export async function createManualOrder(input: { customer: OrderCustomer; fulfilment: OrderFulfilment; items: OrderItem[]; delivery: number; crane: number }): Promise<{ number: string }> {
  const m = await me("orders.manage");
  let number = "";
  commit((x) => {
    number = nextOrderNumber(x);
    const subtotal = input.items.reduce((s, i) => s + i.price * i.qty, 0);
    const weightKg = input.items.reduce((s, i) => s + i.weightKg * i.qty, 0);
    const order: Order = {
      number,
      token: mockToken(),
      createdAt: now(),
      customer: { ...input.customer, phone: normalizePhone(input.customer.phone) },
      fulfilment: input.fulfilment,
      items: input.items,
      totals: { subtotal, delivery: input.delivery, crane: input.crane, total: subtotal + input.delivery + input.crane, weightKg },
      status: "pending_payment",
      history: [{ status: "pending_payment", at: now(), by: m.name, note: "הזמנה ידנית" }],
      payment: { provider: "", reference: "" },
      source: "manual",
    };
    return withAudit({ ...x, orders: [order, ...x.orders] }, m.name, { entity: "order", entityId: number, action: "create", summary: `נוצרה הזמנה ידנית ${number}`, changes: [] });
  });
  return delay({ number }, 150);
}

export async function resendTrackingLink(number: string): Promise<void> {
  const m = await me("orders.manage");
  commit((x) => withAudit(x, m.name, { entity: "order", entityId: number, action: "update", summary: `נשלח שוב קישור מעקב להזמנה ${number}`, changes: [] }));
  await delay(null, 200);
}

// ---------- Payment requests ----------

function refreshExpiry(d: MockDb): MockDb {
  const t = Date.now();
  return { ...d, paymentRequests: d.paymentRequests.map((r) => ((r.status === "sent" || r.status === "opened") && new Date(r.expiresAt).getTime() < t ? { ...r, status: "expired" } : r)) };
}

export async function createPaymentRequest(orderNumber: string, input: CreatePaymentRequestInput): Promise<PaymentRequest> {
  const m = await me("orders.manage");
  const order = db().orders.find((o) => o.number === orderNumber);
  if (!order) throw new MockHttpError(404, "ההזמנה לא נמצאה");
  if (input.amount <= 0) throw new MockHttpError(400, "סכום לא תקין");
  const req: PaymentRequest = {
    id: mockId("pr"),
    token: mockToken(),
    orderNumber,
    customerName: order.customer.name,
    customerPhone: order.customer.phone,
    amount: input.amount,
    note: input.note,
    mode: input.mode,
    externalUrl: input.externalUrl,
    channels: input.channels,
    createdAt: now(),
    expiresAt: new Date(Date.now() + input.validHours * 3600_000).toISOString(),
    status: "sent",
    openedAt: null,
    paidAt: null,
    sentCount: 1,
    paidDetails: null,
    callbackRequestedAt: null,
  };
  commit((x) => withAudit({ ...x, paymentRequests: [req, ...x.paymentRequests] }, m.name, { entity: "payment", entityId: req.id, action: "create", summary: `נשלחה דרישת תשלום להזמנה ${orderNumber}`, changes: [] }));
  return delay(req, 150);
}

export async function listPaymentRequests(filters: { orderNumber?: string; status?: PaymentRequestStatus | "open" | "opened_unpaid" } = {}): Promise<PaymentRequest[]> {
  await me("orders.manage");
  let list = commit(refreshExpiry).paymentRequests;
  if (filters.orderNumber) list = list.filter((r) => r.orderNumber === filters.orderNumber);
  if (filters.status === "open") list = list.filter((r) => r.status === "sent" || r.status === "opened");
  else if (filters.status === "opened_unpaid") list = list.filter((r) => r.status === "opened");
  else if (filters.status) list = list.filter((r) => r.status === filters.status);
  return delay(list, 60);
}

export async function resendPaymentRequest(id: string): Promise<void> {
  const m = await me("orders.manage");
  commit((x) => withAudit({ ...x, paymentRequests: x.paymentRequests.map((r) => (r.id === id ? { ...r, sentCount: r.sentCount + 1 } : r)) }, m.name, { entity: "payment", entityId: id, action: "update", summary: "דרישת תשלום נשלחה שוב", changes: [] }));
  await delay(null, 100);
}

export async function cancelPaymentRequest(id: string): Promise<void> {
  const m = await me("orders.manage");
  commit((x) => withAudit({ ...x, paymentRequests: x.paymentRequests.map((r) => (r.id === id ? { ...r, status: "cancelled" } : r)) }, m.name, { entity: "payment", entityId: id, action: "status", summary: "דרישת תשלום בוטלה", changes: [] }));
  await delay(null, 80);
}

export async function markPaymentRequestPaid(id: string, details: { method: ManualPaymentMethod; reference: string; last4: string; approval: string }): Promise<void> {
  await me("orders.manage");
  const req = db().paymentRequests.find((r) => r.id === id);
  if (!req) throw new MockHttpError(404, "דרישת התשלום לא נמצאה");
  commit((x) => ({ ...x, paymentRequests: x.paymentRequests.map((r) => (r.id === id ? { ...r, status: "paid", paidAt: now(), paidDetails: details } : r)) }));
  await markOrderPaid(req.orderNumber, details);
}

// ---------- Audit ----------

export async function listAudit(filters: { entity?: string; entityId?: string } = {}): Promise<AuditEntry[]> {
  await me("audit.view");
  let list = db().audit;
  if (filters.entity) list = list.filter((a) => a.entity === filters.entity);
  if (filters.entityId) list = list.filter((a) => a.entityId.split(",").includes(filters.entityId!));
  return delay(list, 60);
}
