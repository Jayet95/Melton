// Customer sign-in with Google (OAuth 2.0 authorization-code flow) and cookie sessions.
// Needs GOOGLE_CLIENT_ID (var) and GOOGLE_CLIENT_SECRET (secret). The redirect URI is
// `${origin}/api/auth/google/callback` and must be listed on the Google OAuth client.
import type { CustomerProfile } from "@/types/account";

import type { Env } from "./d1";
import { newId, nowIso } from "./http";
import type { Store } from "./store";

const SESSION_COOKIE = "melton_session";
const STATE_COOKIE = "melton_oauth";
const SESSION_DAYS = 60;

function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

function cookie(name: string, value: string, maxAge: number, path = "/"): string {
  return `${name}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function randomHex(bytes: number): string {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, "0")).join("");
}

/** Only same-site paths ("/account", "/checkout"), never "//evil.com" or absolute URLs. */
export function safeNext(next: string | null): string {
  return next && /^\/(?!\/)[\w\-/?=&%.#]*$/.test(next) ? next : "/account";
}

function redirect(location: string, cookies: string[] = []): Response {
  const headers = new Headers({ location, "cache-control": "no-store" });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(null, { status: 302, headers });
}

const clientId = (env: Env) => (typeof env["GOOGLE_CLIENT_ID"] === "string" ? (env["GOOGLE_CLIENT_ID"] as string) : "");
const clientSecret = (env: Env) => (typeof env["GOOGLE_CLIENT_SECRET"] === "string" ? (env["GOOGLE_CLIENT_SECRET"] as string) : "");

/** GET /api/auth/google?next=/account — sends the browser to Google's sign-in. */
export function startGoogleSignIn(request: Request, env: Env, url: URL): Response {
  if (!clientId(env) || !clientSecret(env)) return redirect("/account?login=unavailable");
  const state = randomHex(16);
  const next = safeNext(url.searchParams.get("next"));
  const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  google.search = new URLSearchParams({
    client_id: clientId(env),
    redirect_uri: `${url.origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  }).toString();
  return redirect(google.toString(), [cookie(STATE_COOKIE, `${state}.${encodeURIComponent(next)}`, 600, "/api/auth")]);
}

/** GET /api/auth/google/callback — exchanges the code, signs the customer in, returns to `next`. */
export async function finishGoogleSignIn(request: Request, env: Env, url: URL, store: Store): Promise<Response> {
  const [state, nextEnc] = (readCookie(request, STATE_COOKIE) ?? "").split(".");
  const next = safeNext(decodeURIComponent(nextEnc ?? ""));
  const clearState = cookie(STATE_COOKIE, "", 0, "/api/auth");
  const fail = (reason: string) => redirect(`/account?login=${reason}`, [clearState]);
  if (url.searchParams.get("error")) return fail("cancelled");
  const code = url.searchParams.get("code");
  if (!code || !state || url.searchParams.get("state") !== state) return fail("failed");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId(env),
      client_secret: clientSecret(env),
      redirect_uri: `${url.origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return fail("failed");
  const { id_token } = (await tokenRes.json()) as { id_token?: string };
  // The ID token came straight from Google's token endpoint over TLS, so its claims can be used
  // without a signature check (Google's guidance); we still check audience, issuer and expiry.
  const claims = parseJwtPayload(id_token);
  if (
    !claims ||
    claims.aud !== clientId(env) ||
    !["accounts.google.com", "https://accounts.google.com"].includes(claims.iss ?? "") ||
    !claims.exp ||
    claims.exp * 1000 < Date.now() ||
    !claims.sub ||
    !claims.email ||
    claims.email_verified !== true
  ) {
    return fail("failed");
  }

  const email = claims.email.toLowerCase();
  const existing = await store.getCustomerByGoogle(claims.sub, email);
  const customer: CustomerProfile = existing ?? {
    id: newId("c"),
    email,
    name: claims.name ?? "",
    phone: "",
    company: "",
    taxId: "",
    addresses: [],
    createdAt: nowIso(),
  };
  if (existing && existing.email !== email) customer.email = email;

  const token = randomHex(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  await store.commit(store.putCustomer(customer, claims.sub), store.putSession(await sha256(token), customer.id, expires));
  return redirect(next, [clearState, cookie(SESSION_COOKIE, token, SESSION_DAYS * 86400)]);
}

function parseJwtPayload(jwt: string | undefined): { aud?: string; iss?: string; exp?: number; sub?: string; email?: string; email_verified?: boolean; name?: string } | null {
  const part = jwt?.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/** The signed-in customer, or null. */
export async function currentCustomer(request: Request, store: Store): Promise<CustomerProfile | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const id = await store.sessionCustomerId(await sha256(token));
  return id ? store.getCustomer(id) : null;
}

/** POST /api/auth/logout */
export async function signOut(request: Request, store: Store): Promise<Response> {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) await store.deleteSession(await sha256(token)).run();
  return new Response(null, { status: 204, headers: { "set-cookie": cookie(SESSION_COOKIE, "", 0), "cache-control": "no-store" } });
}
