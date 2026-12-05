# פרומפטים ל-Lovable

הפרומפטים כתובים באנגלית (Lovable מבין אנגלית הכי טוב), אבל כל הטקסט באתר יהיה בעברית.

> ⚠️ **ה-Backend הוא Cloudflare, לא Supabase.** אם Lovable מציע לחבר Supabase או Lovable Cloud, לסרב. Lovable בונה רק את ה-frontend. ה-API (Cloudflare Worker + D1 + R2) נבנה בריפו בתיקייה `worker/`.
מומלץ לשלוח את **פרומפט 1** קודם, לבדוק את התוצאה, ואז את השאר אחד אחד.

---

## פרומפט 1 — בסיס האתר והקטלוג

```
Build a Hebrew e-commerce website for a building-materials store called
"מלטון מסחר וחומרי בנייה" (Melton Trade & Building Materials).

LANGUAGE & DIRECTION
- All UI text in Hebrew. Set <html lang="he" dir="rtl">. Every layout must be RTL-correct
  (icons, arrows, drawers open from the right, breadcrumbs right-to-left).
- Font: "Heebo" or "Assistant" from Google Fonts.
- Prices in ₪, formatted like ‏₪1,250.00, and labeled "כולל מע״מ".

BRAND & STYLE
- Feel: solid, trustworthy, industrial but clean. Not cheap-looking.
- Palette: concrete gray (#3F4448), warm cement beige (#E8E2D6), and a strong
  safety-orange accent: #F26B1D for the logo and decorative highlights, and the darker
  accessible orange #C2410C (hover #9A3412) for CTA buttons and orange text.
  White cards, generous spacing, rounded-lg corners.
- Logo: I'm uploading the logo files — use melton-logo-compact.svg in the header,
  melton-logo-white.svg in the dark footer, favicon-32.png / apple-touch-icon.png as favicons
  and og-image.png as the Open Graph image. (The logo is an orange roof chevron above the
  bold wordmark "מלטון", with "מלטון חברה למסחר וייצור בע״מ" under it.)
- Contact email everywhere (header contact, footer, contact page, order emails): meltonisrael@gmail.com
- Store phone + WhatsApp: 052-382-2500. Use it for the header phone button (tel:+972523822500),
  every "דברו איתנו בוואטסאפ" button (https://wa.me/972523822500), and a floating WhatsApp
  button bottom-right (aria-label "שיחה בוואטסאפ"; must not overlap the accessibility button
  bottom-left). Opening hours: Sunday–Thursday 08:00–16:00, Friday 08:00–13:00,
  Saturday closed ("א׳–ה׳ 08:00–16:00 · ו׳ 08:00–13:00 · שבת סגור") (shown in header on desktop, footer, contact page;
  editable in admin settings). Show "פתוח עכשיו" / "סגור עכשיו" based on Israel time.
- Footer copyright: "© מלטון חברה למסחר וייצור בע״מ. כל הזכויות שמורות."
- Fully responsive, mobile-first (most customers are contractors on their phones).

PAGES (use realistic Hebrew mock data for now, no backend yet)
1. Home "/":
   - Header: logo, search bar ("חפשו מוצר, מותג או מק״ט"), cart icon with count,
     phone number button, "אזור אישי".
   - Hero: "כל חומרי הבנייה — עד אליך לאתר" + CTA "לקטלוג" and "בקשת הצעת מחיר".
   - Trust strip: משלוח עם מנוף · איסוף עצמי מהמחסן · מחירי קבלן · תשלום מאובטח.
   - Category grid with image cards.
   - "מבצעים החודש" product carousel.
   - Footer: address "רחוב המחקר 12, לוד" with "ניווט עם Waze" and "Google Maps" links,
     opening hours "א׳–ה׳ 08:00–16:00 · ו׳ 08:00–13:00 · שבת סגור", phone + WhatsApp 052-382-2500 (tel:+972523822500,
     https://wa.me/972523822500), meltonisrael@gmail.com, links to תקנון,
     מדיניות ביטולים, הצהרת נגישות, צור קשר.
   - Contact page "/contact": address, embedded map (Google Maps embed iframe with a Hebrew
     title attribute) for "המחקר 12, לוד", Waze + Google Maps buttons, opening hours,
     contact form. Add LocalBusiness JSON-LD (HardwareStore) with the address in Lod.
2. Catalog "/catalog" and "/catalog/:categorySlug":
   - Right side (RTL) filter panel; on mobile it's a bottom sheet with "סינון" button.
   - Filters: קטגוריה + תת-קטגוריה, מותג (checkbox list with counts), טווח מחיר (slider),
     יחידת מכירה (שק / יחידה / מ״ר / מ״ק / טון / משטח), במלאי בלבד (switch),
     עומד בתקן ישראלי (switch), זמין לאיסוף עצמי (switch).
   - Active filters shown as removable chips + "נקה הכל".
   - Sort: מומלץ, מחיר נמוך-גבוה, מחיר גבוה-נמוך, חדש.
   - Filters and sort are stored in the URL query string so a filtered link can be shared.
   - Product grid cards: image, name, brand, price + unit ("‏₪32.90 / שק 25 ק״ג"),
     stock badge (במלאי / מלאי נמוך / אזל), quantity stepper and "הוספה לעגלה".
   - Result count and pagination ("טען עוד").
3. Product page "/product/:slug":
   - Image gallery, name, brand, SKU, price per unit, stock status.
   - Spec table: משקל, מידות, תקן, חומר, כיסוי.
   - Quantity calculator relevant to the product type, e.g. tiles: enter m² → boxes needed
     incl. 10% waste; blocks: wall length × height → number of blocks; concrete: m³.
   - "מוצרים משלימים" row (e.g. cement → sand, gravel, rebar).
   - Sticky "הוספה לעגלה" bar on mobile.
4. Cart drawer (opens from the left side in RTL) + full cart page "/cart":
   - Items, quantity steppers, remove, subtotal, estimated total weight,
     choose משלוח or איסוף עצמי, delivery fee estimate, total, "להמשך לתשלום".

CATEGORIES (mock data, ~6 products each, use realistic Israeli product names and brands
like נשר, תרמוקיר, סיקה, טמבור, כרמית, אורבונד):
מלט ובטון, בלוקים ולבנים, חול חצץ ואגרגטים, ברזל ורשתות, גבס ולוחות, טיח ושפכטל,
איטום, דבקים וריצוף, צבעים, אינסטלציה, כלי עבודה ואביזרים, עצים ותבניות.

TECH
- React + TypeScript + Tailwind + shadcn/ui. Vite build output must stay in "dist".
- DO NOT add Supabase, Lovable Cloud, Firebase or any other backend. The backend is a
  Cloudflare Worker that serves the API under "/api" on the same domain.
- ALL data access goes through ONE module "src/lib/api.ts" with typed async functions
  (getCategories, getProducts(filters), getProduct(slug), getDeliveryQuote, createOrder,
  trackOrder(token), createQuoteRequest, and admin functions). Use TanStack Query in
  components; never import mock data directly in components.
  Inside api.ts: if import.meta.env.VITE_API_URL is empty -> return mock data from
  "src/mocks/*" (with a small fake delay); otherwise fetch(`${VITE_API_URL}/...`).
- Shared types in "src/types/*.ts" (Product, Category, Order, OrderStatus, ...).
  Prices are integers in agorot; format with a helper formatILS().
- Cart state in a React context persisted to localStorage.
- ACCESSIBILITY — legally required in Israel (IS 5568). Build to WCAG 2.1 AA in the code itself;
  do NOT use third-party overlay widgets (accessiBe, UserWay, etc.):
  - Semantic landmarks (header/nav/main/footer), one h1 per page, proper heading order,
    unique Hebrew <title> per route, "דלג לתוכן הראשי" skip link as the first focusable element.
  - Everything works with keyboard only: menus, filter panel, sliders, cart drawer, dialogs,
    steppers, date picker. Dialogs/drawers trap focus, close on Esc and return focus.
    Strong visible focus ring (3px outline, offset) on every interactive element.
  - Hebrew alt text on product images; decorative images alt="". Icon-only buttons have
    Hebrew aria-label (e.g. "הוספה לעגלה", "סגירה", "הגדלת כמות").
  - Forms: visible <label> for every field (not placeholder-only), required marked in text,
    errors in Hebrew next to the field linked with aria-describedby, focus moves to the first
    error, correct autocomplete attributes, inputMode="tel" for phones.
  - aria-live polite region announces: added to cart, filter results count, order status
    changes, form errors.
  - Contrast >= 4.5:1 for text and 3:1 for UI. The logo orange #F26B1D is only ~3:1 against
    white, so use it for the logo/decoration only. Primary buttons: background #C2410C with
    white text (5.2:1), hover #9A3412; orange text/links also #C2410C.
    Never convey info by color alone (stock and status badges include text + icon).
  - Works at 200% zoom and 320px width, rem units, touch targets >= 44x44px,
    respects prefers-reduced-motion, carousels never auto-play and have pause/prev/next buttons.
  - Install eslint-plugin-jsx-a11y and fix all warnings.
  - ACCESSIBILITY MENU (built in-house): a fixed round button with the universal accessibility
    icon, bottom-left, aria-label "תפריט נגישות". Opens a panel with: הגדלת טקסט / הקטנת טקסט,
    ניגודיות גבוהה, גווני אפור, הדגשת קישורים, גופן קריא, עצירת אנימציות, סמן גדול,
    איפוס הגדרות, link "הצהרת נגישות". Implement with classes on <html>; persist in localStorage.
  - ACCESSIBILITY STATEMENT page "/accessibility" (linked in the footer and the menu):
    compliance level (ת״י 5568, WCAG 2.1 AA), date of last review, what is accessible,
    known limitations and alternatives, accessibility coordinator:
    רכז הנגישות: יעקב אליהו, טלפון 058-406-7094 (tel:+972584067094), מייל meltonisrael@gmail.com;
    alternative service channels (phone, WhatsApp, phone orders), physical accessibility of
    the store at רחוב המחקר 12, לוד: "בעסק קיימת חניית נכים וכניסה נגישה. אין בעסק דלפק
    שירות נגיש ואין שירותים נגישים. כחלופה, ניתן להזמין מראש בטלפון, בוואטסאפ או באתר,
    ונציג יצא אליכם לחניה לקבלת ההזמנה, לתשלום ולהעמסה לרכב." and an
    accessibility feedback form. Text comes from settings so the admin can edit it.
```

