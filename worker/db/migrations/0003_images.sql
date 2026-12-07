-- Product photos uploaded from the admin (resized in the browser, ~100–500 KB each).
-- Served at /media/<id>. Kept in D1 so no separate storage service is needed.
CREATE TABLE images (
  id           TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data         BLOB NOT NULL,
  size         INTEGER NOT NULL,
  created_at   TEXT NOT NULL
);
