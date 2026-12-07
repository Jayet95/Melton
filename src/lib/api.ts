/**
 * The ONLY data-access module. Components call these functions through TanStack Query.
 *
 * - VITE_API_URL empty → mock mode: data from src/mocks/* (browser storage for orders,
 *   payment requests and admin data) with a small fake delay.
 * - VITE_API_URL set (e.g. "/api" or "https://melton.co.il/api") → fetch from the
 *   Cloudflare Worker. Admin requests carry the Cloudflare Access cookie (same domain).
 *
 * All money values are integers in agorot.
 */
import type { AdminCategory, AdminMe, AdminProduct, AdminUser, AuditEntry, Banner, ProductStatus, QuoteRequest, Role } from "@/types/admin";
import type { CustomerProfile, CustomerUpdate } from "@/types/account";
import type { Category, Product, ProductListResult, ProductQuery } from "@/types/catalog";
import type { DeliveryQuote, DeliveryZone, Unloading } from "@/types/delivery";
import type { CreateOrderInput, CreateOrderResult, Order, OrderCustomer, OrderFulfilment, OrderItem, OrderStatus, PublicOrder, StartPaymentResult } from "@/types/order";
import type { CreatePaymentRequestInput, ManualPaymentMethod, PaymentRequest, PaymentRequestStatus, PublicPaymentRequest } from "@/types/payment-request";
import type { StoreSettings } from "@/types/settings";

import { t } from "./i18n";