---

## פרומפט 2 — Checkout ומעקב הזמנה

```
Add the checkout flow and order tracking. All data via src/lib/api.ts (mock mode for now).
The real backend will be a Cloudflare Worker under /api and an Israeli payment gateway.
Add Cloudflare Turnstile widget placeholder on the checkout and quote forms
(site key from VITE_TURNSTILE_SITE_KEY; skip the widget when it's empty).
Tracking page refreshes the order every 20 seconds and on window focus (no websockets).

CHECKOUT "/checkout" (stepper: פרטים → משלוח → תשלום):
- Step 1 פרטים: שם מלא, טלפון נייד (Israeli format validation 05X-XXXXXXX), אימייל,
  ח.פ / ת.ז לחשבונית (optional), שם חברה (optional). Allow guest checkout.
- Step 2 משלוח: radio "משלוח לאתר" / "איסוף עצמי מהמחסן".
  For delivery: עיר (searchable select), כתובת, הערות לנהג, requested date picker
  (no Saturdays/holidays), פריקה: ידנית / מנוף (crane adds a fee).
  Show delivery fee by zone and a minimum-order warning if relevant.
- Step 3 תשלום: order summary, checkbox "קראתי ואני מסכים/ה לתקנון ולמדיניות הביטולים",
  and a "לתשלום מאובטח" button. Do NOT build a credit-card form — payment will happen on
  the payment provider's hosted page. For now simulate success after 1.5s.
- Order confirmation page "/order/success/:orderNumber": big check icon, order number,
  "שלחנו לך SMS עם קישור למעקב", button "למעקב אחרי ההזמנה" and a copy-link button.

ORDER TRACKING "/track/:token" (public, no login):
- Header with order number, date, delivery type and address (partially masked phone).
- Vertical timeline (RTL) of statuses, completed steps in orange with timestamps,
  current step pulsing, future steps gray:
  1. התקבלה ושולמה
  2. נצפתה ע״י הצוות
  3. בליקוט והכנה
  4. מוכנה למשלוח / מוכנה לאיסוף (label depends on delivery type)
  5. יצאה למשלוח (shows driver name + call button when available)
  6. נמסרה
  Cancelled/refunded orders show a red banner instead.
- Items list with quantities, totals, and a "צריכים עזרה? דברו איתנו בוואטסאפ" button.
- Button "שתף קישור" (Web Share API, fallback copy).
- Build a mock "simulate next status" dev button so I can see the timeline animate.

PAYMENT REQUEST PAGE "/pay/:token" (public, no login, mobile-first):
- Logo, "דרישת תשלום", order number, customer first name, items summary, delivery details,
  amount to pay (big), optional note from the store, expiry ("בתוקף עד ...").
- Mode "gateway" or "external_link": big orange button "לתשלום מאובטח" -> api.startPayment(token)
  returns { redirectUrl } -> window.location = redirectUrl. Show secure-payment icons
  (Visa, Mastercard, Bit, Apple Pay) and "התשלום מתבצע בדף מאובטח של חברת הסליקה".
- Mode "phone": message "נציג ממלטון יחזור אליך להשלמת התשלום בטלפון" + button "התקשרו אליי
  עכשיו" (api.requestCallback) + direct "חייגו אלינו" tel: link. Never show card fields.
- States: paid (green check + link to tracking), expired (contact us), cancelled.
- "/pay/:token/return" page after the gateway redirects back: shows "מאמתים את התשלום..."
  and polls until the request is paid, then goes to /track/:trackingToken.

Also add "/track" page with a form: מספר הזמנה + טלפון → finds the order.
```

