# פרומפטים ל-Lovable

הפרומפטים כתובים באנגלית (Lovable מבין אנגלית הכי טוב), אבל כל הטקסט באתר יהיה בעברית.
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
  safety-orange accent (#F26B1D) for CTAs. White cards, generous spacing, rounded-lg corners.
- Simple text logo "מלטון" with a small brick/block icon.
- Fully responsive, mobile-first (most customers are contractors on their phones).

PAGES (use realistic Hebrew mock data for now, no backend yet)
1. Home "/":
   - Header: logo, search bar ("חפשו מוצר, מותג או מק״ט"), cart icon with count,
     phone number button, "אזור אישי".
   - Hero: "כל חומרי הבנייה — עד אליך לאתר" + CTA "לקטלוג" and "בקשת הצעת מחיר".
   - Trust strip: משלוח עם מנוף · איסוף עצמי מהמחסן · מחירי קבלן · תשלום מאובטח.
   - Category grid with image cards.
   - "מבצעים החודש" product carousel.
   - Footer: address, opening hours, WhatsApp, links to תקנון, מדיניות ביטולים,
     הצהרת נגישות, צור קשר.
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
- React + TypeScript + Tailwind + shadcn/ui. Keep product/category data in a typed
  mock data module that is easy to replace later with Supabase queries.
- Cart state in a React context persisted to localStorage.
- Accessibility: semantic HTML, alt text in Hebrew, keyboard navigable, visible focus states.
```

---

## פרומפט 2 — Checkout ומעקב הזמנה

```
Add the checkout flow and order tracking. Still mock data, but structure it so it can
be wired to Supabase and an Israeli payment gateway later.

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

Also add "/track" page with a form: מספר הזמנה + טלפון → finds the order.
```

---

## פרומפט 3 — פאנל ניהול

```
Add an admin area under "/admin" (mock auth for now, a simple login page).

- Sidebar (right side, RTL): הזמנות, מוצרים, קטגוריות, אזורי משלוח, הצעות מחיר, הגדרות.
- Orders board: Kanban columns by status (ממתינה לתשלום, שולמה, נצפתה, בליקוט,
  מוכנה, יצאה למשלוח, נמסרה, בוטלה). Drag a card to change status. Card shows order #,
  customer, city, total, delivery date, delivery/pickup badge, crane badge.
  Also a table view toggle with search and filters by status/date/city.
- Order details: customer info, items, payment reference, status history timeline
  (who changed, when, note), internal note field, "שנה סטטוס" with optional message to
  the customer, "שלח קישור מעקב שוב", print delivery note.
  Opening an order in status "שולמה" automatically moves it to "נצפתה ע״י הצוות".
- Products: table with image, name, category, price, unit, stock, active toggle;
  create/edit form with image upload, specs key-value editor; "ייבוא מאקסל" button (UI only).
- Delivery zones: name, cities list, base fee, crane fee, minimum order.
- Quote requests list with status (חדשה, בטיפול, נשלחה הצעה, נסגרה).
```

---

## פרומפט 4 — חיבור ל-Supabase (אחרי שה-UI מאושר)

```
Connect the project to Supabase and replace all mock data.

Tables: categories, products, delivery_zones, orders, order_items, order_status_history,
quote_requests, profiles(role: customer|contractor|admin, price_tier).
- orders has a random unguessable tracking_token (not the order number) and status enum:
  pending_payment, paid, seen, preparing, ready, out_for_delivery, delivered, cancelled, refunded.
- A trigger inserts a row into order_status_history whenever orders.status changes.
- RLS: public can read active products/categories; customers read only their own orders;
  admins full access. The /track/:token page reads via a security-definer RPC
  get_order_by_token(token) that returns only safe fields.
- Use Supabase Realtime on orders + order_status_history so the tracking page and admin
  board update live.
- Seed the categories and mock products into the DB.
- Checkout creates the order with status pending_payment, then calls an Edge Function
  "create-payment" that returns a payment page URL (stub it — the provider will be
  Grow / PayPlus / Cardcom). Add an Edge Function "payment-webhook" that verifies the
  provider's signature and sets status to paid. Never store card data.
- Edge Function "notify-customer" (stub) called on every status change to send SMS/email
  with the tracking link.
```
