// Turns the nitro-generated Worker config into a *preview* config:
// separate Worker name, shop-preview.melton-g.com (shop.melton-g.com stays untouched) + workers.dev,
// and a noindex header so search engines skip the preview.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

const src = ".output/server/wrangler.json";
const out = ".output/server/wrangler.preview.json";

const config = JSON.parse(readFileSync(src, "utf8"));
config.name = "melton-shop-preview";
// Own subdomain (not shop.melton-g.com) so one Cloudflare Access app can protect /admin on both.
config.routes = [{ pattern: "shop-preview.melton-g.com", custom_domain: true }];
config.workers_dev = true;
config.vars = { ...(config.vars ?? {}), MELTON_NOINDEX: "1", SITE_URL: "https://shop-preview.melton-g.com" };
// No daily cron on the preview (no duplicate emails); the admin "send now" endpoint still works.
delete config.triggers;
// Separate database so test orders never touch production data.
config.d1_databases = [
  { binding: "DB", database_name: "melton-shop-preview", database_id: "461448c2-8ee2-4a80-b120-798b75e63013", migrations_dir: "../../worker/db/migrations" },
];
writeFileSync(out, JSON.stringify(config, null, 2));

appendFileSync(".output/public/_headers", "\n/*\n  X-Robots-Tag: noindex, nofollow\n");
console.log(`wrote ${out} (worker "${config.name}", shop-preview.melton-g.com + workers.dev)`);
