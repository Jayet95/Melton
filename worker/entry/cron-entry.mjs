// Worker entry wrapper (copied next to nitro's .output/server/index.mjs by scripts/add-cron-entry.mjs).
// Adds the daily-report cron and email sending around the site's Worker. Plain JS: the output is
// deployed with no_bundle, so this file runs as-is.
// Why a wrapper: nitro lazy-loads src/server.ts, so a scheduled hook registered there would not exist
// on a cold cron isolate. The report itself is built by /api/admin/reports/daily (worker/routes/reports.ts).
import { EmailMessage } from "cloudflare:email";

import app from "./index.mjs";

const REPORT_PATH = "/api/admin/reports/daily";
const SEND_PATH = "/api/admin/reports/daily/send";

function cronToken() {
  const g = globalThis;
  if (!g.__meltonCronToken) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    g.__meltonCronToken = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return g.__meltonCronToken;
}

function b64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const wrap76 = (s) => s.replace(/.{1,76}/g, "$&\r\n");
// RFC 2047: encoded words stay ≤75 chars, so long Hebrew headers are split and folded.
const encWord = (s) => {
  const chars = Array.from(s);
  const words = [];
  for (let i = 0; i < chars.length; i += 15) words.push(`=?UTF-8?B?${b64(chars.slice(i, i + 15).join(""))}?=`);
  return words.join("\r\n ");
};

function buildMime({ from, fromName, to, subject, text, html }) {
  const boundary = `melton-${crypto.randomUUID()}`;
  const domain = from.split("@")[1] || "melton-g.com";
  return [
    `From: ${encWord(fromName)} <${from}>`,
    `To: <${to}>`,
    `Subject: ${encWord(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(b64(text)),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(b64(html)),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

async function sendReport(env, report, fromName = "מלטון – דוח יומי") {
  if (!env.REPORT_EMAIL || !env.REPORT_FROM || !env.REPORT_TO) throw new Error("Report email is not configured (REPORT_EMAIL / REPORT_FROM / REPORT_TO)");
  const raw = buildMime({ from: env.REPORT_FROM, fromName, to: env.REPORT_TO, subject: report.subject, text: report.text, html: report.html });
  await env.REPORT_EMAIL.send(new EmailMessage(env.REPORT_FROM, env.REPORT_TO, raw));
}

async function readReport(response) {
  if (!response.ok) throw new Error(`report endpoint ${response.status}: ${await response.text()}`);
  return response.json();
}

async function runDailyReport(env, ctx) {
  const base = env.SITE_URL || "https://shop.melton-g.com";
  const headers = { "x-melton-cron": cronToken() };
  const report = await readReport(await app.fetch(new Request(base + REPORT_PATH, { headers }), env, ctx));
  await sendReport(env, report);
  const mark = await app.fetch(
    new Request(base + REPORT_PATH + "/mark", { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ until: report.until }) }),
    env,
    ctx,
  );
  if (!mark.ok) throw new Error(`mark ${mark.status}`);
  console.log("[daily-report] sent", JSON.stringify(report.stats));
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });

export default {
  ...app,
  async fetch(request, env, ctx) {
    // Lets the API (worker/lib/owner-email.ts) email the owner, e.g. on a new order.
    globalThis.__meltonSendOwnerEmail = (mail) => sendReport(env, mail, "אתר מלטון – הזמנות");
    const url = new URL(request.url);
    if (url.pathname === SEND_PATH) {
      if (request.method !== "POST") return json({ error: "הנתיב לא נמצא" }, 405);
      const origin = request.headers.get("origin");
      if (origin && origin !== url.origin) return json({ error: "בקשה ממקור לא מורשה" }, 403);
      // Same headers (Access JWT / cookie) → the report endpoint enforces the admin permission.
      const res = await app.fetch(new Request(url.origin + REPORT_PATH, { headers: request.headers }), env, ctx);
      if (!res.ok) return res;
      try {
        await sendReport(env, await res.json());
        return json({ sent: true });
      } catch (e) {
        console.error("[daily-report] send failed", e);
        return json({ error: "שליחת הדוח נכשלה" }, 502);
      }
    }
    return app.fetch(request, env, ctx);
  },
  async scheduled(controller, env, ctx) {
    globalThis.__env__ = env;
    ctx.waitUntil(runDailyReport(env, ctx).catch((e) => console.error("[daily-report] failed", e)));
  },
};
