-- Melton shop — initial schema (Cloudflare D1 / SQLite).
-- Each entity row keeps its full JSON document in `data` (same shape as src/types/*),
-- plus the indexed columns the API filters on. Money is integer agorot.

CREATE TABLE products (
  id          TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  sku         TEXT NOT NULL,
  status      TEXT NOT NULL,               -- active | hidden | draft
  category_id TEXT,
  rank        INTEGER NOT NULL DEFAULT 50,  -- lower = more recommended
  data        TEXT NOT NULL,                -- AdminProduct JSON
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE UNIQUE INDEX products_sku ON products (lower(sku));
CREATE INDEX products_status ON products (status);

CREATE TABLE categories (
  id          TEXT PRIMARY KEY,
  parent_id   TEXT,
  sort        INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',     -- public catalog blurb (not in AdminCategory)
  data        TEXT NOT NULL                 -- AdminCategory JSON
);

CREATE TABLE orders (
  number     TEXT PRIMARY KEY,              -- ML-100241
  seq        INTEGER NOT NULL UNIQUE,
  token      TEXT NOT NULL UNIQUE,          -- public tracking token
  phone      TEXT NOT NULL,                 -- normalized, for /track lookup
  status     TEXT NOT NULL,
  created_at TEXT NOT NULL,
  data       TEXT NOT NULL                  -- Order JSON
);
CREATE INDEX orders_created ON orders (created_at DESC);

CREATE TABLE payment_requests (
  id           TEXT PRIMARY KEY,
  token        TEXT NOT NULL UNIQUE,
  order_number TEXT NOT NULL,
  status       TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  data         TEXT NOT NULL                -- PaymentRequest JSON
);
CREATE INDEX payment_requests_order ON payment_requests (order_number);

CREATE TABLE zones (
  id   TEXT PRIMARY KEY,
  sort INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL                        -- DeliveryZone JSON
);

CREATE TABLE quotes (
  id         TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  data       TEXT NOT NULL                  -- QuoteRequest JSON
);

CREATE TABLE users (
  id    TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,               -- lower-case; matched to the Cloudflare Access identity
  data  TEXT NOT NULL                       -- AdminUser JSON
);

CREATE TABLE banners (
  id   TEXT PRIMARY KEY,
  sort INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL                        -- Banner JSON
);

CREATE TABLE messages (
  id   TEXT PRIMARY KEY,
  at   TEXT NOT NULL,
  data TEXT NOT NULL                        -- contact / accessibility form message
);

CREATE TABLE audit (
  id        TEXT PRIMARY KEY,
  at        TEXT NOT NULL,
  entity    TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  data      TEXT NOT NULL                   -- AuditEntry JSON
);
CREATE INDEX audit_at ON audit (at DESC);

-- Singletons: "settings" (StoreSettings JSON), "saleProductIds" (string[] JSON).
CREATE TABLE kv (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
