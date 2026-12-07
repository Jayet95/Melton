<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules (Melton store)
- The store is Hebrew RTL by default with an English (LTR) option: wrap every customer-facing string in `t("…")` from `src/lib/i18n` (the Hebrew text is the key; add the English to `src/lib/i18n/en-*.ts`), never call `t()` at module top level, show product names with `localName()`, and use logical classes (ms/me/ps/pe/start/end) so layouts mirror. The admin is Hebrew only. Why: one codebase for both languages.
- Product photos uploaded in the admin are resized in the browser and stored in D1 (`images` table), served at `/media/:id`. Why: no separate storage service to manage.
- All data goes through `src/lib/api.ts` only, called from TanStack Query (`src/lib/queries.ts`); components never import `src/mocks/*`. Empty `VITE_API_URL` = mock mode, otherwise fetch the Cloudflare Worker. Why: the Worker replaces the mocks without touching pages.
- No Supabase / Lovable Cloud backend. Why: the owner's backend is a Cloudflare Worker.
- Shared API types live in `src/types/*`; money is integer agorot everywhere, shown with `formatILS`. Why: no float rounding in prices.
- Order totals and delivery fees are computed by the API from catalog prices, never trusted from the browser. Why: price tampering.
- `/admin` is protected by Cloudflare Access at the edge; the app only calls `api.getMe()` and shows "אין לך הרשאה" on 401/403; logout is `/cdn-cgi/access/logout`. No in-app login or passwords. Why: owner's auth choice.
- Role checks use `can()` in `src/lib/admin/permissions.ts`. Why: one place for מנהל/עובד rules.
- Payments only on the provider's hosted page (checkout and `/pay/:token`); never card fields. Why: PCI scope.
- Mock-only dev tools (e.g. "simulate next status") render behind `IS_MOCK`. Why: hidden once the real API is connected.
- Store details, terms, cancellation and accessibility texts come from settings (`useSettings`, defaults in `src/lib/settings-defaults.ts`). Why: admin-editable.
- Accessibility is built in-house (IS 5568 / WCAG 2.1 AA): `useAnnounce` for live messages, 44px targets, 3px focus ring, `a11y-*` classes on `<html>`; no overlay widgets. Why: legal requirement, owner's choice.
- Search params: pass zod v4 schemas directly to `validateSearch` with `.default(x).catch(x)`; don't use `@tanstack/zod-adapter`. Why: the adapter's `fallback` breaks types with zod v4.
- Owner-facing rules (pricing, delivery, calculators, permissions) have tests in `src/test/`. Why: keep business rules verified.
- Mock-mode photos are Lovable CDN pointers in `src/assets/products/*.asset.json` (they only load on Lovable hosting). Real catalog photos are files in `public/products/<product-id>.webp` (or admin uploads at `/media/:id`), referenced from each product's `images` in D1. Why: the Cloudflare site can't load Lovable's CDN paths.
- The Cloudflare backend lives in `worker/` (D1 via `worker/lib/store.ts`) and is mounted by the `/api` hook in `src/server.ts`; routes must match `src/lib/api.ts` exactly. Keep that hook and `worker/` when regenerating files. Why: one Worker serves the site and the API.
- `src/server.ts` reads Worker bindings from `globalThis.__env__` (nitro doesn't pass env) and runs SSR inside `runWithRequest` so relative `/api` fetches work during SSR. Why: otherwise D1 and SSR data loading break on Cloudflare.
