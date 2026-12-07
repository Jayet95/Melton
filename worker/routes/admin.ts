// Admin API (behind Cloudflare Access). Mirrors src/mocks/admin.ts against D1, with the same
// permission rules (src/lib/admin/permissions.ts) enforced server-side.
import { can } from "@/lib/admin/permissions";
import { applyPercent } from "@/lib/admin/product-schema";
import { normalizePhone } from "@/lib/checkout";
import { STATUS_LABELS } from "@/lib/order-status";
import type { AdminCategory, AdminProduct, AdminUser, AuditEntry, Banner, ProductStatus, QuoteRequest, Role } from "@/types/admin";
import { PRODUCT_STATUS_LABELS } from "@/types/admin";
import type { DeliveryZone } from "@/types/delivery";
import type { Order, OrderCustomer, OrderFulfilment, OrderItem, OrderStatus } from "@/types/order";
import type { CreatePaymentRequestInput, ManualPaymentMethod, PaymentRequest, PaymentRequestStatus } from "@/types/payment-request";
import { MANUAL_PAYMENT_LABELS } from "@/types/payment-request";

import { MAX_IMAGE_BYTES, sniffImageType } from "../lib/images";
import type { StoreSettings } from "@/types/settings";

import { currentActor, requirePermission } from "../lib/auth";
import type { D1PreparedStatement } from "../lib/d1";
import { HttpError, json, newId, newToken, noContent, nowIso, readJson } from "../lib/http";
import { notify } from "../lib/notify";
import type { Ctx } from "./public";

type ManualPaymentDetails = { method: ManualPaymentMethod; reference: string; last4: string; approval: string };

const ORDER_STATUSES: OrderStatus[] = ["pending_payment", "paid", "seen", "picking", "ready", "out_for_delivery", "delivered", "cancelled", "refunded"];
const PRODUCT_STATUSES: ProductStatus[] = ["active", "hidden", "draft"];
const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 2000) : []);

// ---------- Identity ----------

export async function getMe({ request, env, store }: Ctx) {
  const actor = await currentActor(request, env, store);
  return json(actor);
}

// ---------- Products ----------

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

function validateProduct(p: AdminProduct) {
  if (!p || typeof p !== "object") throw new HttpError(400, "נתוני מוצר לא תקינים");
  if (!p.name?.trim()) throw new HttpError(400, "חסר שם מוצר");
  if (!p.sku?.trim()) throw new HttpError(400, "חסר מק״ט");
  if (!p.seo?.slug?.trim() || !/^[a-z0-9֐-׿-]+$/i.test(p.seo.slug)) throw new HttpError(400, "כתובת slug לא תקינה");
  if (!Number.isInteger(p.price) || p.price <= 0) throw new HttpError(400, "מחיר לא תקין");
  if (p.salePrice !== null && (!Number.isInteger(p.salePrice) || p.salePrice <= 0)) throw new HttpError(400, "מחיר מבצע לא תקין");
  if (!Number.isInteger(p.stockQty) || p.stockQty < 0) throw new HttpError(400, "כמות מלאי לא תקינה");
  if (!PRODUCT_STATUSES.includes(p.status)) throw new HttpError(400, "סטטוס לא תקין");
}

export async function listProducts({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "products.view");
  return json(await store.listProducts());
}

export async function getProduct({ request, env, store, params }: Ctx) {
  await requirePermission(request, env, store, "products.view");
  return json(await store.getProduct(params["id"] ?? ""));
}

