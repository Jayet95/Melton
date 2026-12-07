// D1 data access. Rows keep the full JSON document in `data`; indexed columns are kept in sync here.
import type { CustomerProfile } from "@/types/account";
import type { AdminCategory, AdminProduct, AdminUser, AuditEntry, Banner, QuoteRequest } from "@/types/admin";
import type { DeliveryZone } from "@/types/delivery";
import type { Order } from "@/types/order";
import type { PaymentRequest } from "@/types/payment-request";
import type { StoreSettings } from "@/types/settings";
import { DEFAULT_SETTINGS } from "@/lib/settings-defaults";

import type { D1Database, D1PreparedStatement } from "./d1";
import { newId, nowIso } from "./http";

const parse = <T>(row: { data: string } | null | undefined): T | null => (row ? (JSON.parse(row.data) as T) : null);
const parseAll = <T>(rows: { data: string }[]): T[] => rows.map((r) => JSON.parse(r.data) as T);

export class Store {
  constructor(public db: D1Database) {}

  private async many<T>(sql: string, ...binds: unknown[]): Promise<T[]> {
    const { results } = await this.db.prepare(sql).bind(...binds).all<{ data: string }>();
    return parseAll<T>(results);
  }

  private async one<T>(sql: string, ...binds: unknown[]): Promise<T | null> {
    return parse<T>(await this.db.prepare(sql).bind(...binds).first<{ data: string }>());
  }

  // ---------- Products ----------
  listProducts = () => this.many<AdminProduct>("SELECT data FROM products ORDER BY rank, created_at DESC");
  listActiveProducts = () => this.many<AdminProduct>("SELECT data FROM products WHERE status = 'active' ORDER BY rank");
  getProduct = (id: string) => this.one<AdminProduct>("SELECT data FROM products WHERE id = ?", id);
  getProductBySlug = (slug: string) => this.one<AdminProduct>("SELECT data FROM products WHERE slug = ?", slug);
  async productRanks(): Promise<Map<string, number>> {
    const { results } = await this.db.prepare("SELECT id, rank FROM products").all<{ id: string; rank: number }>();
    return new Map(results.map((r) => [r.id, r.rank]));
  }
  putProduct(p: AdminProduct, rank?: number): D1PreparedStatement {
    return this.db
      .prepare(
        `INSERT INTO products (id, slug, sku, status, category_id, rank, data, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
         ON CONFLICT(id) DO UPDATE SET slug = ?2, sku = ?3, status = ?4, category_id = ?5,
           rank = COALESCE(?10, products.rank), data = ?7, updated_at = ?9`,
      )
      .bind(p.id, p.seo.slug, p.sku, p.status, p.categoryId, rank ?? 50, JSON.stringify(p), p.createdAt, p.updatedAt, rank ?? null);
  }
  deleteProduct = (id: string) => this.db.prepare("DELETE FROM products WHERE id = ?").bind(id);

