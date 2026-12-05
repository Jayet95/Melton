# מלטון מסחר וחומרי בנייה — תוכנית אתר

## פרטי החברה
- שם משפטי: **מלטון חברה למסחר וייצור בע"מ**
- שם באתר: מלטון מסחר וחומרי בנייה
- מייל: meltonisrael@gmail.com
- לוגו: **"גג מעל השם"** — גג כתום מעל "מלטון". כל הקבצים ב-`assets/logo/`.

## מטרה
חנות אונליין בעברית (RTL) לחומרי בנייה: קטלוג לפי סוג עם סינון, עגלה, תשלום בכרטיס אשראי, ומעקב הזמנה בלינק אישי שהלקוח יכול לפתוח בכל רגע.

## סטאק מומלץ
| שכבה | בחירה | למה |
|---|---|---|
| UI | Lovable (React + Vite + Tailwind + shadcn/ui) | מה שביקשת; מייצא קוד ל-GitHub |
| אחסון האתר + API | **Cloudflare Workers** (Static Assets + Hono) | Worker אחד מגיש גם את האתר (build של Vite) וגם את ה-API תחת `/api/*`, על אותו דומיין |
| מסד נתונים | **Cloudflare D1** (SQLite) | זול, מהיר, מנוהל, מתחבר ישירות ל-Worker |
| תמונות מוצרים | **Cloudflare R2** | אחסון קבצים בלי עלות תעבורה; הגשה דרך ה-Worker או דומיין `img.` |
| התחברות אדמין | **Cloudflare Access** (Zero Trust) | מגן על `/admin` ו-`/api/admin` כבר ברמת הרשת. כניסה עם קוד במייל או Google. חינם עד 50 משתמשים |
| הגנה מבוטים | **Cloudflare Turnstile** | בטופס ההזמנה ובבקשת הצעת מחיר, בלי CAPTCHA מעצבן |
| דומיין ו-DNS | Cloudflare | SSL אוטומטי, CDN, הגנת DDoS |
| סליקה | סולק ישראלי עם דף תשלום מאובטח: **Grow (משולם)** / **PayPlus** / **Cardcom** | תומכים בתשלומים, Bit, Apple/Google Pay, והפקת חשבונית. Stripe לא מתאים לעסק ישראלי |
| חשבוניות | מובנה בסולק, או Morning (חשבונית ירוקה) | חובה חוקית לחשבונית מס/קבלה |
| התראות | SMS / WhatsApp (למשל 019 / Inforu / Twilio) + מייל דרך Resend | הלקוח מקבל את לינק המעקב |
| אחסון קוד | github.com/Jayet95/Melton | Lovable מסנכרן לריפו; Cloudflare מפרסם אוטומטית מכל push ל-`main` |

### איך Lovable ו-Cloudflare עובדים יחד
- **Lovable בונה רק את הצד של הלקוח (frontend)**. לא מפעילים Supabase ולא Lovable Cloud.
- כל גישה לנתונים עוברת דרך קובץ אחד: `src/lib/api.ts`. אם המשתנה `VITE_API_URL` ריק (כמו בתצוגה של Lovable), הוא מחזיר נתוני דמה. בפרודקשן הוא פונה ל-`/api`.
- **ה-Backend נכתב בריפו בתיקייה `worker/`** (Hono + D1 + R2), עם `wrangler.jsonc` בשורש. את החלק הזה נבנה כאן ב-Claude Code, לא ב-Lovable.
- Cloudflare Workers Builds מחובר ל-GitHub: כל push ל-`main` מריץ `npm run build` ומפרסם את האתר ואת ה-API יחד.

```
Melton/
├─ src/              ← Lovable (React)
│  └─ lib/api.ts     ← שכבת API אחת (mock / אמיתי)
├─ worker/           ← Cloudflare Worker (Hono)
│  ├─ index.ts       ← /api/* ; כל השאר → האתר הסטטי
│  ├─ routes/        ← catalog, orders, track, admin, payments
│  └─ db/            ← migrations של D1 + seed
├─ assets/logo/
└─ wrangler.jsonc    ← D1, R2, משתנים סודיים
```

### עלויות (בערך)
התוכנית החינמית של Workers, D1 ו-R2 מספיקה בדרך כלל לאתר בגודל כזה בהתחלה. אם צריך יותר, Workers Paid עולה כ-5$ לחודש. Access חינם עד 50 משתמשים. כדאי לבדוק את המחירים העדכניים באתר של Cloudflare.