export async function saveProduct({ request, env, store, params }: Ctx) {
  const actor = await currentActor(request, env, store);
  const product = await readJson<AdminProduct>(request);
  if (product.id !== params["id"]) throw new HttpError(400, "מזהה מוצר לא תואם");
  validateProduct(product);
  const existing = await store.getProduct(product.id);
  if (!existing && !can(actor.role, "products.create")) throw new HttpError(403, "אין לך הרשאה לפעולה זו");
  let next = product;
  if (existing && !can(actor.role, "products.edit")) {
    if (!can(actor.role, "stock.edit")) throw new HttpError(403, "אין לך הרשאה לפעולה זו");
    next = { ...existing, stockQty: product.stockQty, lowStockThreshold: product.lowStockThreshold, allowBackorder: product.allowBackorder };
  }
  if (existing && !can(actor.role, "products.price") && PRICE_FIELDS.some((f) => existing[f] !== next[f])) throw new HttpError(403, "אין לך הרשאה לשנות מחירים");
  const all = await store.listProducts();
  if (all.some((p) => p.id !== next.id && p.sku.trim().toLowerCase() === next.sku.trim().toLowerCase())) throw new HttpError(409, "המק״ט כבר קיים במוצר אחר");
  if (all.some((p) => p.id !== next.id && p.seo.slug === next.seo.slug)) throw new HttpError(409, "כתובת ה־slug כבר בשימוש");
  const saved: AdminProduct = { ...next, createdAt: existing?.createdAt ?? next.createdAt ?? nowIso(), updatedAt: nowIso() };
  await store.commit(
    store.putProduct(saved),
    store.audit(actor.name, {
      entity: "product", entityId: saved.id, action: existing ? "update" : "create",
      summary: existing ? `עודכן המוצר "${saved.name}"` : `נוצר המוצר "${saved.name}"`,
      changes: existing ? diffProduct(existing, saved) : [],
    }),
  );
  return json(saved);
}

export async function quickUpdateProduct({ request, env, store, params }: Ctx) {
  const body = await readJson<{ price?: number; stockQty?: number }>(request);
  const field = body.price !== undefined ? "price" : "stockQty";
  const value = body[field];
  const actor = await requirePermission(request, env, store, field === "price" ? "products.price" : "stock.edit");
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || (field === "price" && value === 0)) throw new HttpError(400, "ערך לא תקין");
  const before = await store.getProduct(params["id"] ?? "");
  if (!before) throw new HttpError(404, "המוצר לא נמצא");
  const after = { ...before, [field]: value, updatedAt: nowIso() };
  await store.commit(store.putProduct(after), store.audit(actor.name, { entity: "product", entityId: before.id, action: "update", summary: `עדכון מהיר: ${before.name}`, changes: diffProduct(before, after) }));
  return noContent();
}

export async function setProductsStatus({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "products.edit");
  const body = await readJson<{ ids: string[]; status: ProductStatus }>(request);
  if (!PRODUCT_STATUSES.includes(body.status)) throw new HttpError(400, "סטטוס לא תקין");
  const wanted = new Set(ids(body.ids));
  const stmts: D1PreparedStatement[] = [];
  for (const p of (await store.listProducts()).filter((x) => wanted.has(x.id) && x.status !== body.status)) {
    stmts.push(store.putProduct({ ...p, status: body.status, updatedAt: nowIso() }));
    stmts.push(store.audit(actor.name, { entity: "product", entityId: p.id, action: "status", summary: `${p.name}: ${PRODUCT_STATUS_LABELS[body.status]}`, changes: [{ field: "סטטוס", from: PRODUCT_STATUS_LABELS[p.status], to: PRODUCT_STATUS_LABELS[body.status] }] }));
  }
  await store.commit(...stmts);
  return noContent();
}

export async function duplicateProduct({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "products.create");
  const src = await store.getProduct(params["id"] ?? "");
  if (!src) throw new HttpError(404, "המוצר לא נמצא");
  const copyId = newId("p");
  const tail = copyId.slice(-4);
  const copy: AdminProduct = { ...src, id: copyId, name: `${src.name} (עותק)`, sku: `${src.sku}-COPY-${tail}`, seo: { ...src.seo, slug: `${src.seo.slug}-copy-${tail}` }, status: "draft", createdAt: nowIso(), updatedAt: nowIso() };
  await store.commit(store.putProduct(copy), store.audit(actor.name, { entity: "product", entityId: copyId, action: "create", summary: `שוכפל מ"${src.name}" כטיוטה`, changes: [] }));
  return json({ id: copyId });
}

async function blockedIds(store: Ctx["store"], wanted: string[]): Promise<string[]> {
  const used = await store.productSlugsInOrders();
  const products = await store.listProducts();
  return wanted.filter((id) => {
    const p = products.find((x) => x.id === id);
    return used.has(id) || (p ? used.has(p.seo.slug) : false);
  });
}

export async function productsInOrders({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "products.view");
  const body = await readJson<{ ids: string[] }>(request);
  return json(await blockedIds(store, ids(body.ids)));
}

