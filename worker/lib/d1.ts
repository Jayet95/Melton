// Minimal D1 typings (avoids pulling @cloudflare/workers-types globals into the DOM-typed app).
export interface D1Result<T = unknown> {
  results: T[];
  success: boolean;
  meta: { changes?: number; last_row_id?: number };
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

export interface Env {
  DB?: D1Database;
  /** Cloudflare Access: team domain, e.g. "melton.cloudflareaccess.com". */
  ACCESS_TEAM_DOMAIN?: string;
  /** Cloudflare Access application audience (AUD) tag. */
  ACCESS_AUD?: string;
  /** Local development only (.dev.vars): act as this admin email without Cloudflare Access. */
  DEV_ADMIN_EMAIL?: string;
  /** Turnstile secret; when unset, the token check is skipped. */
  TURNSTILE_SECRET?: string;
  MELTON_NOINDEX?: string;
  [key: string]: unknown;
}
