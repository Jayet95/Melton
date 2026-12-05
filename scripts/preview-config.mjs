// Turns the nitro-generated Worker config into a *preview* config:
// separate Worker name, no custom domain (shop.melton-g.com stays untouched), workers.dev URL,
// and a noindex header so search engines skip the preview.
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";

const src = ".output/server/wrangler.json";
const out = ".output/server/wrangler.preview.json";

const config = JSON.parse(readFileSync(src, "utf8"));
config.name = "melton-shop-preview";
delete config.routes;
config.workers_dev = true;
config.vars = { ...(config.vars ?? {}), MELTON_NOINDEX: "1" };
writeFileSync(out, JSON.stringify(config, null, 2));

appendFileSync(".output/public/_headers", "\n/*\n  X-Robots-Tag: noindex, nofollow\n");
console.log(`wrote ${out} (worker "${config.name}", workers.dev only)`);
