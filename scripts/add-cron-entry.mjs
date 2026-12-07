// After `vite build`: put worker/entry/cron-entry.mjs next to nitro's index.mjs and make it the
// Worker's main, so the deployed Worker also has the daily-report cron (see that file for why).
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";

const cfgPath = ".output/server/wrangler.json";
copyFileSync("worker/entry/cron-entry.mjs", ".output/server/cron-entry.mjs");

const config = JSON.parse(readFileSync(cfgPath, "utf8"));
const source = JSON.parse(
  readFileSync("wrangler.jsonc", "utf8")
    .replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, str) => str ?? "")
    .replace(/,(\s*[}\]])/g, "$1"),
);
config.main = "cron-entry.mjs";
// nitro may not carry these over from wrangler.jsonc; copy them explicitly.
for (const key of ["triggers", "send_email"]) if (source[key] && !config[key]) config[key] = source[key];
config.vars = { ...(source.vars ?? {}), ...(config.vars ?? {}) };
writeFileSync(cfgPath, JSON.stringify(config, null, 2));
console.log(`main → cron-entry.mjs (crons: ${JSON.stringify(config.triggers?.crons ?? [])})`);
