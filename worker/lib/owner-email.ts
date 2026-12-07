// Emails to the store owner (not customers). Sending goes through a hook the Worker entry
// (worker/entry/cron-entry.mjs) installs, because Cloudflare's EmailMessage lives in that plain-JS
// entry, outside the nitro bundle. Failures are logged and never break the request.
import type { Order } from "@/types/order";
import { NEEDED_WHEN_LABELS } from "@/types/order";

export interface OwnerMail {
  subject: string;
  html: string;
  text: string;
}

type SendHook = (mail: OwnerMail) => Promise<void>;

export async function sendOwnerEmail(mail: OwnerMail): Promise<boolean> {
  const send = (globalThis as { __meltonSendOwnerEmail?: SendHook }).__meltonSendOwnerEmail;
  if (!send) return false;
  try {
    await send(mail);
    return true;
  } catch (e) {
    console.error("[owner-email] send failed", e);
    return false;
  }
}

const ils = (agorot: number) => `₪${new Intl.NumberFormat("he-IL", { maximumFractionDigits: 2 }).format(agorot / 100)}`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export function buildNewOrderEmail(order: Order, origin: string): OwnerMail {
  const c = order.customer;
  const f = order.fulfilment;
  const where = f.method === "delivery" ? `משלוח · ${[f.city, f.address].filter(Boolean).join(", ")}` : "איסוף עצמי";
  // "Today" orders stand out: the store tries to deliver the same day.
  const when = f.when === "today" ? ` · ⚡ דחוף – להיום${f.date ? ` (${f.date})` : ""}` : f.when === "flexible" || !f.when ? (f.date ? ` · ${f.date}` : " · גמיש – לתאם בטלפון") : ` · ${NEEDED_WHEN_LABELS[f.when]}${f.date ? ` (${f.date})` : ""}`;
  const subject = `${f.when === "today" ? "⚡ דחוף להיום · " : ""}הזמנה חדשה ${order.number} · ${c.name} · ${ils(order.totals.total)}`;
  const admin = `${origin}/admin`;
  const track = `${origin}/track/${order.token}`;

  const text = [
    `הזמנה חדשה באתר — ${order.number}`,
    `לקוח: ${c.name}${c.company ? ` (${c.company})` : ""} · ${c.phone}${c.email ? ` · ${c.email}` : ""}`,
    `${where}${when}`,
    f.notes ? `הערות: ${f.notes}` : "",
    "",
    ...order.items.map((i) => `• ${i.name} × ${i.qty} ${i.unitLabel} — ${ils(i.price * i.qty)}${i.note ? `
  ${i.note}` : ""}`),
    "",
    `מוצרים: ${ils(order.totals.subtotal)} · משלוח: ${ils(order.totals.delivery)}${order.totals.crane ? ` · מנוף: ${ils(order.totals.crane)}` : ""}`,
    `סה״כ: ${ils(order.totals.total)}`,
    "",
    `לניהול: ${admin}`,
    `קישור המעקב של הלקוח: ${track}`,
  ]
    .filter((l, i, a) => l !== "" || a[i - 1] !== "")
    .join("\n");

  const cell = "padding:8px;border-bottom:1px solid #e5e7eb";
  const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f9fafb;font-family:Arial,Helvetica,sans-serif;direction:rtl;text-align:right">
<div style="max-width:640px;margin:0 auto;padding:24px;background:#ffffff">
<h1 style="font-size:20px;margin:0 0 12px;color:#111827">הזמנה חדשה באתר — ${esc(order.number)}</h1>
<p style="margin:0 0 4px;font-size:15px"><strong>${esc(c.name)}</strong>${c.company ? ` · ${esc(c.company)}` : ""}</p>
<p style="margin:0 0 4px;font-size:15px"><a href="tel:${esc(c.phone)}" style="color:#9a3412"><bdi dir="ltr">${esc(c.phone)}</bdi></a>${c.email ? ` · ${esc(c.email)}` : ""}</p>
<p style="margin:0 0 4px;font-size:15px">${esc(where + when)}</p>
${f.notes ? `<p style="margin:0 0 4px;font-size:15px">הערות: ${esc(f.notes)}</p>` : ""}
<table role="table" style="width:100%;border-collapse:collapse;font-size:14px;margin-top:16px">
<thead><tr><th style="text-align:right;padding:8px;background:#f3f4f6">מוצר</th><th style="text-align:right;padding:8px;background:#f3f4f6">כמות</th><th style="text-align:right;padding:8px;background:#f3f4f6">סכום</th></tr></thead>
<tbody>${order.items.map((i) => `<tr><td style="${cell}">${esc(i.name)}${i.note ? `<br><b>${esc(i.note)}</b>` : ""}</td><td style="${cell}">${i.qty} ${esc(i.unitLabel)}</td><td style="${cell}">${ils(i.price * i.qty)}</td></tr>`).join("")}</tbody></table>
<p style="margin:16px 0 0;font-size:14px;color:#4b5563">מוצרים ${ils(order.totals.subtotal)} · משלוח ${ils(order.totals.delivery)}${order.totals.crane ? ` · מנוף ${ils(order.totals.crane)}` : ""}</p>
<p style="margin:4px 0 0;font-size:20px;font-weight:700">סה״כ ${ils(order.totals.total)}</p>
<p style="margin:24px 0 0"><a href="${esc(admin)}" style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700">לניהול ההזמנה</a></p>
</div></body></html>`;

  return { subject, html, text };
}
