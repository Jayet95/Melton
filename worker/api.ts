// Melton API — mounted under /api/* by src/server.ts (the site's Worker entry).
// Routes match src/lib/api.ts exactly. Data lives in Cloudflare D1 (binding "DB").
import type { Env } from "./lib/d1";
import { errorResponse, HttpError, json } from "./lib/http";
import { Store } from "./lib/store";
import * as account from "./routes/account";
import * as admin from "./routes/admin";
import * as pub from "./routes/public";
import * as reports from "./routes/reports";
import type { Ctx } from "./routes/public";

export type ApiEnv = Env;

type Handler = (ctx: Ctx) => Promise<Response>;
type Route = { method: string; pattern: RegExp; keys: string[]; handler: Handler };

const routes: Route[] = [];
function route(method: string, path: string, handler: Handler) {
  const keys: string[] = [];
  const pattern = new RegExp(`^${path.replace(/:(\w+)/g, (_, k: string) => (keys.push(k), "([^/]+)"))}$`);
  routes.push({ method, pattern, keys, handler });
}

// Public store
route("GET", "/settings", pub.getSettings);
route("GET", "/categories", pub.getCategories);
route("GET", "/products", pub.getProducts);
route("GET", "/products/sale", pub.getSaleProducts);
route("GET", "/products/featured", pub.getFeaturedProducts);
route("GET", "/sitemap.xml", pub.sitemap);
route("GET", "/media/:id", pub.getMedia);
route("GET", "/google-feed.xml", pub.googleFeed);
route("GET", "/products/:slug/related", pub.getRelatedProducts);
route("GET", "/products/:slug", pub.getProduct);
route("GET", "/delivery/cities", pub.getCities);
route("POST", "/delivery/quote", pub.getDeliveryQuote);
route("POST", "/orders", pub.createOrder);
route("POST", "/orders/:number/pay", pub.startCheckoutPayment);
route("GET", "/orders/:number/confirmation", pub.getOrderConfirmation);
route("POST", "/track/lookup", pub.findOrder);
route("GET", "/track/:token", pub.trackOrder);
route("POST", "/quotes", pub.createQuoteRequest);
route("POST", "/messages", pub.sendMessage);
route("GET", "/payments/sumit/return", pub.sumitReturn);
route("GET", "/pay/:token", pub.getPaymentRequest);
route("POST", "/pay/:token/start", pub.startPayment);
route("GET", "/pay/:token/status", pub.getPaymentStatus);
route("POST", "/pay/:token/callback", pub.requestCallback);

// Customer accounts (sign in with Google)
route("GET", "/auth/google", account.googleStart);
route("GET", "/auth/google/callback", account.googleCallback);
route("POST", "/auth/logout", account.logout);
route("GET", "/account", account.getAccount);
route("PUT", "/account", account.updateAccount);
route("GET", "/account/orders", account.getAccountOrders);

// Admin (Cloudflare Access)
route("GET", "/admin/me", admin.getMe);
route("GET", "/admin/products", admin.listProducts);
route("POST", "/admin/products/in-orders", admin.productsInOrders);
route("POST", "/admin/products/bulk/status", admin.setProductsStatus);
route("POST", "/admin/products/bulk/delete", admin.deleteProducts);
route("POST", "/admin/products/bulk/category", admin.moveProductsToCategory);
route("POST", "/admin/products/bulk/price", admin.changePricesByPercent);
route("POST", "/admin/products/import", admin.importProducts);
route("GET", "/admin/products/:id", admin.getProduct);
route("PUT", "/admin/products/:id", admin.saveProduct);
route("PATCH", "/admin/products/:id", admin.quickUpdateProduct);
route("POST", "/admin/products/:id/duplicate", admin.duplicateProduct);
route("GET", "/admin/categories", admin.listCategories);
route("POST", "/admin/categories/reorder", admin.reorderCategories);
route("PUT", "/admin/categories/:id", admin.saveCategory);
route("DELETE", "/admin/categories/:id", admin.deleteCategory);
route("POST", "/admin/categories/:id/move-products", admin.moveCategoryProducts);
route("POST", "/admin/images", admin.uploadImage);
route("GET", "/admin/featured", admin.getFeaturedIds);
route("PUT", "/admin/featured", admin.saveFeaturedIds);
route("GET", "/admin/promotions", admin.getPromotions);
route("PUT", "/admin/promotions/banners", admin.saveBanners);
route("PUT", "/admin/promotions/sale", admin.saveSaleProducts);
route("GET", "/admin/zones", admin.listZones);
route("PUT", "/admin/zones/:id", admin.saveZone);
route("DELETE", "/admin/zones/:id", admin.deleteZone);
route("GET", "/admin/quotes", admin.listQuotes);
route("PATCH", "/admin/quotes/:id", admin.updateQuote);
route("GET", "/admin/users", admin.listUsers);
route("POST", "/admin/users", admin.inviteUser);
route("PATCH", "/admin/users/:id", admin.updateUser);
route("GET", "/admin/settings", admin.getAdminSettings);
route("PUT", "/admin/settings", admin.saveSettings);
route("GET", "/admin/orders", admin.listOrders);
route("POST", "/admin/orders", admin.createManualOrder);
route("GET", "/admin/orders/:number", admin.getOrder);
route("PATCH", "/admin/orders/:number", admin.updateOrder);
route("POST", "/admin/orders/:number/status", admin.changeOrderStatus);
route("POST", "/admin/orders/:number/mark-paid", admin.markOrderPaid);
route("POST", "/admin/orders/:number/resend-tracking", admin.resendTrackingLink);
route("POST", "/admin/orders/:number/payment-requests", admin.createPaymentRequest);
route("GET", "/admin/payment-requests", admin.listPaymentRequests);
route("POST", "/admin/payment-requests/:id/resend", admin.resendPaymentRequest);
route("POST", "/admin/payment-requests/:id/cancel", admin.cancelPaymentRequest);
route("POST", "/admin/payment-requests/:id/mark-paid", admin.markPaymentRequestPaid);
route("GET", "/admin/audit", admin.listAudit);
route("GET", "/admin/reports/daily", reports.getDailyReport);
route("POST", "/admin/reports/daily/mark", reports.markDailyReportSent);

export function isApiRequest(request: Request): boolean {
  return new URL(request.url).pathname.startsWith("/api/");
}

export async function handleApi(request: Request, env: ApiEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, "").replace(/\/$/, "") || "/";

  if (path === "/health") return json({ ok: true, service: "melton-shop", db: !!env.DB, time: new Date().toISOString() });

  // State-changing calls must come from our own pages (blocks cross-site form posts).
  if (request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return errorResponse(403, "בקשה ממקור לא מורשה");
  }

  let methodMismatch = false;
  for (const r of routes) {
    const m = r.pattern.exec(path);
    if (!m) continue;
    if (r.method !== request.method) {
      methodMismatch = true;
      continue;
    }
    if (!env.DB) return errorResponse(503, "מסד הנתונים לא מחובר");
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1] ?? "")]));
    try {
      return await r.handler({ request, env, store: new Store(env.DB), url, params });
    } catch (e) {
      if (e instanceof HttpError) return errorResponse(e.status, e.message);
      console.error("[api]", request.method, path, e);
      return errorResponse(500, "שגיאה בשרת. נסו שוב בעוד רגע.");
    }
  }
  return errorResponse(methodMismatch ? 405 : 404, "הנתיב לא נמצא");
}
