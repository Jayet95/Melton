# Roadmap
Done: store pages, catalog, product calculators, cart, checkout, order success, tracking, /track lookup.

## Updated briefs (v2)
- [x] Data layer: src/types/*, src/mocks/*, single src/lib/api.ts (mock when VITE_API_URL empty, else fetch), TanStack Query in components, prices in agorot + formatILS
- [x] Store info: phone/WhatsApp 052-382-2500, meltonisrael@gmail.com, hours א׳–ה׳ 08:00–16:00 · ו׳ 08:00–13:00, open-now (Israel time), address רחוב המחקר 12, לוד + Waze/Maps, footer copyright
- [x] Colors: CTA #C2410C (hover #9A3412) white text; #F26B1D logo/decoration only
- [x] Floating WhatsApp button (bottom-right)
- [x] Contact page: map embed, Waze/Maps, hours, form, LocalBusiness JSON-LD
- [x] Accessibility: 3px focus ring, aria-live announcer, focus first error, 44px targets, reduced motion, eslint-plugin-jsx-a11y, accessibility menu (bottom-left), statement page from settings + feedback form
- [x] Checkout: Turnstile placeholder (VITE_TURNSTILE_SITE_KEY) on checkout + quote; tracking refresh 20s + focus
- [x] /pay/:token payment request page (gateway / external link / phone) + /pay/:token/return polling
- [x] Admin: access via api.getMe (Cloudflare Access), no login page, "אין לך הרשאה" screen, logout /cdn-cgi/access/logout
- [ ] Admin pages (dashboard done; next:) products (inline edit, bulk, import/export), product form, categories, promotions, orders kanban (+keyboard "העבר לסטטוס") + details, payment requests (dialog, card, list page, dashboard card), delivery zones, quotes, users, settings (+accessibility fields), audit log
- [ ] Waiting on user: logo files (compact, white, favicon-32, apple-touch-icon, og-image)
- [ ] eslint-plugin-jsx-a11y install + fix warnings
- [ ] Waiting on user: real delivery zone fees, accessibility last-review date
