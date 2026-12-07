// Daily owner report. Called by an admin (Cloudflare Access) or by the cron wrapper
// (worker/entry/cron-entry.mjs), which proves itself with a per-isolate random token.
import { requirePermission } from "../lib/auth";
import { buildDailyReport } from "../lib/daily-report";
import { HttpError, json, nowIso, readJson } from "../lib/http";
import type { Ctx } from "./public";

const LAST_SENT = "dailyReport.lastSentAt";

function isCron(request: Request): boolean {
  const token = (globalThis as { __meltonCronToken?: string }).__meltonCronToken;
  const sent = request.headers.get("x-melton-cron");
  return !!token && token.length >= 32 && sent === token;
}

async function authorize({ request, env, store }: Ctx) {
  if (isCron(request)) return;
  await requirePermission(request, env, store, "settings.manage");
}

export async function getDailyReport(ctx: Ctx) {
  await authorize(ctx);
  const { store, url } = ctx;
  const until = nowIso();
  const since = await store.getKv<string>(LAST_SENT, new Date(Date.now() - 24 * 3600_000).toISOString());
  await store.expirePaymentRequests();
  const [orders, paymentRequests, quotes, messages, products] = await Promise.all([
    store.listOrders(),
    store.listPaymentRequests(),
    store.listQuotes(),
    store.listMessagesSince(since),
    store.listProducts(),
  ]);
  return json(buildDailyReport({ since, until, orders, paymentRequests, quotes, messages, products }, url.origin));
}

export async function markDailyReportSent(ctx: Ctx) {
  await authorize(ctx);
  const { until } = await readJson<{ until?: string }>(ctx.request);
  if (!until || Number.isNaN(Date.parse(until))) throw new HttpError(400, "תאריך לא תקין");
  await ctx.store.putKv(LAST_SENT, until).run();
  return json({ ok: true, lastSentAt: until });
}