export async function deleteProducts({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "products.delete");
  const body = await readJson<{ ids: string[] }>(request);
  const wanted = ids(body.ids);
  const blocked = await blockedIds(store, wanted);
  const deletable = wanted.filter((id) => !blocked.includes(id));
  const products = await store.listProducts();
  const [sale, featured] = await Promise.all([store.getSaleProductIds(), store.getFeaturedProductIds()]);
  const stmts: D1PreparedStatement[] = [];
  for (const p of products.filter((x) => deletable.includes(x.id))) {
    stmts.push(store.deleteProduct(p.id));
    stmts.push(store.audit(actor.name, { entity: "product", entityId: p.id, action: "delete", summary: `נמחק המוצר "${p.name}"`, changes: [] }));
  }
  stmts.push(store.putKv("saleProductIds", sale.filter((s) => !deletable.includes(s))));
  stmts.push(store.putKv("featuredProductIds", featured.filter((s) => !deletable.includes(s))));
  await store.commit(...stmts);
  return json({ deleted: deletable, blocked });
}

async function moveProducts(store: Ctx["store"], actorName: string, productIds: string[], categoryId: string) {
  const cat = (await store.listCategories()).find((c) => c.id === categoryId);
  if (!cat) throw new HttpError(404, "הקטגוריה לא נמצאה");
  const parentId = cat.parentId ?? cat.id;
  const subId = cat.parentId ? cat.id : null;
  const stmts: D1PreparedStatement[] = (await store.listProducts())
    .filter((p) => productIds.includes(p.id))
    .map((p) => store.putProduct({ ...p, categoryId: parentId, subcategoryId: subId, updatedAt: nowIso() }));
  stmts.push(store.audit(actorName, { entity: "product", entityId: productIds.join(","), action: "update", summary: `${productIds.length} מוצרים הועברו לקטגוריה "${cat.name}"`, changes: [] }));
  await store.commit(...stmts);
}

export async function moveProductsToCategory({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "products.edit");
  const body = await readJson<{ ids: string[]; categoryId: string }>(request);
  await moveProducts(store, actor.name, ids(body.ids), String(body.categoryId));
  return noContent();
}

export async function changePricesByPercent({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "products.price");
  const body = await readJson<{ ids: string[]; percent: number }>(request);
  const percent = Number(body.percent);
  if (!Number.isFinite(percent) || percent <= -100 || percent > 1000) throw new HttpError(400, "אחוז לא תקין");
  const wanted = new Set(ids(body.ids));
  const stmts: D1PreparedStatement[] = (await store.listProducts())
    .filter((p) => wanted.has(p.id))
    .map((p) => store.putProduct({ ...p, price: applyPercent(p.price, percent), salePrice: p.salePrice === null ? null : applyPercent(p.salePrice, percent), updatedAt: nowIso() }));
  stmts.push(store.audit(actor.name, { entity: "product", entityId: [...wanted].join(","), action: "update", summary: `שינוי מחיר ${percent > 0 ? "+" : ""}${percent}% ל־${wanted.size} מוצרים`, changes: [] }));
  await store.commit(...stmts);
  return noContent();
}

export async function importProducts({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "products.create");
  const body = await readJson<{ products: AdminProduct[] }>(request);
  const incoming = Array.isArray(body.products) ? body.products.slice(0, 2000) : [];
  incoming.forEach(validateProduct);
  const existing = await store.listProducts();
  const bySku = new Map(existing.map((p) => [p.sku.toLowerCase(), p]));
  const stmts: D1PreparedStatement[] = incoming.map((p) => {
    const old = bySku.get(p.sku.toLowerCase());
    return store.putProduct(old ? { ...old, ...p, id: old.id, images: old.images, createdAt: old.createdAt, updatedAt: nowIso() } : { ...p, createdAt: nowIso(), updatedAt: nowIso() });
  });
  stmts.push(store.audit(actor.name, { entity: "product", entityId: "import", action: "update", summary: `ייבוא מאקסל: ${incoming.length} מוצרים`, changes: [] }));
  await store.commit(...stmts);
  return noContent();
}

// ---------- Categories ----------

export async function listCategories({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "products.view");
  return json(await store.listCategories());
}