> סליקה: אף פעם לא אוספים מספר כרטיס באתר שלנו. מפנים לדף תשלום של הסולק (או iframe שלו), והסולק מחזיר webhook ל-`/api/payments/webhook` ב-Worker שמסמן את ההזמנה כ"שולמה".

## עמודים
**לקוח**
1. דף בית — באנר, קטגוריות ראשיות, מבצעים, "הזמנה עם הובלת מנוף", שעות פעילות ומיקום המחסן.
2. קטלוג `/catalog/:category` — רשת מוצרים + פאנל סינון.
3. עמוד מוצר — תמונות, מפרט (משקל, מידות, תקן), יחידת מכירה, מחשבון כמות, מלאי, מוצרים משלימים.
4. עגלה — כמויות, משלוח/איסוף עצמי, הערכת עלות הובלה.
5. Checkout — פרטים, כתובת ואזור, תאריך אספקה, סוג פריקה (ידני/מנוף), תשלום.
6. אישור הזמנה — מספר הזמנה + לינק מעקב.
7. **מעקב הזמנה `/track/:token`** — ציר סטטוסים חי, ללא צורך בהתחברות.
8. בקשת הצעת מחיר (לקבלנים / כמויות גדולות).
9. אזור אישי (אופציונלי) — היסטוריית הזמנות, כתובות, מחירון קבלן.
10. אודות / צור קשר / תקנון / מדיניות ביטולים (חובה לפי חוק הגנת הצרכן).

**ניהול (Admin)**
1. לוח הזמנות בסגנון Kanban לפי סטטוס, עם גרירה לשינוי סטטוס.
2. עמוד הזמנה — פרטים, היסטוריית סטטוסים, הערה פנימית, שליחת עדכון ללקוח.
3. ניהול מוצרים וקטגוריות (CRUD, תמונות, מלאי, ייבוא מאקסל).
4. אזורי משלוח ותעריפים.
5. בקשות הצעת מחיר.

## קטגוריות (התחלה)
מלט ובטון · בלוקים ולבנים · חול, חצץ ואגרגטים · ברזל ורשתות · גבס ולוחות · טיח ושפכטל · איטום · דבקים וריצוף · צבעים · אינסטלציה · כלי עבודה ואביזרים · עצים ותבניות

## סינון
קטגוריה ותת-קטגוריה · מותג/יצרן · טווח מחיר · יחידת מכירה (שק / יחידה / מ"ר / מ"ק / טון / משטח) · משקל · במלאי בלבד · עומד בתקן ישראלי · זמין לאיסוף עצמי · מיון (מחיר, פופולריות, חדש).
הסינון נשמר ב-URL (query params) כדי שאפשר לשתף לינק.

## סטטוסי הזמנה
| קוד | בעברית | מי מעדכן | התראה ללקוח |
|---|---|---|---|
| `pending_payment` | ממתינה לתשלום | מערכת | — |
| `paid` | התקבלה ושולמה | webhook של הסולק | ✅ + לינק מעקב |
| `seen` | נצפתה ע"י הצוות | אוטומטי כשמנהל פותח את ההזמנה | — |
| `preparing` | בליקוט והכנה | צוות | ✅ |
| `ready` | מוכנה למשלוח / לאיסוף | צוות | ✅ |
| `out_for_delivery` | יצאה למשלוח | צוות / נהג | ✅ (+ שם נהג וטלפון) |
| `delivered` | נמסרה | נהג | ✅ |
| `cancelled` | בוטלה | צוות | ✅ |
| `refunded` | זוכתה | צוות | ✅ |

כל שינוי נשמר בטבלת `order_status_history` (מי, מתי, הערה) ומוצג ללקוח כציר זמן.

## לינק מעקב
- כל הזמנה מקבלת `tracking_token` אקראי (UUID/32 תווים) — לא את מספר ההזמנה, כדי שאי אפשר לנחש לינקים של אחרים.
- `/track/:token` קורא ל-`GET /api/track/:token`, שמחזיר רק שדות בטוחים (בלי טלפון מלא, בלי פרטי תשלום).
- הדף מתעדכן אוטומטית כל 20 שניות (polling) ובכל חזרה ללשונית. זה פשוט וזול. אם בעתיד נרצה עדכון מיידי, אפשר לעבור ל-Durable Objects עם WebSocket.
- הלינק נשלח ב-SMS/מייל אחרי תשלום, ובכל עדכון סטטוס.

## דרישת תשלום מרחוק (הזמנות טלפוניות)
כשלקוח מזמין בטלפון או בוואטסאפ, או כשהזמנה מהאתר נשארה "ממתינה לתשלום", שולחים לו **דרישת תשלום**: לינק אישי שבו הוא רואה את פירוט ההזמנה ומשלם בעצמו.