  // ---------- Images (product photos, served at /media/:id) ----------
  putImage = (id: string, contentType: string, data: ArrayBuffer) =>
    this.db.prepare("INSERT INTO images (id, content_type, data, size, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, contentType, data, data.byteLength, nowIso());
  getImage = (id: string) => this.db.prepare("SELECT content_type, data FROM images WHERE id = ?").bind(id).first<{ content_type: string; data: ArrayBuffer | number[] }>();
  /** Product ids/slugs that appear in any order (they can't be hard-deleted). */
  async productSlugsInOrders(): Promise<Set<string>> {
    const { results } = await this.db
      .prepare("SELECT DISTINCT json_extract(value, '$.slug') AS slug FROM orders, json_each(orders.data, '$.items')")
      .all<{ slug: string }>();
    return new Set(results.map((r) => r.slug));
  }

  // ---------- Categories ----------
  listCategories = () => this.many<AdminCategory>("SELECT data FROM categories ORDER BY sort");
  async categoryDescriptions(): Promise<Map<string, string>> {
    const { results } = await this.db.prepare("SELECT id, description FROM categories").all<{ id: string; description: string }>();
    return new Map(results.map((r) => [r.id, r.description]));
  }
  putCategory = (c: AdminCategory) =>
    this.db
      .prepare(
        `INSERT INTO categories (id, parent_id, sort, data) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(id) DO UPDATE SET parent_id = ?2, sort = ?3, data = ?4`,
      )
      .bind(c.id, c.parentId, c.order, JSON.stringify(c));
  deleteCategory = (id: string) => this.db.prepare("DELETE FROM categories WHERE id = ?").bind(id);

  // ---------- Orders ----------
  listOrders = () => this.many<Order>("SELECT data FROM orders ORDER BY created_at DESC");
  getOrder = (number: string) => this.one<Order>("SELECT data FROM orders WHERE number = ?", number);
  getOrderByToken = (token: string) => this.one<Order>("SELECT data FROM orders WHERE token = ?", token);
  findOrderByPhone = (number: string, phone: string) => this.one<Order>("SELECT data FROM orders WHERE number = ? AND phone = ?", number, phone);
  putOrder = (o: Order) =>
    this.db.prepare("UPDATE orders SET status = ?2, phone = ?3, data = ?4 WHERE number = ?1").bind(o.number, o.status, o.customer.phone, JSON.stringify(o));
  /**
   * Inserts a new order with the next sequential number (ML-100241, …) in one atomic statement.
   * `build` receives the number and returns the order document.
   */
  async insertOrder(build: (number: string) => Order, customerId: string | null = null): Promise<Order> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const row = await this.db.prepare("SELECT COALESCE(MAX(seq), 100240) + 1 AS next FROM orders").first<{ next: number }>();
      const seq = row?.next ?? 100241;
      const order = build(`ML-${seq}`);
      try {
        await this.db
          .prepare("INSERT INTO orders (number, seq, token, phone, status, created_at, data, customer_id, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(order.number, seq, order.token, order.customer.phone, order.status, order.createdAt, JSON.stringify(order), customerId, order.customer.email.trim().toLowerCase() || null)
          .run();
        return order;
      } catch (e) {
        if (!String(e).includes("UNIQUE") || attempt === 2) throw e;
      }
    }
    throw new Error("unreachable");
  }

  /** Orders placed while signed in, plus orders that used the customer's (Google-verified) email. */
  listCustomerOrders = (customerId: string, email: string) =>
    this.many<Order>("SELECT data FROM orders WHERE customer_id = ?1 OR (email IS NOT NULL AND email = ?2) ORDER BY created_at DESC LIMIT 200", customerId, email.toLowerCase());

  // ---------- Customers ----------
  getCustomer = (id: string) => this.one<CustomerProfile>("SELECT data FROM customers WHERE id = ?", id);
  getCustomerByGoogle = (sub: string, email: string) =>
    this.one<CustomerProfile>("SELECT data FROM customers WHERE google_sub = ?1 OR email = ?2 ORDER BY google_sub = ?1 DESC LIMIT 1", sub, email.toLowerCase());
  putCustomer = (c: CustomerProfile, googleSub: string | null = null) =>
    this.db
      .prepare(
        `INSERT INTO customers (id, email, google_sub, created_at, data) VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(id) DO UPDATE SET email = ?2, google_sub = COALESCE(?3, customers.google_sub), data = ?5`,
      )
      .bind(c.id, c.email.toLowerCase(), googleSub, c.createdAt, JSON.stringify(c));
  putSession = (tokenHash: string, customerId: string, expiresAt: string) =>
    this.db.prepare("INSERT INTO customer_sessions (token_hash, customer_id, expires_at) VALUES (?, ?, ?)").bind(tokenHash, customerId, expiresAt);
  async sessionCustomerId(tokenHash: string): Promise<string | null> {
    const row = await this.db.prepare("SELECT customer_id FROM customer_sessions WHERE token_hash = ? AND expires_at > ?").bind(tokenHash, nowIso()).first<{ customer_id: string }>();
    return row?.customer_id ?? null;
  }
  deleteSession = (tokenHash: string) => this.db.prepare("DELETE FROM customer_sessions WHERE token_hash = ? OR expires_at < ?").bind(tokenHash, nowIso());

  // ---------- Payment requests ----------
  /** Marks open requests past their expiry as expired. */
  async expirePaymentRequests(): Promise<void> {
    const now = nowIso();
    await this.db
      .prepare(
        `UPDATE payment_requests SET status = 'expired', data = json_set(data, '$.status', 'expired')
         WHERE status IN ('sent', 'opened') AND expires_at < ?`,
      )
      .bind(now)
      .run();
  }
  listPaymentRequests = () => this.many<PaymentRequest>("SELECT data FROM payment_requests ORDER BY created_at DESC");
  getPaymentRequest = (id: string) => this.one<PaymentRequest>("SELECT data FROM payment_requests WHERE id = ?", id);
  getPaymentRequestByToken = (token: string) => this.one<PaymentRequest>("SELECT data FROM payment_requests WHERE token = ?", token);
  putPaymentRequest = (r: PaymentRequest) =>
    this.db
      .prepare(
        `INSERT INTO payment_requests (id, token, order_number, status, expires_at, created_at, data) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT(id) DO UPDATE SET status = ?4, expires_at = ?5, data = ?7`,
      )
      .bind(r.id, r.token, r.orderNumber, r.status, r.expiresAt, r.createdAt, JSON.stringify(r));