export async function saveCategory({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "categories.manage");
  const c = await readJson<AdminCategory>(request);
  if (c.id !== params["id"] || !c.name?.trim() || !c.slug?.trim()) throw new HttpError(400, "נתוני קטגוריה לא תקינים");
  const exists = (await store.listCategories()).some((x) => x.id === c.id);
  await store.commit(store.putCategory(c), store.audit(actor.name, { entity: "category", entityId: c.id, action: exists ? "update" : "create", summary: exists ? `עודכנה הקטגוריה "${c.name}"` : `נוספה הקטגוריה "${c.name}"`, changes: [] }));
  return noContent();
}

export async function deleteCategory({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "categories.manage");
  const id = params["id"] ?? "";
  const cats = await store.listCategories();
  const cat = cats.find((c) => c.id === id);
  if (!cat) throw new HttpError(404, "הקטגוריה לא נמצאה");
  const catIds = [id, ...cats.filter((c) => c.parentId === id).map((c) => c.id)];
  const products = await store.listProducts();
  if (products.some((p) => catIds.includes(p.categoryId) || (p.subcategoryId !== null && catIds.includes(p.subcategoryId)))) throw new HttpError(409, "בקטגוריה יש מוצרים. העבירו אותם קודם לקטגוריה אחרת.");
  await store.commit(...catIds.map((cid) => store.deleteCategory(cid)), store.audit(actor.name, { entity: "category", entityId: id, action: "delete", summary: `נמחקה הקטגוריה "${cat.name}"`, changes: [] }));
  return noContent();
}

export async function reorderCategories({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "categories.manage");
  const body = await readJson<{ parentId: string | null; orderedIds: string[] }>(request);
  const ordered = ids(body.orderedIds);
  const cats = await store.listCategories();
  await store.commit(...cats.filter((c) => ordered.includes(c.id)).map((c) => store.putCategory({ ...c, parentId: body.parentId ?? null, order: ordered.indexOf(c.id) })));
  return noContent();
}

export async function moveCategoryProducts({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "products.edit");
  const fromId = params["id"] ?? "";
  const body = await readJson<{ toId: string }>(request);
  const cats = await store.listCategories();
  const catIds = [fromId, ...cats.filter((c) => c.parentId === fromId).map((c) => c.id)];
  const productIds = (await store.listProducts()).filter((p) => catIds.includes(p.categoryId) || (p.subcategoryId !== null && catIds.includes(p.subcategoryId))).map((p) => p.id);
  await moveProducts(store, actor.name, productIds, String(body.toId));
  return noContent();
}

// ---------- Promotions ----------

export async function getPromotions({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "promotions.manage");
  const [banners, saleProductIds] = await Promise.all([store.listBanners(), store.getSaleProductIds()]);
  return json({ banners, saleProductIds });
}

export async function saveBanners({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "promotions.manage");
  const body = await readJson<{ banners: Banner[] }>(request);
  await store.replaceBanners(Array.isArray(body.banners) ? body.banners.slice(0, 50) : []);
  await store.commit(store.audit(actor.name, { entity: "promotion", entityId: "banners", action: "update", summary: "עודכנו באנרי דף הבית", changes: [] }));
  return noContent();
}

/** GET /api/admin/featured — ids of the home page "featured products". */
export async function getFeaturedIds({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "products.view");
  return json(await store.getFeaturedProductIds());
}

/** PUT /api/admin/featured { ids } */
export async function saveFeaturedIds({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "products.edit");
  const list = ids((await readJson<{ ids: string[] }>(request)).ids).slice(0, 24);
  await store.commit(store.putKv("featuredProductIds", list), store.audit(actor.name, { entity: "promotion", entityId: "featured", action: "update", summary: `מוצרים נבחרים בדף הבית: ${list.length} מוצרים`, changes: [] }));
  return noContent();
}

export async function saveSaleProducts({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "promotions.manage");
  const body = await readJson<{ ids: string[] }>(request);
  const list = ids(body.ids);
  await store.commit(store.putKv("saleProductIds", list), store.audit(actor.name, { entity: "promotion", entityId: "sale", action: "update", summary: `קרוסלת "מבצעים החודש": ${list.length} מוצרים`, changes: [] }));
  return noContent();
}

// ---------- Delivery zones ----------

export async function listZones({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "zones.manage");
  return json(await store.listZones());
}

