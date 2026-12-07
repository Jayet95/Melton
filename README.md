# מלטון מסחר וחומרי בנייה

אתר מסחר בעברית לחומרי בנייה — מלטון חברה למסחר וייצור בע״מ, רחוב המחקר 12, לוד.

- [תוכנית האתר](docs/PLAN.md)
- [פרומפטים ל-Lovable](docs/LOVABLE_PROMPT.md)
- [לוגו](assets/logo/README.md)

## מבנה
| תיקייה | מה יש בה |
|---|---|
| `src/` | האתר (Lovable · TanStack Start · React · Tailwind). כל הנתונים דרך `src/lib/api.ts` |
| `worker/` | ה-API של Cloudflare תחת `/api/*` (`api.ts` נתבים, `routes/` לוגיקה, `lib/` D1/הרשאות), מחובר דרך `src/server.ts` |
| `worker/db/` | סכמת D1 (`migrations/`) ו-`seed.sql` (קטלוג לדוגמה) |
| `wrangler.jsonc` | הגדרות ה-Worker `melton-shop` (דומיין `shop.melton-g.com`). nitro ממזג אותו ל-`.output/server/wrangler.json` |
| `coming-soon/` | דף "האתר בבנייה" שכרגע באוויר ב-shop.melton-g.com |
| `scripts/preview-config.mjs` | הופך את ה-build ל-Worker תצוגה מקדימה (`melton-shop-preview`, בלי הדומיין) |
| `assets/logo/` | קבצי הלוגו המקוריים |

## פקודות
```sh
npm install --legacy-peer-deps
npm run dev              # פיתוח (מצב mock — בלי VITE_API_URL)
npm test                 # בדיקות כללי עסק
npm run build:cf         # build ל-Cloudflare עם ה-API האמיתי → .output/
npm run deploy:preview   # תצוגה מקדימה (DB נפרד): https://melton-shop-preview.jayet95.workers.dev
npm run deploy:live      # ⚠️ האתר המלא ל-shop.melton-g.com (מחליף את דף "בבנייה")
npm run db:migrate       # הרצת migrations חדשים על D1 של פרודקשן
npm run seed:generate    # יצירה מחדש של worker/db/seed.sql מהקטלוג לדוגמה
npx wrangler deploy --config coming-soon/wrangler.jsonc   # פרסום מחדש של דף "בבנייה"
```

ברשת העבודה (Cato) צריך לפני פקודות wrangler/npm:
`$env:NODE_EXTRA_CA_CERTS = "$env:USERPROFILE\.certs\cato-root.pem"`

## מסד נתונים (D1)
| DB | שימוש |
|---|---|
| `melton-shop` | פרודקשן (shop.melton-g.com) |
| `melton-shop-preview` | התצוגה המקדימה — הזמנות בדיקה לא נוגעות בנתונים אמיתיים |

שני ה-DB כוללים קטלוג לדוגמה (72 מוצרים, מחירים ומלאי לדוגמה — לעדכן באדמין) ושני מנהלים.
הוספת מנהל ידנית (או מהאדמין: משתמשים → הוספה):
```sh
npx wrangler d1 execute melton-shop --remote --command "INSERT INTO users (id,email,data) VALUES ('u-x','name@example.com','{\"id\":\"u-x\",\"name\":\"שם\",\"email\":\"name@example.com\",\"role\":\"admin\",\"active\":true,\"invited\":false}')"
```

## אדמין והתחברות
`/admin` ו-`/api/admin/*` מוגנים ע"י **Cloudflare Access**. עד שמגדירים אותו, האדמין בענן מחזיר "נדרשת התחברות".
1. Cloudflare → Zero Trust → Access → Applications → Self-hosted. יעדים: `shop.melton-g.com/admin`, `shop.melton-g.com/api/admin`, `shop-preview.melton-g.com/admin`, `shop-preview.melton-g.com/api/admin`. מדיניות Allow: המיילים של המנהלים (One-time PIN במייל).
2. להעתיק את ה-team domain (`xxx.cloudflareaccess.com`) ואת ה-AUD של האפליקציה, ולשים אותם בשני ה-Workers:
   `npx wrangler secret put ACCESS_TEAM_DOMAIN --name melton-shop` · `npx wrangler secret put ACCESS_AUD --name melton-shop` (ושוב עם `--name melton-shop-preview`)
   התצוגה המקדימה ב-`*.workers.dev` לא מוגנת ע"י Access, ולכן האדמין שם תמיד נעול — נכנסים דרך `shop-preview.melton-g.com/admin`.
3. מקומית (`wrangler dev`) אפשר בלי Access: `--var DEV_ADMIN_EMAIL:<מייל של מנהל>` — עובד רק מ-localhost.

## מיילים למנהל: הזמנה חדשה + דוח יומי
על כל הזמנה חדשה מהאתר נשלח מייל מיידי (`worker/lib/owner-email.ts`, נקרא מ-`notify.ts`) לאותו נמען `REPORT_TO`.
כל יום א'–ו' ב-15:00 UTC (17:00/18:00 בישראל) נשלח דוח: הזמנות ותשלומים מאז הדוח הקודם, מה דורש טיפול (ממתינות לתשלום, לא נצפו, מוכנות, משלוחים מחר, דרישות תשלום פתוחות) ומלאי נמוך/אזל.
- הקוד: `worker/lib/daily-report.ts` (התוכן), `worker/routes/reports.ts` (`/api/admin/reports/daily`), `worker/entry/cron-entry.mjs` (cron + שליחה). `scripts/add-cron-entry.mjs` מחבר את ה-wrapper אחרי ה-build.
- דרוש: Cloudflare Email Routing פעיל על `melton-g.com`, והמייל של המקבל מאומת כ-Destination address.
- הנמען הוא secret: `npx wrangler secret put REPORT_TO --name melton-shop` (וגם `--name melton-shop-preview`).
- שליחה ידנית (מנהל מחובר): `POST /api/admin/reports/daily/send`. בתצוגה המקדימה אין cron, רק שליחה ידנית.
- בדיקה מקומית: `wrangler dev --config .output/server/wrangler.json --var REPORT_TO:x@example.com` ואז `curl "http://localhost:8787/cdn-cgi/handler/scheduled?cron=0+15+*+*+SUN-FRI"` — המייל נשמר כקובץ ‎.eml.

## מה עוד לא מחובר
- **סליקה**: אין סולק. הזמנה מהאתר נשארת "ממתינה לתשלום" והחנות גובה בטלפון / בדרישת תשלום ("קישור חיצוני" כבר עובד).
- **SMS / מייל / וואטסאפ**: `worker/lib/notify.ts` רק רושם ללוג.
- **תמונות מוצרים**: אין עדיין העלאה ל-R2; כרגע תמונה להמחשה.