const API_URL = (import.meta.env["VITE_API_URL"] as string | undefined)?.replace(/\/$/, "") ?? "";
export const IS_MOCK = API_URL === "";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function http<T>(path: string, init: { method?: string; body?: unknown; query?: Record<string, string | number | boolean | string[] | undefined> } = {}): Promise<T> {
  const url = new URL(`${API_URL}${path}`, typeof window === "undefined" ? "http://localhost" : window.location.origin);
  for (const [k, v] of Object.entries(init.query ?? {})) {
    if (v === undefined || v === "" || (Array.isArray(v) && v.length === 0)) continue;
    url.searchParams.set(k, Array.isArray(v) ? v.join(",") : String(v));
  }
  const res = await fetch(API_URL.startsWith("http") ? url.toString() : `${url.pathname}${url.search}`, {
    method: init.method ?? "GET",
    credentials: "include",
    headers: init.body !== undefined ? { "Content-Type": "application/json" } : {},
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  if (!res.ok) {
    let message = "שגיאה בתקשורת עם השרת";
    try {
      const data = (await res.json()) as { error?: string; message?: string };
      message = data.error ?? data.message ?? message;
    } catch {
      // keep default message
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Run the mock implementation, translating mock HTTP errors into ApiError. */
async function mock<T>(load: () => Promise<{ default?: unknown } & Record<string, unknown>>, call: (m: never) => Promise<T>): Promise<T> {
  const mod = await load();
  try {
    return await call(mod as never);
  } catch (e) {
    const { MockHttpError } = await import("@/mocks/delay");
    if (e instanceof MockHttpError) throw new ApiError(e.status, e.message);
    throw e;
  }
}

type PublicMock = typeof import("@/mocks/public");
type AdminMock = typeof import("@/mocks/admin");
const pub = <T>(call: (m: PublicMock) => Promise<T>) => mock(() => import("@/mocks/public"), call as (m: never) => Promise<T>);
const adm = <T>(call: (m: AdminMock) => Promise<T>) => mock(() => import("@/mocks/admin"), call as (m: never) => Promise<T>);

export type CityGroup = { zoneId: string; zoneName: string; cities: string[] };
export type QuoteRequestInput = { name: string; phone: string; email: string; company: string; site: string; date: string; items: string; turnstileToken?: string };
export type MessageInput = { kind: "contact" | "accessibility"; name: string; phone: string; email: string; message: string; turnstileToken?: string };
export type ManualPaymentDetails = { method: ManualPaymentMethod; reference: string; last4: string; approval: string };

/** Mock mode: featured product ids kept in memory. */
const mockFeatured: string[] = [];

export const api = {
  // ---------- Public store ----------
  getSettings: (): Promise<StoreSettings> => (IS_MOCK ? pub((m) => m.getSettings()) : http("/settings")),
  getCategories: (): Promise<Category[]> => (IS_MOCK ? pub((m) => m.getCategories()) : http("/categories")),
  getProducts: (q: ProductQuery = {}): Promise<ProductListResult> =>
    IS_MOCK
      ? pub((m) => m.getProducts(q))
      : http("/products", { query: { ...q, brands: q.brands, units: q.units } as Record<string, string | number | boolean | string[] | undefined> }),
  getProduct: (slug: string): Promise<Product | null> => (IS_MOCK ? pub((m) => m.getProduct(slug)) : http(`/products/${encodeURIComponent(slug)}`)),
  getSaleProducts: (): Promise<Product[]> => (IS_MOCK ? pub((m) => m.getSaleProducts()) : http("/products/sale")),
  // Mock mode reuses the sale list as sample featured products.
  getFeaturedProducts: (): Promise<Product[]> => (IS_MOCK ? pub((m) => m.getSaleProducts()) : http("/products/featured")),
  getRelatedProducts: (slug: string): Promise<Product[]> => (IS_MOCK ? pub((m) => m.getRelatedProducts(slug)) : http(`/products/${encodeURIComponent(slug)}/related`)),
  getCities: (): Promise<CityGroup[]> => (IS_MOCK ? pub((m) => m.getCities()) : http("/delivery/cities")),
  getDeliveryQuote: (input: { city: string; subtotal: number; unloading: Unloading; weightKg?: number }): Promise<DeliveryQuote | null> =>
    IS_MOCK ? pub((m) => m.getDeliveryQuote(input)) : http("/delivery/quote", { method: "POST", body: input }),
  createOrder: (input: CreateOrderInput): Promise<CreateOrderResult> => (IS_MOCK ? pub((m) => m.createOrder(input)) : http("/orders", { method: "POST", body: input })),
  /** Starts the hosted payment for a new web order; redirect the browser when redirectUrl is set. */
  startCheckoutPayment: (orderNumber: string): Promise<StartPaymentResult> =>
    IS_MOCK ? pub((m) => m.startCheckoutPayment(orderNumber)) : http(`/orders/${encodeURIComponent(orderNumber)}/pay`, { method: "POST" }),
  getOrderConfirmation: (orderNumber: string): Promise<{ number: string; token: string; total: number } | null> =>
    IS_MOCK ? pub((m) => m.getOrderConfirmation(orderNumber)) : http(`/orders/${encodeURIComponent(orderNumber)}/confirmation`),
  trackOrder: (token: string): Promise<PublicOrder | null> => (IS_MOCK ? pub((m) => m.trackOrder(token)) : http(`/track/${encodeURIComponent(token)}`)),
  findOrder: (number: string, phone: string): Promise<{ token: string } | null> => (IS_MOCK ? pub((m) => m.findOrder(number, phone)) : http("/track/lookup", { method: "POST", body: { number, phone } })),
  createQuoteRequest: (input: QuoteRequestInput): Promise<{ id: string }> => (IS_MOCK ? pub((m) => m.createQuoteRequest(input)) : http("/quotes", { method: "POST", body: input })),
  sendMessage: (input: MessageInput): Promise<{ ok: true }> => (IS_MOCK ? pub((m) => m.sendMessage(input)) : http("/messages", { method: "POST", body: input })),

  // ---------- Customer account (sign in with Google; not available in mock mode) ----------
  /** The signed-in customer, or null. */
  getAccount: (): Promise<CustomerProfile | null> => (IS_MOCK ? Promise.resolve(null) : http("/account")),
  updateAccount: (input: CustomerUpdate): Promise<CustomerProfile> => (IS_MOCK ? Promise.reject(new ApiError(503, "לא זמין במצב הדגמה")) : http("/account", { method: "PUT", body: input })),
  getAccountOrders: (): Promise<PublicOrder[]> => (IS_MOCK ? Promise.resolve([]) : http("/account/orders")),
  logout: (): Promise<void> => (IS_MOCK ? Promise.resolve() : http("/auth/logout", { method: "POST" })),
  /** Full-page navigation target that starts "sign in with Google" and returns to `next`. */
  googleSignInUrl: (next = "/account"): string => `${API_URL}/auth/google?next=${encodeURIComponent(next)}`,

  // ---------- Public payment requests ----------
  getPaymentRequest: (token: string): Promise<PublicPaymentRequest | null> => (IS_MOCK ? pub((m) => m.getPaymentRequest(token)) : http(`/pay/${encodeURIComponent(token)}`)),
  startPayment: (token: string): Promise<{ redirectUrl: string }> => (IS_MOCK ? pub((m) => m.startPayment(token)) : http(`/pay/${encodeURIComponent(token)}/start`, { method: "POST" })),
  getPaymentStatus: (token: string): Promise<{ status: PaymentRequestStatus; trackingToken: string } | null> =>
    IS_MOCK ? pub((m) => m.getPaymentStatus(token)) : http(`/pay/${encodeURIComponent(token)}/status`),
  requestCallback: (token: string): Promise<{ ok: true }> => (IS_MOCK ? pub((m) => m.requestCallback(token)) : http(`/pay/${encodeURIComponent(token)}/callback`, { method: "POST" })),

  // ---------- Admin (behind Cloudflare Access) ----------
  getMe: (): Promise<AdminMe> => (IS_MOCK ? adm((m) => m.getMe()) : http("/admin/me")),
  admin: {
    listProducts: (): Promise<AdminProduct[]> => (IS_MOCK ? adm((m) => m.listProducts()) : http("/admin/products")),
    getProduct: (id: string): Promise<AdminProduct | null> => (IS_MOCK ? adm((m) => m.getProduct(id)) : http(`/admin/products/${encodeURIComponent(id)}`)),
    saveProduct: (p: AdminProduct): Promise<AdminProduct> => (IS_MOCK ? adm((m) => m.saveProduct(p)) : http(`/admin/products/${encodeURIComponent(p.id)}`, { method: "PUT", body: p })),
    quickUpdateProduct: (id: string, field: "price" | "stockQty", value: number): Promise<void> =>
      IS_MOCK ? adm((m) => m.quickUpdateProduct(id, field, value)) : http(`/admin/products/${encodeURIComponent(id)}`, { method: "PATCH", body: { [field]: value } }),
    setProductsStatus: (ids: string[], status: ProductStatus): Promise<void> => (IS_MOCK ? adm((m) => m.setProductsStatus(ids, status)) : http("/admin/products/bulk/status", { method: "POST", body: { ids, status } })),
    duplicateProduct: (id: string): Promise<{ id: string }> => (IS_MOCK ? adm((m) => m.duplicateProduct(id)) : http(`/admin/products/${encodeURIComponent(id)}/duplicate`, { method: "POST" })),
    productsInOrders: (ids: string[]): Promise<string[]> => (IS_MOCK ? adm((m) => m.productsInOrders(ids)) : http("/admin/products/in-orders", { method: "POST", body: { ids } })),
    deleteProducts: (ids: string[]): Promise<{ deleted: string[]; blocked: string[] }> => (IS_MOCK ? adm((m) => m.deleteProducts(ids)) : http("/admin/products/bulk/delete", { method: "POST", body: { ids } })),
    moveProductsToCategory: (ids: string[], categoryId: string): Promise<void> => (IS_MOCK ? adm((m) => m.moveProductsToCategory(ids, categoryId)) : http("/admin/products/bulk/category", { method: "POST", body: { ids, categoryId } })),
    changePricesByPercent: (ids: string[], percent: number): Promise<void> => (IS_MOCK ? adm((m) => m.changePricesByPercent(ids, percent)) : http("/admin/products/bulk/price", { method: "POST", body: { ids, percent } })),
    importProducts: (products: AdminProduct[]): Promise<void> => (IS_MOCK ? adm((m) => m.importProducts(products)) : http("/admin/products/import", { method: "POST", body: { products } })),

    listCategories: (): Promise<AdminCategory[]> => (IS_MOCK ? adm((m) => m.listCategories()) : http("/admin/categories")),
    saveCategory: (c: AdminCategory): Promise<void> => (IS_MOCK ? adm((m) => m.saveCategory(c)) : http(`/admin/categories/${encodeURIComponent(c.id)}`, { method: "PUT", body: c })),
    deleteCategory: (id: string): Promise<void> => (IS_MOCK ? adm((m) => m.deleteCategory(id)) : http(`/admin/categories/${encodeURIComponent(id)}`, { method: "DELETE" })),
    reorderCategories: (parentId: string | null, orderedIds: string[]): Promise<void> => (IS_MOCK ? adm((m) => m.reorderCategories(parentId, orderedIds)) : http("/admin/categories/reorder", { method: "POST", body: { parentId, orderedIds } })),
    moveCategoryProducts: (fromId: string, toId: string): Promise<void> => (IS_MOCK ? adm((m) => m.moveCategoryProducts(fromId, toId)) : http(`/admin/categories/${encodeURIComponent(fromId)}/move-products`, { method: "POST", body: { toId } })),

    getFeaturedIds: (): Promise<string[]> => (IS_MOCK ? Promise.resolve([...mockFeatured]) : http("/admin/featured")),
    saveFeaturedIds: (ids: string[]): Promise<void> => (IS_MOCK ? Promise.resolve(void mockFeatured.splice(0, mockFeatured.length, ...ids)) : http("/admin/featured", { method: "PUT", body: { ids } })),
    getPromotions: (): Promise<{ banners: Banner[]; saleProductIds: string[] }> => (IS_MOCK ? adm((m) => m.getPromotions()) : http("/admin/promotions")),
    saveBanners: (banners: Banner[]): Promise<void> => (IS_MOCK ? adm((m) => m.saveBanners(banners)) : http("/admin/promotions/banners", { method: "PUT", body: { banners } })),
    saveSaleProducts: (ids: string[]): Promise<void> => (IS_MOCK ? adm((m) => m.saveSaleProducts(ids)) : http("/admin/promotions/sale", { method: "PUT", body: { ids } })),

    listZones: (): Promise<DeliveryZone[]> => (IS_MOCK ? adm((m) => m.listZones()) : http("/admin/zones")),
    saveZone: (z: DeliveryZone): Promise<void> => (IS_MOCK ? adm((m) => m.saveZone(z)) : http(`/admin/zones/${encodeURIComponent(z.id)}`, { method: "PUT", body: z })),
    deleteZone: (id: string): Promise<void> => (IS_MOCK ? adm((m) => m.deleteZone(id)) : http(`/admin/zones/${encodeURIComponent(id)}`, { method: "DELETE" })),

    listQuotes: (): Promise<QuoteRequest[]> => (IS_MOCK ? adm((m) => m.listQuotes()) : http("/admin/quotes")),
    updateQuote: (id: string, patch: Partial<Pick<QuoteRequest, "status" | "notes" | "orderNumber">>): Promise<void> => (IS_MOCK ? adm((m) => m.updateQuote(id, patch)) : http(`/admin/quotes/${encodeURIComponent(id)}`, { method: "PATCH", body: patch })),

    listUsers: (): Promise<AdminUser[]> => (IS_MOCK ? adm((m) => m.listUsers()) : http("/admin/users")),
    inviteUser: (input: { email: string; name: string; role: Role }): Promise<void> => (IS_MOCK ? adm((m) => m.inviteUser(input)) : http("/admin/users", { method: "POST", body: input })),
    updateUser: (id: string, patch: Partial<Pick<AdminUser, "role" | "active">>): Promise<void> => (IS_MOCK ? adm((m) => m.updateUser(id, patch)) : http(`/admin/users/${encodeURIComponent(id)}`, { method: "PATCH", body: patch })),

    getSettings: (): Promise<StoreSettings> => (IS_MOCK ? adm((m) => m.getSettings()) : http("/admin/settings")),
    saveSettings: (s: StoreSettings): Promise<void> => (IS_MOCK ? adm((m) => m.saveSettings(s)) : http("/admin/settings", { method: "PUT", body: s })),

    listOrders: (): Promise<Order[]> => (IS_MOCK ? adm((m) => m.listOrders()) : http("/admin/orders")),
    getOrder: (number: string): Promise<Order | null> => (IS_MOCK ? adm((m) => m.getOrder(number)) : http(`/admin/orders/${encodeURIComponent(number)}`)),
    changeOrderStatus: (number: string, status: OrderStatus, note?: string): Promise<void> =>
      IS_MOCK ? adm((m) => m.changeOrderStatus(number, status, note)) : http(`/admin/orders/${encodeURIComponent(number)}/status`, { method: "POST", body: { status, note } }),
    updateOrder: (number: string, patch: { items?: OrderItem[]; internalNote?: string }): Promise<void> => (IS_MOCK ? adm((m) => m.updateOrder(number, patch)) : http(`/admin/orders/${encodeURIComponent(number)}`, { method: "PATCH", body: patch })),
    markOrderPaid: (number: string, details: ManualPaymentDetails): Promise<void> => (IS_MOCK ? adm((m) => m.markOrderPaid(number, details)) : http(`/admin/orders/${encodeURIComponent(number)}/mark-paid`, { method: "POST", body: details })),
    createManualOrder: (input: { customer: OrderCustomer; fulfilment: OrderFulfilment; items: OrderItem[]; delivery: number; crane: number }): Promise<{ number: string }> =>
      IS_MOCK ? adm((m) => m.createManualOrder(input)) : http("/admin/orders", { method: "POST", body: input }),
    resendTrackingLink: (number: string): Promise<void> => (IS_MOCK ? adm((m) => m.resendTrackingLink(number)) : http(`/admin/orders/${encodeURIComponent(number)}/resend-tracking`, { method: "POST" })),

    createPaymentRequest: (orderNumber: string, data: CreatePaymentRequestInput): Promise<PaymentRequest> =>
      IS_MOCK ? adm((m) => m.createPaymentRequest(orderNumber, data)) : http(`/admin/orders/${encodeURIComponent(orderNumber)}/payment-requests`, { method: "POST", body: data }),
    listPaymentRequests: (filters: { orderNumber?: string; status?: PaymentRequestStatus | "open" | "opened_unpaid" } = {}): Promise<PaymentRequest[]> =>
      IS_MOCK ? adm((m) => m.listPaymentRequests(filters)) : http("/admin/payment-requests", { query: filters }),
    resendPaymentRequest: (id: string): Promise<void> => (IS_MOCK ? adm((m) => m.resendPaymentRequest(id)) : http(`/admin/payment-requests/${encodeURIComponent(id)}/resend`, { method: "POST" })),
    cancelPaymentRequest: (id: string): Promise<void> => (IS_MOCK ? adm((m) => m.cancelPaymentRequest(id)) : http(`/admin/payment-requests/${encodeURIComponent(id)}/cancel`, { method: "POST" })),
    markPaymentRequestPaid: (id: string, details: ManualPaymentDetails): Promise<void> =>
      IS_MOCK ? adm((m) => m.markPaymentRequestPaid(id, details)) : http(`/admin/payment-requests/${encodeURIComponent(id)}/mark-paid`, { method: "POST", body: details }),

    listAudit: (filters: { entity?: string; entityId?: string } = {}): Promise<AuditEntry[]> => (IS_MOCK ? adm((m) => m.listAudit(filters)) : http("/admin/audit", { query: filters })),
  },

  // ---------- Dev tools (mock mode only) ----------
  dev: {
    simulateOrderStatus: (token: string, status: OrderStatus): Promise<void> => (IS_MOCK ? pub((m) => m.simulateOrderStatus(token, status)) : Promise.reject(new ApiError(404, "not available"))),
  },
};

/** User-facing error text in the current language (server messages arrive in Hebrew). */
export function errorMessage(e: unknown): string {
  return e instanceof Error ? t(e.message) : t("משהו השתבש");
}