export async function saveZone({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "zones.manage");
  const zone = await readJson<DeliveryZone>(request);
  if (zone.id !== params["id"] || !zone.name?.trim() || !Array.isArray(zone.cities)) throw new HttpError(400, "נתוני אזור לא תקינים");
  for (const k of ["baseFee", "craneFee", "minOrder"] as const) if (!Number.isInteger(zone[k]) || zone[k] < 0) throw new HttpError(400, "סכום לא תקין");
  const zones = await store.listZones();
  const clash = zone.cities.find((city) => zones.some((z) => z.id !== zone.id && z.cities.includes(city)));
  if (clash) throw new HttpError(409, `העיר ${clash} כבר משויכת לאזור אחר`);
  const exists = zones.some((z) => z.id === zone.id);
  await store.commit(store.putZone(zone, exists ? 0 : zones.length), store.audit(actor.name, { entity: "zone", entityId: zone.id, action: exists ? "update" : "create", summary: `${exists ? "עודכן" : "נוסף"} אזור המשלוח "${zone.name}"`, changes: [] }));
  return noContent();
}

export async function deleteZone({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "zones.manage");
  const id = params["id"] ?? "";
  const zone = (await store.listZones()).find((z) => z.id === id);
  await store.commit(store.deleteZone(id), store.audit(actor.name, { entity: "zone", entityId: id, action: "delete", summary: `נמחק אזור המשלוח "${zone?.name ?? id}"`, changes: [] }));
  return noContent();
}

// ---------- Quotes ----------

export async function listQuotes({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "quotes.manage");
  return json(await store.listQuotes());
}

export async function updateQuote({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "quotes.manage");
  const patch = await readJson<Partial<Pick<QuoteRequest, "status" | "notes" | "orderNumber">>>(request);
  const q = await store.getQuote(params["id"] ?? "");
  if (!q) throw new HttpError(404, "הבקשה לא נמצאה");
  const next: QuoteRequest = {
    ...q,
    ...(patch.status && ["new", "in_progress", "sent", "closed"].includes(patch.status) ? { status: patch.status } : {}),
    ...(typeof patch.notes === "string" ? { notes: patch.notes.slice(0, 5000) } : {}),
    ...(patch.orderNumber !== undefined ? { orderNumber: patch.orderNumber } : {}),
  };
  const stmts = [store.putQuote(next)];
  if (next.status !== q.status) stmts.push(store.audit(actor.name, { entity: "quote", entityId: q.id, action: "status", summary: `הצעת מחיר של ${q.name} עודכנה`, changes: [] }));
  await store.commit(...stmts);
  return noContent();
}

// ---------- Users ----------

export async function listUsers({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "users.manage");
  return json(await store.listUsers());
}

export async function inviteUser({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "users.manage");
  const input = await readJson<{ email: string; name: string; role: Role }>(request);
  const email = String(input.email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, "כתובת מייל לא תקינה");
  if (await store.getUserByEmail(email)) throw new HttpError(409, "המשתמש כבר קיים");
  const user: AdminUser = { id: newId("u"), name: String(input.name ?? "").trim() || email, email, role: input.role === "admin" ? "admin" : "staff", active: true, invited: true };
  await store.commit(store.putUser(user), store.audit(actor.name, { entity: "user", entityId: user.id, action: "create", summary: `נוסף משתמש ${email}`, changes: [] }));
  return noContent();
}

export async function updateUser({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "users.manage");
  const patch = await readJson<Partial<Pick<AdminUser, "role" | "active">>>(request);
  const target = await store.getUser(params["id"] ?? "");
  if (!target) throw new HttpError(404, "המשתמש לא נמצא");
  if (target.email === actor.email && (patch.active === false || patch.role === "staff")) throw new HttpError(400, "אי אפשר להוריד הרשאות או להשבית את עצמך");
  const next: AdminUser = { ...target, ...(patch.role === "admin" || patch.role === "staff" ? { role: patch.role } : {}), ...(typeof patch.active === "boolean" ? { active: patch.active } : {}) };
  await store.commit(store.putUser(next), store.audit(actor.name, { entity: "user", entityId: target.id, action: "update", summary: `עודכן המשתמש ${target.email}`, changes: [] }));
  return noContent();
}

// ---------- Settings ----------

export async function getAdminSettings({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "settings.manage");
  return json(await store.getSettings());
}