**איך זה עובד**
1. באדמין: נכנסים להזמנה (או יוצרים "הזמנה ידנית") ולוחצים **"שלח דרישת תשלום"**.
2. בוחרים סכום: כל ההזמנה, מקדמה או סכום חופשי. מוסיפים הערה ותוקף (ברירת מחדל 48 שעות), ובוחרים ערוץ: SMS, וואטסאפ, מייל או "העתק קישור".
3. הלקוח מקבל לינק `https://<domain>/pay/<token>` (קוד אקראי שאי אפשר לנחש).
4. בדף `/pay/:token` הלקוח רואה את הלוגו, מספר ההזמנה, הפריטים, הסכום לתשלום ותוקף הקישור, ולוחץ **"לתשלום מאובטח"**. הוא עובר לדף התשלום של הסולק, ואחרי התשלום חוזר לדף המעקב.
5. ה-webhook של הסולק מסמן את הדרישה כ"שולמה" ואת ההזמנה כ-`paid`, והאדמין מקבל התראה.

**שלושה מצבים, כדי שאפשר יהיה להתחיל לפני שבחרתם סולק**
| מצב | מתי | מה קורה בלחיצה על "לתשלום" |
|---|---|---|
| `gateway` | אחרי חיבור סולק עם API | ה-Worker יוצר דף תשלום אצל הסולק, ו-webhook מעדכן אוטומטית |
| `external_link` | יש סולק בלי חיבור API | מדביקים בדרישה קישור תשלום שהופק במערכת של הסולק, וכשהכסף נכנס מסמנים "שולם" ידנית |
| `phone` | עכשיו, עם המסוף הידני | בדף מופיע "נציג יחזור אליך להשלמת התשלום" עם כפתור "התקשרו אליי"; אבא שלך מחייב במסוף ומסמן "שולם" |

**סטטוסים של דרישת תשלום:** נשלחה → נפתחה ע"י הלקוח → שולמה / פג תוקף / בוטלה. האדמין רואה מתי הלקוח פתח את הלינק.
**כפתורים באדמין:** שלח שוב, בטל, העתק קישור, סמן כשולם ידנית (עם אסמכתא: 4 ספרות אחרונות ומספר אישור), ורשימת כל הדרישות הפתוחות.

### מה לבקש מחברות הסליקה (בשביל הממשק הזה)
1. **API ליצירת דף תשלום או לינק תשלום** עם סכום, תיאור ומזהה הזמנה שלנו.
2. **Webhook / IPN** עם חתימה, שמודיע לנו שהתשלום עבר.
3. **כתובת חזרה (return URL)**, כדי שהלקוח יחזור לדף המעקב שלנו.
4. **עבודה עם מספר הספק הקיים**, או שהם הסולק.
5. Bit, Apple Pay, Google Pay ותשלומים.
6. **הפקת חשבונית/קבלה אוטומטית** ושליחה ללקוח.
7. זיכוי (refund) דרך API או דרך הממשק שלהם.
8. סביבת בדיקות (sandbox) ותיעוד API.
9. עלויות: דמי מנוי, עמלה לעסקה, עלות לינקי תשלום/SMS.

## מודל נתונים (Cloudflare D1 / SQLite)
```
categories(id, name_he, slug, parent_id, image_url, sort)
products(id, category_id, name_he, slug, brand, description_he, price, unit, unit_label_he,
         weight_kg, dimensions, standard_il, stock_qty, is_active, images[], specs jsonb)
delivery_zones(id, name_he, cities[], base_fee, crane_fee, min_order)
orders(id, order_number, tracking_token, customer_name, phone, email, address, city, zone_id,
       delivery_type[delivery|pickup], unload_type[manual|crane], requested_date,
       subtotal, delivery_fee, vat, total, status, payment_ref, notes, created_at)
order_items(id, order_id, product_id, name_snapshot, unit_price, qty, unit)
order_status_history(id, order_id, status, note, changed_by, created_at)
quote_requests(id, name, phone, company, items jsonb, notes, status, created_at)
payment_requests(id, order_id, token, amount, mode[gateway|external_link|phone], external_url,
                 channel[sms|whatsapp|email|link], note, expires_at, status[sent|opened|paid|expired|cancelled],
                 opened_at, paid_at, payment_ref, created_by, created_at)
profiles(id, role[customer|contractor|admin], full_name, phone, company, price_tier)
```
ב-D1 אין מערכים ו-jsonb, אז `images`, `cities`, `specs` ו-`items` נשמרים כטקסט JSON. מחירים נשמרים באגורות (INTEGER) כדי למנוע שגיאות עיגול.
אין RLS, אז ההרשאות נאכפות ב-Worker:
- נתיבים ציבוריים (`/api/catalog`, `/api/track/:token`, `POST /api/orders`) מחזירים רק מה שמותר.
- `/api/admin/*` מוגן ע"י Cloudflare Access. ה-Worker מאמת את ה-JWT שבכותרת `Cf-Access-Jwt-Assertion` ומוצא את התפקיד לפי המייל בטבלת `staff(email, role[admin|staff], active)`.
- אין חשבונות לקוח בשלב הראשון. הלקוח מזמין כאורח ומקבל לינק מעקב.