  // ---------- Zones ----------
  listZones = () => this.many<DeliveryZone>("SELECT data FROM zones ORDER BY sort, id");
  putZone = (z: DeliveryZone, sort = 0) =>
    this.db.prepare("INSERT INTO zones (id, sort, data) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = ?3").bind(z.id, sort, JSON.stringify(z));
  deleteZone = (id: string) => this.db.prepare("DELETE FROM zones WHERE id = ?").bind(id);

  // ---------- Quotes ----------
  listQuotes = () => this.many<QuoteRequest>("SELECT data FROM quotes ORDER BY created_at DESC");
  getQuote = (id: string) => this.one<QuoteRequest>("SELECT data FROM quotes WHERE id = ?", id);
  putQuote = (q: QuoteRequest) =>
    this.db.prepare("INSERT INTO quotes (id, created_at, data) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = ?3").bind(q.id, q.createdAt, JSON.stringify(q));

  // ---------- Users ----------
  listUsers = () => this.many<AdminUser>("SELECT data FROM users ORDER BY email");
  getUser = (id: string) => this.one<AdminUser>("SELECT data FROM users WHERE id = ?", id);
  getUserByEmail = (email: string) => this.one<AdminUser>("SELECT data FROM users WHERE email = ?", email.trim().toLowerCase());
  putUser = (u: AdminUser) =>
    this.db
      .prepare("INSERT INTO users (id, email, data) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET email = ?2, data = ?3")
      .bind(u.id, u.email.trim().toLowerCase(), JSON.stringify(u));

  // ---------- Banners / promotions ----------
  listBanners = () => this.many<Banner>("SELECT data FROM banners ORDER BY sort");
  async replaceBanners(banners: Banner[]): Promise<void> {
    await this.db.batch([
      this.db.prepare("DELETE FROM banners"),
      ...banners.map((b) => this.db.prepare("INSERT INTO banners (id, sort, data) VALUES (?, ?, ?)").bind(b.id, b.order, JSON.stringify(b))),
    ]);
  }

  // ---------- Key/value singletons ----------
  async getKv<T>(key: string, fallback: T): Promise<T> {
    const row = await this.db.prepare("SELECT value FROM kv WHERE key = ?").bind(key).first<{ value: string }>();
    return row ? (JSON.parse(row.value) as T) : fallback;
  }
  putKv = (key: string, value: unknown) =>
    this.db.prepare("INSERT INTO kv (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2").bind(key, JSON.stringify(value));
  getSettings = () => this.getKv<StoreSettings>("settings", structuredClone(DEFAULT_SETTINGS));
  getSaleProductIds = () => this.getKv<string[]>("saleProductIds", []);
  /** Products chosen for "מוצרים נבחרים" on the home page, in display order. */
  getFeaturedProductIds = () => this.getKv<string[]>("featuredProductIds", []);

  // ---------- Messages ----------
  listMessagesSince = (since: string) =>
    this.many<{ id: string; at: string; kind: string; name: string }>("SELECT data FROM messages WHERE at > ? ORDER BY at", since);
  putMessage = (m: { kind: string; name: string; phone: string; email: string; message: string }) => {
    const id = newId("m");
    const at = nowIso();
    return this.db.prepare("INSERT INTO messages (id, at, data) VALUES (?, ?, ?)").bind(id, at, JSON.stringify({ id, at, ...m }));
  };

  // ---------- Audit ----------
  audit(by: string, entry: Omit<AuditEntry, "id" | "at" | "by">): D1PreparedStatement {
    const full: AuditEntry = { ...entry, by, id: newId("a"), at: nowIso() };
    return this.db.prepare("INSERT INTO audit (id, at, entity, entity_id, data) VALUES (?, ?, ?, ?, ?)").bind(full.id, full.at, full.entity, full.entityId, JSON.stringify(full));
  }
  listAudit = () => this.many<AuditEntry>("SELECT data FROM audit ORDER BY at DESC LIMIT 1000");

  /** Runs statements atomically (D1 batches are transactions). */
  async commit(...statements: D1PreparedStatement[]): Promise<void> {
    if (statements.length) await this.db.batch(statements);
  }
}