export async function saveSettings({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "settings.manage");
  const settings = await readJson<StoreSettings>(request);
  if (!settings?.name || !Array.isArray(settings.hours)) throw new HttpError(400, "הגדרות לא תקינות");
  await store.commit(store.putKv("settings", settings), store.audit(actor.name, { entity: "settings", entityId: "store", action: "update", summary: "עודכנו הגדרות החנות", changes: [] }));
  return noContent();
}

// ---------- Orders ----------

export async function listOrders({ request, env, store }: Ctx) {
  await requirePermission(request, env, store, "orders.manage");
  return json(await store.listOrders());
}

export async function getOrder({ request, env, store, params }: Ctx) {
  await requirePermission(request, env, store, "orders.manage");
  return json(await store.getOrder(params["number"] ?? ""));
}

async function loadOrder(store: Ctx["store"], number: string | undefined): Promise<Order> {
  const o = await store.getOrder(number ?? "");
  if (!o) throw new HttpError(404, "ההזמנה לא נמצאה");
  return o;
}

export async function changeOrderStatus({ request, env, store, params, url }: Ctx) {
  const actor = await requirePermission(request, env, store, "orders.manage");
  const { status, note } = await readJson<{ status: OrderStatus; note?: string }>(request);
  if (!ORDER_STATUSES.includes(status)) throw new HttpError(400, "סטטוס לא תקין");
  const before = await loadOrder(store, params["number"]);
  if (before.status === status) return noContent();
  const at = nowIso();
  const cleanNote = typeof note === "string" ? note.trim().slice(0, 500) : "";
  const after: Order = { ...before, status, history: [...before.history, { status, at, by: actor.name, ...(cleanNote ? { note: cleanNote } : {}) }] };
  await store.commit(
    store.putOrder(after),
    store.audit(actor.name, { entity: "order", entityId: before.number, action: "status", summary: `הזמנה ${before.number}: ${STATUS_LABELS[status]}`, changes: [{ field: "סטטוס", from: STATUS_LABELS[before.status], to: STATUS_LABELS[status] }] }),
  );
  if (status !== "seen") await notify(env, { kind: "order_status", order: after, origin: url.origin });
  return noContent();
}

export async function updateOrder({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "orders.manage");
  const patch = await readJson<{ items?: OrderItem[]; internalNote?: string; driver?: { name: string; phone: string } }>(request);
  const o = await loadOrder(store, params["number"]);
  const items = Array.isArray(patch.items) ? patch.items.map((i) => ({ ...i, qty: Math.max(1, Math.floor(Number(i.qty) || 1)) })) : o.items;
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const weightKg = items.reduce((s, i) => s + i.weightKg * i.qty, 0);
  const next: Order = {
    ...o,
    items,
    totals: { ...o.totals, subtotal, weightKg, total: subtotal + o.totals.delivery + o.totals.crane },
    ...(typeof patch.internalNote === "string" ? { internalNote: patch.internalNote.slice(0, 2000) } : {}),
    ...(patch.driver?.name ? { driver: { name: patch.driver.name.slice(0, 80), phone: normalizePhone(String(patch.driver.phone ?? "")) } } : {}),
  };
  await store.commit(store.putOrder(next), store.audit(actor.name, { entity: "order", entityId: o.number, action: "update", summary: patch.items ? `עודכנו פריטי הזמנה ${o.number}` : `עודכנה הזמנה ${o.number}`, changes: [] }));
  return noContent();
}

function paidOrder(o: Order, actorName: string, details: ManualPaymentDetails): Order {
  const at = nowIso();
  return {
    ...o,
    status: o.status === "pending_payment" ? "paid" : o.status,
    payment: { provider: MANUAL_PAYMENT_LABELS[details.method] ?? details.method, reference: details.reference, paidAt: at, method: details.method, last4: details.last4, approval: details.approval },
    history: o.status === "pending_payment" ? [...o.history, { status: "paid", at, by: actorName }] : o.history,
  };
}

function readDetails(d: ManualPaymentDetails): ManualPaymentDetails {
  if (!d || !(d.method in MANUAL_PAYMENT_LABELS)) throw new HttpError(400, "אמצעי תשלום לא תקין");
  if (d.last4 && !/^\d{4}$/.test(d.last4)) throw new HttpError(400, "4 ספרות אחרונות לא תקינות");
  return { method: d.method, reference: String(d.reference ?? "").slice(0, 100), last4: String(d.last4 ?? ""), approval: String(d.approval ?? "").slice(0, 50) };
}

