// Melton API — mounted under /api/* by src/server.ts (the site's Worker entry).
// Everything else on the domain is the TanStack Start site.

export interface ApiEnv {
  // D1 / R2 / secrets bindings get added here as the backend grows.
  [key: string]: unknown;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export function isApiRequest(request: Request): boolean {
  return new URL(request.url).pathname.startsWith("/api/");
}

export async function handleApi(request: Request, _env: ApiEnv): Promise<Response> {
  const { pathname } = new URL(request.url);

  if (pathname === "/api/health") {
    return json({ ok: true, service: "melton-shop", time: new Date().toISOString() });
  }

  return json({ error: { code: "not_found", message: "הנתיב לא נמצא" } }, 404);
}
