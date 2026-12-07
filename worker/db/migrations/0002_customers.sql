-- Customer accounts (sign in with Google) and their sessions.
-- Orders get the customer's id (when signed in) and the order email, so "my orders" can find them.

CREATE TABLE customers (
  id         TEXT PRIMARY KEY,
  email      TEXT NOT NULL UNIQUE,          -- lower-case, verified by Google
  google_sub TEXT UNIQUE,
  created_at TEXT NOT NULL,
  data       TEXT NOT NULL                  -- CustomerProfile JSON
);

CREATE TABLE customer_sessions (
  token_hash  TEXT PRIMARY KEY,             -- SHA-256 of the cookie value
  customer_id TEXT NOT NULL,
  expires_at  TEXT NOT NULL
);
CREATE INDEX customer_sessions_customer ON customer_sessions (customer_id);

ALTER TABLE orders ADD COLUMN customer_id TEXT;
ALTER TABLE orders ADD COLUMN email TEXT;
UPDATE orders SET email = lower(json_extract(data, '$.customer.email'));
CREATE INDEX orders_customer ON orders (customer_id);
CREATE INDEX orders_email ON orders (email);