export async function markOrderPaid({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "orders.manage");
  const details = readDetails(await readJson<ManualPaymentDetails>(request));
  const o = await loadOrder(store, params["number"]);
  await store.commit(store.putOrder(paidOrder(o, actor.name, details)), store.audit(actor.name, { entity: "order", entityId: o.number, action: "status", summary: `הזמנה ${o.number} סומנה כשולמה (${MANUAL_PAYMENT_LABELS[details.method]})`, changes: [] }));
  return noContent();
}

export async function createManualOrder({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "orders.manage");
  const input = await readJson<{ customer: OrderCustomer; fulfilment: OrderFulfilment; items: OrderItem[]; delivery: number; crane: number }>(request);
  if (!input.customer?.name?.trim() || !Array.isArray(input.items) || input.items.length === 0) throw new HttpError(400, "חסרים פרטי הזמנה");
  const items = input.items.map((i) => ({ ...i, qty: Math.max(1, Math.floor(Number(i.qty) || 1)), price: Math.max(0, Math.round(Number(i.price) || 0)) }));
  const delivery = Math.max(0, Math.round(Number(input.delivery) || 0));
  const crane = Math.max(0, Math.round(Number(input.crane) || 0));
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const weightKg = items.reduce((s, i) => s + i.weightKg * i.qty, 0);
  const at = nowIso();
  const order = await store.insertOrder((number) => ({
    number,
    token: newToken(),
    createdAt: at,
    customer: { ...input.customer, phone: normalizePhone(input.customer.phone ?? "") },
    fulfilment: input.fulfilment ?? { method: "pickup" },
    items,
    totals: { subtotal, delivery, crane, total: subtotal + delivery + crane, weightKg },
    status: "pending_payment",
    history: [{ status: "pending_payment", at, by: actor.name, note: "הזמנה ידנית" }],
    payment: { provider: "", reference: "" },
    source: "manual",
  }));
  await store.commit(store.audit(actor.name, { entity: "order", entityId: order.number, action: "create", summary: `נוצרה הזמנה ידנית ${order.number}`, changes: [] }));
  return json({ number: order.number });
}

export async function resendTrackingLink({ request, env, store, params, url }: Ctx) {
  const actor = await requirePermission(request, env, store, "orders.manage");
  const o = await loadOrder(store, params["number"]);
  await notify(env, { kind: "tracking_link", order: o, origin: url.origin });
  await store.commit(store.audit(actor.name, { entity: "order", entityId: o.number, action: "update", summary: `נשלח שוב קישור מעקב להזמנה ${o.number}`, changes: [] }));
  return noContent();
}

// ---------- Payment requests ----------

