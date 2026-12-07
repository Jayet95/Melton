// SUMIT (sumit.co.il) hosted payment page. The customer pays on SUMIT's page, SUMIT issues the
// invoice-receipt and emails it, then sends the browser back to RedirectURL with OG-PaymentID.
// We never trust the redirect alone: the payment is re-read with /billing/payments/get/.
// Needs SUMIT_COMPANY_ID and SUMIT_API_KEY (both set with `wrangler secret put`).
// API reference: https://developers.sumit.co.il
import type { Order } from "@/types/order";

import type { Env } from "./d1";

const API = "https://api.sumit.co.il";

const str = (env: Env, key: string) => (typeof env[key] === "string" ? (env[key] as string).trim() : "");

function credentials(env: Env): { CompanyID: number; APIKey: string } | null {
  const companyId = Number(str(env, "SUMIT_COMPANY_ID"));
  const apiKey = str(env, "SUMIT_API_KEY");
  return Number.isInteger(companyId) && companyId > 0 && apiKey ? { CompanyID: companyId, APIKey: apiKey } : null;
}

export const sumitConfigured = (env: Env) => credentials(env) !== null;

interface SumitResponse<T> {
  Status: number; // 0 success, 1 business error, 2 technical error
  UserErrorMessage?: string | null;
  TechnicalErrorDetails?: string | null;
  Data?: T | null;
}

export class SumitError extends Error {}

async function call<T>(env: Env, path: string, body: Record<string, unknown>): Promise<T> {
  const Credentials = credentials(env);
  if (!Credentials) throw new SumitError("SUMIT is not configured");
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ Credentials, ...body }),
  });
  if (!res.ok) throw new SumitError(`SUMIT ${path} HTTP ${res.status}`);
  const out = (await res.json()) as SumitResponse<T>;
  if (out.Status !== 0 || !out.Data) {
    console.error("[sumit]", path, out.Status, out.UserErrorMessage, out.TechnicalErrorDetails);
    throw new SumitError(out.UserErrorMessage || `SUMIT ${path} failed`);
  }
  return out.Data;
}

/** Agorot → shekels with 2 decimals. */
const ils = (agorot: number) => Math.round(agorot) / 100;

export interface SumitLine {
  name: string;
  sku?: string;
  /** Unit price in agorot, VAT included. */
  unitPrice: number;
  qty: number;
}

/** The lines SUMIT puts on the invoice for a web order: products, delivery and crane. */
export function orderLines(order: Order): SumitLine[] {
  const lines: SumitLine[] = order.items.map((i) => ({ name: `${i.unitLabel ? `${i.name} (${i.unitLabel})` : i.name}${i.note ? ` – ${i.note}` : ""}`.slice(0, 200), sku: i.sku, unitPrice: i.price, qty: i.qty }));
  if (order.totals.delivery > 0) lines.push({ name: "משלוח", unitPrice: order.totals.delivery, qty: 1 });
  if (order.totals.crane > 0) lines.push({ name: "פריקה במנוף", unitPrice: order.totals.crane, qty: 1 });
  return lines;
}

export interface BeginPaymentInput {
  order: Order;
  lines: SumitLine[];
  /** Our reference, returned to us and kept on the SUMIT payment (order number). */
  externalId: string;
  description: string;
  successUrl: string;
  cancelUrl: string;
}

/** Creates the hosted payment page and returns its URL (valid for a limited time). */
export async function beginPayment(env: Env, input: BeginPaymentInput): Promise<string> {
  const c = input.order.customer;
  const f = input.order.fulfilment;
  const data = await call<{ RedirectURL?: string }>(env, "/billing/payments/beginredirect/", {
    Customer: {
      Name: c.company || c.name,
      Phone: c.phone,
      ...(c.email ? { EmailAddress: c.email } : {}),
      ...(c.taxId ? { CompanyNumber: c.taxId } : {}),
      ...(f.city ? { City: f.city } : {}),
      ...(f.address ? { Address: f.address } : {}),
    },
    Items: input.lines.map((l) => ({
      Item: { Name: l.name.slice(0, 200), ...(l.sku ? { SKU: l.sku } : {}) },
      Quantity: l.qty,
      UnitPrice: ils(l.unitPrice),
    })),
    VATIncluded: true,
    ExternalIdentifier: input.externalId,
    DocumentDescription: input.description,
    RedirectURL: input.successUrl,
    CancelRedirectURL: input.cancelUrl,
    ...(c.email ? { SendUpdateByEmailAddress: c.email } : {}),
    ExpirationHours: 2,
  });
  if (!data.RedirectURL || !/^https:\/\//.test(data.RedirectURL)) throw new SumitError("SUMIT returned no payment page");
  return data.RedirectURL;
}

export interface SumitPayment {
  ID: number;
  ValidPayment: boolean;
  Status?: string | null;
  StatusDescription?: string | null;
  Amount: number;
  AuthNumber?: string | null;
  ExternalIdentifier?: string | null;
  DocumentID?: number;
  PaymentMethod?: { CreditCard_LastDigits?: string | null } | null;
}

export async function getPayment(env: Env, paymentId: number): Promise<SumitPayment> {
  const data = await call<{ Payment?: SumitPayment }>(env, "/billing/payments/get/", { PaymentID: paymentId });
  if (!data.Payment) throw new SumitError("SUMIT payment not found");
  return data.Payment;
}

/** A payment counts only if SUMIT says it is valid, it is ours, and the full amount was paid. */
export function paymentMatches(p: SumitPayment, externalId: string, amountAgorot: number): boolean {
  return p.ValidPayment === true && (p.ExternalIdentifier ?? "") === externalId && Math.round(p.Amount * 100) >= Math.round(amountAgorot);
}