## API (ה-Worker)
| נתיב | תיאור |
|---|---|
| `GET /api/catalog/categories` | עץ קטגוריות |
| `GET /api/catalog/products?category=&brand=&min=&max=&unit=&inStock=&sort=&page=` | רשימה מסוננת + ספירות לפילטרים |
| `GET /api/catalog/products/:slug` | מוצר + משלימים |
| `GET /api/delivery/quote?city=&weightKg=&crane=` | חישוב דמי משלוח |
| `POST /api/orders` | יצירת הזמנה (בדיקת Turnstile, מחירים מחושבים בשרת) → `{orderNumber, trackingToken, paymentUrl?}` |
| `GET /api/track/:token` | מעקב ציבורי |
| `POST /api/quotes` | בקשת הצעת מחיר |
| `POST /api/payments/webhook` | עדכון מהסולק (אימות חתימה) |
| `GET /api/admin/me` | המייל והתפקיד של המשתמש המחובר |
| `GET/POST/PATCH/DELETE /api/admin/products…` | ניהול מוצרים |
| `POST /api/admin/uploads` | העלאת תמונה ל-R2 |
| `PATCH /api/admin/orders/:id/status` | שינוי סטטוס + התראה ללקוח |
| `POST /api/admin/orders/:id/payment-requests` | יצירת דרישת תשלום ושליחה (SMS/וואטסאפ/מייל) |
| `GET /api/admin/payment-requests?status=` | כל הדרישות (פתוחות/שולמו/פגו) |
| `POST /api/admin/payment-requests/:id/{resend,cancel,mark-paid}` | פעולות על דרישה |
| `GET /api/pay/:token` | דף דרישת התשלום (ציבורי, מסמן "נפתחה") |
| `POST /api/pay/:token/checkout` | יצירת דף תשלום אצל הסולק → `{redirectUrl}` |
| `POST /api/pay/:token/callback-request` | "התקשרו אליי" (מצב טלפוני) |
| `…/api/admin/categories, zones, quotes, banners, staff, settings` | שאר מסכי הניהול |

## דגשים ייחודיים לחומרי בנייה
- **מחשבון כמות**: מ"ר ריצוף → כמה ארגזים (+10% פחת); נפח בטון → מ"ק; קיר → כמה בלוקים.
- **משלוח לפי משקל ואזור**, תוספת מנוף, מינימום הזמנה למשלוח.
- **משטחים ופיקדון משטח** (אופציונלי).
- **מחיר קבלן** — רמת מחיר לפי פרופיל.
- מחירים כוללים מע"מ (חובה בהצגה לצרכן).

## שלבי ביצוע
1. **UI ב-Lovable** עם נתוני דמה (הפרומפט ב-`LOVABLE_PROMPT.md`).
2. הקמת Cloudflare: Worker, D1 (migrations + seed), R2, Access ל-`/admin`, חיבור GitHub לפרסום אוטומטי.
3. עגלה + Checkout + יצירת הזמנה ב-`pending_payment`.
4. סליקה: `POST /api/orders` יוצר דף תשלום אצל הסולק, ו-webhook מעדכן ל-`paid`. בשלב הראשון אפשר גם "תשלום טלפוני" דרך המסוף הקיים.
5. מעקב הזמנה (polling) + התראות SMS/מייל.
6. פאנל ניהול.
7. דומיין, SEO בעברית, Google Analytics, הצהרת נגישות (תקן 5568 — חובה בישראל).

## החלטות פתוחות
- איזה סולק? (מומלץ לבקש הצעות מ-Grow, PayPlus, Cardcom)
- האם יש מערכת מלאי/הנהלת חשבונות קיימת שצריך להתחבר אליה (פריוריטי, רווחית, חשבשבת)?
- האם חובה הרשמה, או הזמנה כאורח (מומלץ: אורח + הרשמה אופציונלית)?
- אזורי משלוח ותעריפים.
- האם מוכרים גם לקבלנים בתנאי אשראי (שוטף+)?
