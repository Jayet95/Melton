// Customer personal area: profile, saved addresses and "my orders". Sign-in: worker/lib/customer-auth.ts.
import { isIsraeliMobile, normalizePhone } from "@/lib/checkout";
import type { CustomerAddress, CustomerProfile, CustomerUpdate } from "@/types/account";

import { currentCustomer, finishGoogleSignIn, signOut, startGoogleSignIn } from "../lib/customer-auth";
import { HttpError, json, newId, readJson } from "../lib/http";
import type { Ctx } from "./public";
import { toPublicOrder } from "./public";

const clean = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const googleStart = async ({ request, env, url }: Ctx) => startGoogleSignIn(request, env, url);
export const googleCallback = async ({ request, env, url, store }: Ctx) => finishGoogleSignIn(request, env, url, store);
export const logout = async ({ request, store }: Ctx) => signOut(request, store);

/** GET /api/account — the signed-in customer, or null. */
export async function getAccount({ request, store }: Ctx) {
  return json(await currentCustomer(request, store));
}

async function requireCustomer(ctx: Ctx): Promise<CustomerProfile> {
  const c = await currentCustomer(ctx.request, ctx.store);
  if (!c) throw new HttpError(401, "נא להתחבר לאזור האישי");
  return c;
}

/** Validates and normalizes a profile update (also used by tests). */
export function cleanCustomerUpdate(input: Partial<CustomerUpdate>): CustomerUpdate {
  const phone = normalizePhone(clean(input.phone, 20));
  if (phone && !isIsraeliMobile(phone)) throw new HttpError(400, "מספר נייד לא תקין");
  const taxId = clean(input.taxId, 20).replace(/\D/g, "").slice(0, 9);
  const addresses: CustomerAddress[] = (Array.isArray(input.addresses) ? input.addresses : [])
    .slice(0, 10)
    .map((a) => ({ id: clean(a?.id, 40) || newId("a"), label: clean(a?.label, 60), city: clean(a?.city, 80), address: clean(a?.address, 200), notes: clean(a?.notes, 300) }))
    .filter((a) => a.city || a.address);
  return { name: clean(input.name, 100), phone, company: clean(input.company, 100), taxId, addresses };
}

/** PUT /api/account */
export async function updateAccount(ctx: Ctx) {
  const c = await requireCustomer(ctx);
  const next: CustomerProfile = { ...c, ...cleanCustomerUpdate(await readJson<Partial<CustomerUpdate>>(ctx.request)) };
  await ctx.store.putCustomer(next).run();
  return json(next);
}

/** GET /api/account/orders */
export async function getAccountOrders(ctx: Ctx) {
  const c = await requireCustomer(ctx);
  return json((await ctx.store.listCustomerOrders(c.id, c.email)).map(toPublicOrder));
}