export async function createPaymentRequest({ request, env, store, params, url }: Ctx) {
  const actor = await requirePermission(request, env, store, "orders.manage");
  const input = await readJson<CreatePaymentRequestInput>(request);
  const order = await loadOrder(store, params["number"]);
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new HttpError(400, "סכום לא תקין");
  if (!["gateway", "external_link", "phone"].includes(input.mode)) throw new HttpError(400, "סוג תשלום לא תקין");
  if (input.mode === "external_link" && !/^https:\/\//.test(input.externalUrl ?? "")) throw new HttpError(400, "קישור התשלום חייב להתחיל ב־https://");
  const hours = Math.min(24 * 30, Math.max(1, Number(input.validHours) || 48));
  const req: PaymentRequest = {
    id: newId("pr"),
    token: newToken(),
    orderNumber: order.number,
    customerName: order.customer.name,
    customerPhone: order.customer.phone,
    amount: input.amount,
    note: String(input.note ?? "").slice(0, 500),
    mode: input.mode,
    externalUrl: input.mode === "external_link" ? input.externalUrl : "",
    channels: Array.isArray(input.channels) ? input.channels : [],
    createdAt: nowIso(),
    expiresAt: new Date(Date.now() + hours * 3600_000).toISOString(),
    status: "sent",
    openedAt: null,
    paidAt: null,
    sentCount: 1,
    paidDetails: null,
    callbackRequestedAt: null,
  };
  await store.commit(store.putPaymentRequest(req), store.audit(actor.name, { entity: "payment", entityId: req.id, action: "create", summary: `נשלחה דרישת תשלום להזמנה ${order.number}`, changes: [] }));
  await notify(env, { kind: "payment_request", orderNumber: order.number, link: `${url.origin}/pay/${req.token}`, channels: req.channels });
  return json(req);
}

export async function listPaymentRequests({ request, env, store, url }: Ctx) {
  await requirePermission(request, env, store, "orders.manage");
  await store.expirePaymentRequests();
  const orderNumber = url.searchParams.get("orderNumber");
  const status = url.searchParams.get("status") as PaymentRequestStatus | "open" | "opened_unpaid" | null;
  let list = await store.listPaymentRequests();
  if (orderNumber) list = list.filter((r) => r.orderNumber === orderNumber);
  if (status === "open") list = list.filter((r) => r.status === "sent" || r.status === "opened");
  else if (status === "opened_unpaid") list = list.filter((r) => r.status === "opened");
  else if (status) list = list.filter((r) => r.status === status);
  return json(list);
}

async function loadRequest(store: Ctx["store"], id: string | undefined): Promise<PaymentRequest> {
  const r = await store.getPaymentRequest(id ?? "");
  if (!r) throw new HttpError(404, "דרישת התשלום לא נמצאה");
  return r;
}

export async function resendPaymentRequest({ request, env, store, params, url }: Ctx) {
  const actor = await requirePermission(request, env, store, "orders.manage");
  const r = await loadRequest(store, params["id"]);
  await store.commit(store.putPaymentRequest({ ...r, sentCount: r.sentCount + 1 }), store.audit(actor.name, { entity: "payment", entityId: r.id, action: "update", summary: "דרישת תשלום נשלחה שוב", changes: [] }));
  await notify(env, { kind: "payment_request", orderNumber: r.orderNumber, link: `${url.origin}/pay/${r.token}`, channels: r.channels });
  return noContent();
}

export async function cancelPaymentRequest({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "orders.manage");
  const r = await loadRequest(store, params["id"]);
  await store.commit(store.putPaymentRequest({ ...r, status: "cancelled" }), store.audit(actor.name, { entity: "payment", entityId: r.id, action: "status", summary: "דרישת תשלום בוטלה", changes: [] }));
  return noContent();
}

export async function markPaymentRequestPaid({ request, env, store, params }: Ctx) {
  const actor = await requirePermission(request, env, store, "orders.manage");
  const details = readDetails(await readJson<ManualPaymentDetails>(request));
  const r = await loadRequest(store, params["id"]);
  const o = await loadOrder(store, r.orderNumber);
  await store.commit(
    store.putPaymentRequest({ ...r, status: "paid", paidAt: nowIso(), paidDetails: details }),
    store.putOrder(paidOrder(o, actor.name, details)),
    store.audit(actor.name, { entity: "order", entityId: o.number, action: "status", summary: `הזמנה ${o.number} סומנה כשולמה (${MANUAL_PAYMENT_LABELS[details.method]})`, changes: [] }),
  );
  return noContent();
}

// ---------- Audit ----------

export async function listAudit({ request, env, store, url }: Ctx) {
  await requirePermission(request, env, store, "audit.view");
  const entity = url.searchParams.get("entity");
  const entityId = url.searchParams.get("entityId");
  let list = await store.listAudit();
  if (entity) list = list.filter((a) => a.entity === entity);
  if (entityId) list = list.filter((a) => a.entityId.split(",").includes(entityId));
  return json(list);
}

// ---------- Product photos ----------

/** POST /api/admin/images (raw image body) → { url: "/media/<id>" } */
export async function uploadImage({ request, env, store }: Ctx) {
  const actor = await requirePermission(request, env, store, "products.edit");
  const data = await request.arrayBuffer();
  if (data.byteLength === 0) throw new HttpError(400, "לא התקבלה תמונה");
  if (data.byteLength > MAX_IMAGE_BYTES) throw new HttpError(413, "התמונה גדולה מדי");
  const type = sniffImageType(new Uint8Array(data, 0, Math.min(16, data.byteLength)));
  if (!type) throw new HttpError(415, "סוג קובץ לא נתמך – רק JPG, PNG או WebP");
  const id = newId("img");
  await store.commit(store.putImage(id, type, data), store.audit(actor.name, { entity: "product", entityId: id, action: "create", summary: `הועלתה תמונה (${Math.round(data.byteLength / 1024)} KB)`, changes: [] }));
  return json({ url: `/media/${id}` });
}