---

## פרומפט 3 — ממשק אדמין (ניהול מוצרים, קטגוריות והזמנות)

המטרה: אבא שלך (או כל עובד) יוכל להוסיף, לערוך ולהוריד מוצרים בלי מתכנת, גם מהטלפון.

```
Add a full admin panel under "/admin", in Hebrew, RTL, mobile-friendly
(the store owner will often use it from his phone in the warehouse).
All data via src/lib/api.ts (mock mode for now); the real backend is a Cloudflare Worker.

AUTH & ROLES
- NO login page and no password handling in the app: /admin is protected by Cloudflare
  Access at the edge (it shows its own login screen before the page loads).
- On load, the admin area calls api.getMe() -> GET /api/admin/me -> { email, role }.
  In mock mode return { email: "admin@example.com", role: "admin" }. If the call returns
  401/403 show a Hebrew "אין לך הרשאה" screen. "התנתקות" links to "/cdn-cgi/access/logout".
- Two roles: "מנהל" (full access) and "עובד" (orders + stock only, cannot delete products
  or change prices). Hide/disable actions the role can't do.

LAYOUT
- Sidebar on the right (collapsible to icons; on mobile a bottom tab bar):
  לוח בקרה, הזמנות, מוצרים, קטגוריות, מבצעים ובאנרים, אזורי משלוח, הצעות מחיר,
  משתמשים, הגדרות.
- Top bar: global search (products / orders / customers), "צפייה באתר" link, user menu.
- Toast confirmations in Hebrew for every save/delete ("המוצר נשמר", "המוצר הוסר").

DASHBOARD "/admin"
- Cards: הזמנות היום, ממתינות לטיפול, הכנסות החודש, מוצרים במלאי נמוך.
- List of low-stock products with quick "עדכן מלאי".
- Latest 10 orders.

PRODUCTS "/admin/products"  ← the most important screen, make it very easy
- Big orange "+ הוספת מוצר" button at the top.
- Table (cards on mobile): image, name, SKU, category, price, unit, stock, status.
- INLINE quick edit: click price or stock in the table to edit in place and press Enter —
  no need to open the full form for daily changes.
- Status toggle per row: פעיל / מוסתר מהאתר (hiding is the default "remove" action —
  the product disappears from the store but stays in the system and in old orders).
- Row actions menu: עריכה, שכפול (duplicate as a new draft), הסתרה/הצגה, מחיקה.
- Delete: confirmation dialog "למחוק את <שם המוצר>? לא ניתן לבטל." If the product appears
  in past orders, block hard delete and suggest "הסתר מהאתר" instead.
- Search by name/SKU, filters: category, brand, status (פעיל/מוסתר/טיוטה), stock
  (במלאי/נמוך/אזל), sort by name/price/stock/last updated.
- Multi-select checkboxes + bulk actions: הסתר, הצג, העבר לקטגוריה, שינוי מחיר באחוזים
  (e.g. +5% to all selected), מחיקה.
- "ייצוא לאקסל" and "ייבוא מאקסל": import shows a preview table with validation errors
  per row before saving; downloadable template file.

ADD / EDIT PRODUCT "/admin/products/new" and "/admin/products/:id"
Single page form split into clear sections, with a sticky "שמירה" bar at the bottom
and "שמור כטיוטה" option. Warn on leaving with unsaved changes.
- פרטים בסיסיים: שם המוצר*, מק״ט*, מותג, קטגוריה* + תת-קטגוריה (select, with
  "+ קטגוריה חדשה" inline), תיאור (simple rich text: bold, lists).
- תמונות: drag & drop upload of multiple images, reorder by drag, first image is the main
  one, delete image, client-side resize/compress before upload.
- מחיר ויחידה: מחיר כולל מע״מ*, מחיר מבצע (optional) with start/end dates,
  מחיר קבלן (optional), יחידת מכירה* (שק / יחידה / מ״ר / מ״ק / טון / משטח / מטר רץ / ארגז),
  תיאור יחידה (e.g. "שק 25 ק״ג"), כמות מינימלית להזמנה, מדרגת כמות (step).
- מלאי: כמות במלאי, סף התראת מלאי נמוך, "אפשר הזמנה גם כשאזל" switch.
- משלוח: משקל ליחידה (ק״ג) — used for delivery cost, "דורש מנוף" switch,
  "זמין לאיסוף עצמי" switch.
- מפרט טכני: key-value rows editor (add/remove rows), e.g. מידות, תקן, חומר, כיסוי למ״ר.
  Checkbox "עומד בתקן ישראלי".
- מחשבון כמות: choose calculator type for the product page
  (ללא / ריצוף לפי מ״ר / בלוקים לפי קיר / בטון לפי מ״ק) + its parameters
  (e.g. m² per box, blocks per m²).
- מוצרים משלימים: searchable multi-select of other products.
- SEO: slug (auto-generated from Hebrew name, editable), meta title, meta description.
- Live preview panel (desktop) showing how the product card will look in the store.
- Validation messages in Hebrew next to each field.

CATEGORIES "/admin/categories"
- Tree view (category → subcategories). Add, rename, delete, upload image,
  drag to reorder and to nest. Toggle visible in store menu.
- Can't delete a category that has products — offer to move its products first.

PROMOTIONS & BANNERS "/admin/promotions"
- Manage home page hero banners (image, title, subtitle, button text + link, active dates,
  order) and the "מבצעים החודש" carousel (pick products).

ORDERS "/admin/orders"
- Kanban columns by status (ממתינה לתשלום, שולמה, נצפתה, בליקוט, מוכנה, יצאה למשלוח,
  נמסרה, בוטלה). Drag a card to change status. Card shows order #, customer, city, total,
  delivery date, delivery/pickup badge, crane badge. Table view toggle with search and
  filters by status/date/city.
- Order details: customer info, items, payment reference, status history timeline
  (who changed, when, note), internal note, "שנה סטטוס" with optional message to customer,
  "שלח קישור מעקב שוב", "סמן כשולם", edit items/quantities before shipping,
  print delivery note (תעודת משלוח).
- Opening an order in status "שולמה" automatically moves it to "נצפתה ע״י הצוות".
- "+ הזמנה ידנית" button to create an order for a customer who called by phone.

PAYMENT REQUESTS (דרישות תשלום) — for orders taken by phone/WhatsApp
- On the order details page: primary button "שלח דרישת תשלום" opens a dialog:
  amount (radio: כל ההזמנה / מקדמה % / סכום אחר), הערה ללקוח, תוקף (24h / 48h / 7 days),
  payment mode (select): "תשלום אונליין דרך הסולק" | "קישור חיצוני מהסולק" (shows a URL field) |
  "תשלום טלפוני" (customer gets a page that says a rep will call to complete payment),
  send via (checkboxes): SMS, WhatsApp, מייל, plus "העתק קישור" button.
  Show a preview of the SMS text, e.g.
  "שלום {שם}, ממלטון חומרי בנייה: לתשלום הזמנה {מספר} בסך {סכום} ₪ — {קישור}".
  WhatsApp opens https://wa.me/972XXXXXXXXX?text=... with the message prefilled.
- The order page shows a "דרישות תשלום" card listing every request: amount, mode, channel,
  status badge (נשלחה / נפתחה ע״י הלקוח + time / שולמה / פג תוקף / בוטלה),
  actions: שלח שוב, העתק קישור, בטל, "סמן כשולם" (dialog: אסמכתא, 4 ספרות אחרונות,
  מספר אישור, אמצעי: כרטיס במסוף / העברה / מזומן / ביט).
- "+ הזמנה ידנית" flow ends with an option "צור ושלח דרישת תשלום".
- New sidebar item "דרישות תשלום" (/admin/payment-requests): table of all requests with
  filters (פתוחות, נפתחו ולא שולמו, שולמו, פגו), totals of open amounts, quick resend.
- Dashboard card: "דרישות תשלום פתוחות" (count + sum).
- Data via api.ts: createPaymentRequest(orderId, data), listPaymentRequests(filters),
  resendPaymentRequest(id), cancelPaymentRequest(id), markPaymentRequestPaid(id, data).

DELIVERY ZONES "/admin/delivery-zones"
- Add/edit/delete zones: name, cities (tag input), base fee, crane fee, minimum order,
  delivery days of the week.

QUOTE REQUESTS "/admin/quotes"
- List with status (חדשה, בטיפול, נשלחה הצעה, נסגרה), details, and "המר להזמנה".

USERS "/admin/users" (מנהל only)
- Invite staff by email, set role, deactivate.

SETTINGS "/admin/settings"
- Store details: name, phone, WhatsApp, address (default "רחוב המחקר 12, לוד"), opening hours,
  logo, VAT %, terms & cancellation policy text (shown in the site footer pages).
- Accessibility: coordinator name/phone/email, last review date, physical-accessibility
  checkboxes (חניית נכים, כניסה ללא מדרגות, שירותים נגישים, דלפק נגיש) and the editable
  accessibility statement text shown on /accessibility.
- The admin panel itself must meet the same accessibility rules (keyboard, labels, contrast);
  Kanban drag-and-drop also offers a keyboard alternative ("העבר לסטטוס" menu on each card).

Audit: every create/update/delete of products and status changes is recorded
(who, when, what changed) and visible in an "היסטוריית שינויים" tab.
```

