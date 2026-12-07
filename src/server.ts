import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
// Melton's own Cloudflare API (worker/api.ts) shares this Worker under /api/*.
import { handleApi, isApiRequest, type ApiEnv } from "../worker/api";
import { runWithRequest } from "../worker/ssr-fetch";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // On Cloudflare, nitro keeps the Worker bindings (vars, D1, R2…) in globalThis.__env__
    // rather than passing them here; in Lovable's dev server neither exists.
    const bindings = ((globalThis as { __env__?: ApiEnv }).__env__ ?? env ?? {}) as ApiEnv;
    if (isApiRequest(request)) {
      return handleApi(request, bindings);
    }
    // Search-engine files live at the site root but are built by the API.
    const { pathname } = new URL(request.url);
    if (pathname === "/sitemap.xml" || pathname === "/google-feed.xml" || pathname.startsWith("/media/")) {
      const apiUrl = new URL(request.url);
      apiUrl.pathname = `/api${pathname}`;
      return handleApi(new Request(apiUrl, request), bindings);
    }
    try {
      const handler = await getServerEntry();
      const response = await normalizeCatastrophicSsrResponse(await runWithRequest(request, bindings, () => handler.fetch(request, env, ctx)));
      // Preview Worker only (scripts/preview-config.mjs sets MELTON_NOINDEX): keep it out of search.
      if (bindings["MELTON_NOINDEX"]) {
        const tagged = new Response(response.body, response);
        tagged.headers.set("X-Robots-Tag", "noindex, nofollow");
        return tagged;
      }
      return response;
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
