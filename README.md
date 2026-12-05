# מלטון מסחר וחומרי בנייה

אתר מסחר בעברית לחומרי בנייה — מלטון חברה למסחר וייצור בע״מ, רחוב המחקר 12, לוד.

- [תוכנית האתר](docs/PLAN.md)
- [פרומפטים ל-Lovable](docs/LOVABLE_PROMPT.md)
- [לוגו](assets/logo/README.md)

## מבנה
| תיקייה | מה יש בה |
|---|---|
| `src/` | האתר (Lovable · TanStack Start · React · Tailwind). כל הנתונים דרך `src/lib/api.ts` |
| `worker/api.ts` | ה-API של Cloudflare תחת `/api/*`, מחובר דרך `src/server.ts` (Worker אחד לאתר ול-API) |
| `wrangler.jsonc` | הגדרות ה-Worker `melton-shop` (דומיין `shop.melton-g.com`). nitro ממזג אותו ל-`.output/server/wrangler.json` |
| `coming-soon/` | דף "האתר בבנייה" שכרגע באוויר ב-shop.melton-g.com |
| `scripts/preview-config.mjs` | הופך את ה-build ל-Worker תצוגה מקדימה (`melton-shop-preview`, בלי הדומיין) |
| `assets/logo/` | קבצי הלוגו המקוריים |

## פקודות
```sh
npm install --legacy-peer-deps
npm run dev              # פיתוח (מצב mock — בלי VITE_API_URL)
npm test                 # בדיקות כללי עסק
npm run build            # build ל-Cloudflare → .output/
npm run deploy:preview   # תצוגה מקדימה: https://melton-shop-preview.jayet95.workers.dev
npx wrangler deploy --config coming-soon/wrangler.jsonc   # פרסום מחדש של דף "בבנייה"
```

ברשת העבודה (Cato) צריך לפני פקודות wrangler/npm:
`$env:NODE_EXTRA_CA_CERTS = "$env:USERPROFILE\.certs\cato-root.pem"`

> העלאת האתר המלא ל-shop.melton-g.com (`npx wrangler deploy --config .output/server/wrangler.json` אחרי `npm run build`) רק כשה-API האמיתי מחובר. במצב mock ההזמנות לא נשמרות.