> בשרת: התמונות נשמרות ב-Cloudflare R2, וההרשאות (admin/staff) נאכפות ב-Worker אחרי אימות Cloudflare Access.

---

## פרומפט 4 — חיבור ל-API של Cloudflare (אחרי שה-UI מאושר)

את ה-Backend עצמו (Worker, D1, R2) לא בונים ב-Lovable אלא בריפו (תיקיית `worker/`). מ-Lovable צריך רק לוודא ששכבת ה-API מתאימה לחוזה:

```
Prepare the frontend for the real Cloudflare backend. Do not add any backend code
or Supabase.

- Make sure every function in src/lib/api.ts matches this contract (JSON, prices in agorot):
  GET  /api/catalog/categories
  GET  /api/catalog/products?category=&brand=&min=&max=&unit=&inStock=&israeliStandard=&pickup=&sort=&page=
       -> { items: Product[], total, facets: { brands: {name,count}[], units: {name,count}[], priceMin, priceMax } }
  GET  /api/catalog/products/:slug -> { product, related: Product[] }
  GET  /api/delivery/quote?city=&weightKg=&crane= -> { zone, fee, minOrder, available }
  POST /api/orders { customer, delivery, items:[{productId, qty}], paymentMethod: "online"|"phone", turnstileToken }
       -> { orderNumber, trackingToken, paymentUrl? }   (if paymentUrl -> window.location = paymentUrl)
  GET  /api/track/:token -> { orderNumber, status, history:[{status, at, note}], items, totals, delivery }
  POST /api/quotes
  GET  /api/admin/me -> { email, role: "admin"|"staff" }
  /api/admin/products (GET list with same filters, POST), /api/admin/products/:id (GET, PATCH, DELETE)
  POST /api/admin/products/bulk { ids, action, value }
  POST /api/admin/uploads (multipart "file") -> { url }
  /api/admin/categories, /api/admin/orders, PATCH /api/admin/orders/:id/status { status, note, notifyCustomer }
  /api/admin/zones, /api/admin/quotes, /api/admin/banners, /api/admin/staff, /api/admin/settings
- Errors: { error: { code, message } } with Hebrew message; show it in a toast.
- Always send credentials: "include" (Cloudflare Access cookie) for /api/admin calls.
- Add a ".env.example" with VITE_API_URL= and VITE_TURNSTILE_SITE_KEY=.
```
