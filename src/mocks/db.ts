/**
 * Mock "database" kept in browser storage (mock mode only). The real data lives behind
 * the Cloudflare Worker API; src/lib/api.ts switches between the two.
 */
import type { AdminCategory, AdminProduct, AdminUser, AuditEntry, Banner, QuoteRequest } from "@/types/admin";
import type { DeliveryZone } from "@/types/delivery";
import type { Order } from "@/types/order";
import type { PaymentRequest } from "@/types/payment-request";
import type { StoreSettings } from "@/types/settings";

import { createSeed } from "./seed";

export interface MockDb {
  version: 2;
  orders: Order[];
  paymentRequests: PaymentRequest[];
  products: AdminProduct[];
  categories: AdminCategory[];
  banners: Banner[];
  saleProductIds: string[];
  zones: DeliveryZone[];
  quotes: QuoteRequest[];
  users: AdminUser[];
  settings: StoreSettings;
  audit: AuditEntry[];
  messages: { id: string; at: string; kind: "contact" | "accessibility"; name: string; phone: string; email: string; message: string }[];
}

const KEY = "melton-mock-db-v2";
let cache: MockDb | null = null;

export function db(): MockDb {
  if (cache) return cache;
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MockDb;
        if (parsed.version === 2) {
          cache = parsed;
          return cache;
        }
      }
    } catch {
      // reseed below
    }
  }
  cache = createSeed(new Date());
  return cache;
}

export function commit(update: (d: MockDb) => MockDb): MockDb {
  cache = update(db());
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(cache));
    } catch {
      throw new Error("אין מספיק מקום באחסון הדפדפן. נסו להקטין או להסיר תמונות.");
    }
  }
  return cache;
}

/** Re-read from storage (another tab changed it). */
export function invalidateMockDb() {
  cache = null;
}

export function mockId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function mockToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 24);
}

export const MOCK_DB_KEY = KEY;
