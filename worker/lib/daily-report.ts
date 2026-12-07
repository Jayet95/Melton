// Daily summary email for the owner: what happened since the last report, and what needs action now.
// Built here (data + Hebrew HTML/text); sent by worker/entry/cron-entry.mjs through Cloudflare Email.
import { STATUS_LABELS } from "@/lib/order-status";
import type { AdminProduct, QuoteRequest } from "@/types/admin";
import type { Order } from "@/types/order";
import type { PaymentRequest } from "@/types/payment-request";

const TZ = "Asia/Jerusalem";

export interface ReportData {
  since: string;
  until: string;
  orders: Order[];
  paymentRequests: PaymentRequest[];
  quotes: QuoteRequest[];
  messages: { id: string; at: string; kind: string; name: string }[];
  products: AdminProduct[];
}

export interface DailyReport {
  subject: string;
  html: string;
  text: string;
  until: string;
  stats: {
    newOrders: number;
    newOrdersTotal: number;
    paidOrders: number;
    paidTotal: number;
    newQuotes: number;
    newMessages: number;
    pendingPayment: number;
    notSeen: number;
    ready: number;
    deliveriesTomorrow: number;
    openPaymentRequests: number;
    callbacks: number;
    outOfStock: number;
    lowStock: number;
  };
}

/** YYYY-MM-DD of an instant in Israel time. */
export function israelDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

