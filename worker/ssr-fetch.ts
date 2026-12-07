// During server-side rendering the app's data layer (src/lib/api.ts) calls fetch("/api/...") with a
// relative URL, which a Worker can't resolve. This routes those calls straight into handleApi()
// in-process (no network hop), forwarding the visitor's Access cookie/JWT so admin pages render
// as the signed-in user. Outside SSR, or for any other URL, fetch is untouched.
import { AsyncLocalStorage } from "node:async_hooks";

import "@/lib/i18n";

import { handleApi, type ApiEnv } from "./api";

const als = new AsyncLocalStorage<{ request: Request; env: ApiEnv }>();
let installed = false;

function install() {
  if (installed) return;
  installed = true;
  const original = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const ctx = als.getStore();
    if (ctx && typeof input === "string" && input.startsWith("/api/")) {
      const headers = new Headers(init?.headers);
      for (const name of ["cookie", "cf-access-jwt-assertion"]) {
        const value = ctx.request.headers.get(name);
        if (value && !headers.has(name)) headers.set(name, value);
      }
      return handleApi(new Request(new URL(input, ctx.request.url), { ...init, headers }), ctx.env);
    }
    return original(input, init);
  }) as typeof fetch;
}

export function runWithRequest<T>(request: Request, env: ApiEnv, fn: () => T): T {
  install();
  // Lets shared code (src/lib/i18n) read the rendered request's cookies.
  globalThis.__meltonSsrRequest ??= () => als.getStore()?.request;
  return als.run({ request, env }, fn);
}
