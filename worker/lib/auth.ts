// Admin identity: Cloudflare Access puts a signed JWT in the `Cf-Access-Jwt-Assertion` header
// (and the CF_Authorization cookie). We verify it against the team's public keys, then look the
// email up in the `users` table for the role.
import { can, type Permission } from "@/lib/admin/permissions";
import type { AdminMe } from "@/types/admin";

import type { Env } from "./d1";
import { HttpError } from "./http";
import type { Store } from "./store";

interface Jwk {
  kid: string;
  kty: string;
  n: string;
  e: string;
  alg?: string;
}

const keyCache = new Map<string, { keys: Jwk[]; at: number }>();

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=");
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function teamKeys(teamDomain: string): Promise<Jwk[]> {
  const cached = keyCache.get(teamDomain);
  if (cached && Date.now() - cached.at < 3600_000) return cached.keys;
  const res = await fetch(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new HttpError(503, "שירות ההתחברות לא זמין כרגע");
  const { keys } = (await res.json()) as { keys: Jwk[] };
  keyCache.set(teamDomain, { keys, at: Date.now() });
  return keys;
}

function readCookie(request: Request, name: string): string | null {
  const cookie = request.headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

/** Returns the verified Access email, or null when there is no valid token. */
export async function verifyAccessEmail(request: Request, env: Env): Promise<string | null> {
  const team = env.ACCESS_TEAM_DOMAIN;
  const aud = env.ACCESS_AUD;
  if (!team || !aud) return null;
  const token = request.headers.get("cf-access-jwt-assertion") ?? readCookie(request, "CF_Authorization");
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, p, s] = parts as [string, string, string];
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h))) as { kid?: string; alg?: string };
  if (header.alg !== "RS256") return null;
  const jwk = (await teamKeys(team)).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(s), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) return null;
  const claims = JSON.parse(new TextDecoder().decode(b64urlToBytes(p))) as { aud?: string | string[]; exp?: number; iss?: string; email?: string };
  const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!auds.includes(aud)) return null;
  if (!claims.exp || claims.exp * 1000 < Date.now()) return null;
  if (claims.iss && claims.iss !== `https://${team}`) return null;
  return claims.email?.toLowerCase() ?? null;
}

export type Actor = AdminMe & { name: string };

/** Resolves the signed-in admin user; throws 401/403 like the frontend expects. */
export async function currentActor(request: Request, env: Env, store: Store): Promise<Actor> {
  // Local `wrangler dev` only: it rewrites the URL/Host to the route's domain, but the client IP is
  // loopback. On Cloudflare's edge cf-connecting-ip is always the real visitor IP (never loopback).
  const ip = request.headers.get("cf-connecting-ip") ?? "";
  const local = ip === "127.0.0.1" || ip === "::1";
  const email = (await verifyAccessEmail(request, env)) ?? (local && env.DEV_ADMIN_EMAIL ? env.DEV_ADMIN_EMAIL.toLowerCase() : null);
  if (!email) throw new HttpError(401, "נדרשת התחברות");
  const user = await store.getUserByEmail(email);
  if (!user || !user.active) throw new HttpError(403, "אין לך הרשאה");
  return { email: user.email, role: user.role, name: user.name || user.email };
}

export async function requirePermission(request: Request, env: Env, store: Store, permission: Permission): Promise<Actor> {
  const actor = await currentActor(request, env, store);
  if (!can(actor.role, permission)) throw new HttpError(403, "אין לך הרשאה לפעולה זו");
  return actor;
}