const ils = (agorot: number) => `₪${new Intl.NumberFormat("he-IL", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(agorot / 100)}`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
const time = (iso: string) => new Intl.DateTimeFormat("he-IL", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const inWindow = (iso: string | null | undefined, since: string, until: string) => !!iso && iso > since && iso <= until;
const OPEN = new Set(["cancelled", "refunded", "delivered"]);

export function buildDailyReport(data: ReportData, origin: string): DailyReport {
  const { since, until } = data;
  const now = new Date(until);
  const tomorrow = israelDate(new Date(now.getTime() + 24 * 3600_000));

  const newOrders = data.orders.filter((o) => inWindow(o.createdAt, since, until));
  const paidOrders = data.orders.filter((o) => inWindow(o.payment.paidAt, since, until) && o.status !== "cancelled" && o.status !== "refunded");
  const active = data.orders.filter((o) => !OPEN.has(o.status));
  const pendingPayment = active.filter((o) => o.status === "pending_payment");
  const notSeen = active.filter((o) => o.status === "paid");
  const ready = active.filter((o) => o.status === "ready");
  const deliveriesTomorrow = active.filter((o) => o.fulfilment.date === tomorrow);
  const openRequests = data.paymentRequests.filter((r) => r.status === "sent" || r.status === "opened");
  const callbacks = openRequests.filter((r) => r.callbackRequestedAt);
  const newQuotes = data.quotes.filter((q) => inWindow(q.createdAt, since, until));
  const openQuotes = data.quotes.filter((q) => q.status === "new");
  const newMessages = data.messages.filter((m) => inWindow(m.at, since, until));
  const activeProducts = data.products.filter((p) => p.status === "active");
  const outOfStock = activeProducts.filter((p) => p.stockQty <= 0 && !p.allowBackorder);
  const lowStock = activeProducts.filter((p) => p.stockQty > 0 && p.stockQty <= p.lowStockThreshold);

  const sum = (os: Order[]) => os.reduce((s, o) => s + o.totals.total, 0);
  const stats: DailyReport["stats"] = {
    newOrders: newOrders.length,
    newOrdersTotal: sum(newOrders),
    paidOrders: paidOrders.length,
    paidTotal: sum(paidOrders),
    newQuotes: newQuotes.length,
    newMessages: newMessages.length,
    pendingPayment: pendingPayment.length,
    notSeen: notSeen.length,
    ready: ready.length,
    deliveriesTomorrow: deliveriesTomorrow.length,
    openPaymentRequests: openRequests.length,
    callbacks: callbacks.length,
    outOfStock: outOfStock.length,
    lowStock: lowStock.length,
  };

  const dateLabel = new Intl.DateTimeFormat("he-IL", { timeZone: TZ, weekday: "long", day: "numeric", month: "numeric", year: "numeric" }).format(now);
  const subject = `דוח יומי מלטון · ${dateLabel} · ${stats.newOrders} הזמנות חדשות${stats.newOrders ? ` (${ils(stats.newOrdersTotal)})` : ""}`;
  const admin = `${origin}/admin`;

  // ---------- Text ----------
  const t: string[] = [`דוח יומי — מלטון מסחר וחומרי בנייה`, dateLabel, `תקופה: ${time(since)} עד ${time(until)}`, ""];
  t.push("סיכום", `• הזמנות חדשות: ${stats.newOrders} (${ils(stats.newOrdersTotal)})`, `• תשלומים שהתקבלו: ${stats.paidOrders} (${ils(stats.paidTotal)})`, `• בקשות הצעת מחיר חדשות: ${stats.newQuotes}`, `• פניות חדשות: ${stats.newMessages}`, "");
  t.push("דורש טיפול עכשיו", `• ממתינות לתשלום: ${stats.pendingPayment}`, `• שולמו ועוד לא נצפו: ${stats.notSeen}`, `• מוכנות לאיסוף/משלוח: ${stats.ready}`, `• משלוחים מחר (${tomorrow}): ${stats.deliveriesTomorrow}`, `• דרישות תשלום פתוחות: ${stats.openPaymentRequests}${stats.callbacks ? ` (${stats.callbacks} ביקשו שיחזרו אליהם)` : ""}`, `• הצעות מחיר שלא טופלו: ${openQuotes.length}`, "");
  if (newOrders.length) {
    t.push("הזמנות חדשות");
    for (const o of newOrders) t.push(`• ${o.number} · ${o.customer.name} · ${ils(o.totals.total)} · ${STATUS_LABELS[o.status]}`);
    t.push("");
  }
  if (deliveriesTomorrow.length) {
    t.push("משלוחים/איסופים מחר");
    for (const o of deliveriesTomorrow) t.push(`• ${o.number} · ${o.customer.name} · ${o.fulfilment.method === "delivery" ? o.fulfilment.city ?? "" : "איסוף עצמי"} · ${STATUS_LABELS[o.status]}`);
    t.push("");
  }
  if (outOfStock.length || lowStock.length) {
    t.push("מלאי");
    for (const p of outOfStock.slice(0, 20)) t.push(`• אזל: ${p.name} (${p.sku})`);
    for (const p of lowStock.slice(0, 20)) t.push(`• נמוך: ${p.name} (${p.sku}) — ${p.stockQty}`);
    t.push("");
  }
  t.push(`לניהול: ${admin}`);

  // ---------- HTML ----------
  const tile = (label: string, value: string, warn = false) =>
    `<td style="padding:6px"><div style="border:1px solid #e5e7eb;border-radius:8px;padding:12px;background:${warn ? "#fff7ed" : "#ffffff"}"><div style="font-size:13px;color:#4b5563">${esc(label)}</div><div style="font-size:22px;font-weight:700;color:#111827">${esc(value)}</div></div></td>`;
  const row = (cells: string[]) => `<tr>${cells.map((c) => `<td style="padding:8px;border-bottom:1px solid #e5e7eb">${c}</td>`).join("")}</tr>`;
  const table = (head: string[], rows: string[]) =>
    `<table role="table" style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr>${head.map((h) => `<th style="text-align:right;padding:8px;background:#f3f4f6">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;
  const h2 = (s: string) => `<h2 style="font-size:17px;margin:24px 0 8px;color:#111827">${esc(s)}</h2>`;
  const attention: [string, number][] = [
    ["ממתינות לתשלום", stats.pendingPayment],
    ["שולמו ועוד לא נצפו", stats.notSeen],
    ["מוכנות לאיסוף/משלוח", stats.ready],
    [`משלוחים מחר`, stats.deliveriesTomorrow],
    ["דרישות תשלום פתוחות", stats.openPaymentRequests],
    ["ביקשו שיחזרו אליהם", stats.callbacks],
    ["הצעות מחיר שלא טופלו", openQuotes.length],
  ];

  let body = `<h1 style="font-size:20px;margin:0 0 4px;color:#111827">דוח יומי — מלטון מסחר וחומרי בנייה</h1>
<p style="margin:0 0 16px;color:#4b5563;font-size:14px">${esc(dateLabel)} · ${esc(time(since))} עד ${esc(time(until))}</p>
<table role="presentation" style="width:100%;border-collapse:collapse"><tr>${tile("הזמנות חדשות", `${stats.newOrders} · ${ils(stats.newOrdersTotal)}`)}${tile("תשלומים שהתקבלו", `${stats.paidOrders} · ${ils(stats.paidTotal)}`)}</tr>
<tr>${tile("בקשות הצעת מחיר", String(stats.newQuotes))}${tile("פניות", String(stats.newMessages))}</tr></table>`;
  body += h2("דורש טיפול עכשיו");
  body += `<ul style="margin:0;padding-inline-start:20px;font-size:15px;line-height:1.8">${attention.map(([l, n]) => `<li>${esc(l)}: <strong style="color:${n ? "#9a3412" : "#111827"}">${n}</strong></li>`).join("")}</ul>`;
  if (newOrders.length) {
    body += h2("הזמנות חדשות");
    body += table(["הזמנה", "לקוח", "סכום", "סטטוס"], newOrders.map((o) => row([esc(o.number), esc(o.customer.name), ils(o.totals.total), esc(STATUS_LABELS[o.status])])));
  }
  if (deliveriesTomorrow.length) {
    body += h2(`משלוחים ואיסופים מחר (${tomorrow})`);
    body += table(["הזמנה", "לקוח", "יעד", "סטטוס"], deliveriesTomorrow.map((o) => row([esc(o.number), esc(o.customer.name), esc(o.fulfilment.method === "delivery" ? `${o.fulfilment.city ?? ""} ${o.fulfilment.address ?? ""}`.trim() : "איסוף עצמי"), esc(STATUS_LABELS[o.status])])));
  }
  if (outOfStock.length || lowStock.length) {
    body += h2("מלאי");
    body += table(["מוצר", "מק״ט", "מלאי"], [
      ...outOfStock.slice(0, 20).map((p) => row([esc(p.name), esc(p.sku), `<strong style="color:#b91c1c">אזל</strong>`])),
      ...lowStock.slice(0, 20).map((p) => row([esc(p.name), esc(p.sku), `נמוך · ${p.stockQty}`])),
    ]);
  }
  body += `<p style="margin:28px 0 0"><a href="${esc(admin)}" style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700">לניהול האתר</a></p>`;

  const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f9fafb;font-family:Arial,Helvetica,sans-serif;direction:rtl;text-align:right">
<div style="max-width:640px;margin:0 auto;padding:24px;background:#ffffff">${body}</div></body></html>`;

  return { subject, html, text: t.join("\n"), until, stats };
}
