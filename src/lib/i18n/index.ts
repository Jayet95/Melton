// Store language (Hebrew default, English optional). The choice is a cookie, so the server
// renders the right language and direction; switching reloads the page.
// Usage: t("עגלת קניות") → "Cart" in English, the Hebrew text itself in Hebrew. The Hebrew
// string is the key, so untranslated text simply stays Hebrew. Variables: t("{n} מוצרים", { n: 3 }).
// Catalog data (products, categories) has its own English fields: see localName().
import { enUS, he } from "date-fns/locale";

import { EN } from "./en";

export type Lang = "he" | "en";
export const LANG_COOKIE = "melton_lang";

/** Set by the server entry: the request being rendered (for its cookie). */
declare global {
  var __meltonSsrRequest: (() => Request | undefined) | undefined;
}

let clientLang: Lang | undefined;

function readCookie(cookie: string | null | undefined): Lang {
  const m = /(?:^|;\s*)melton_lang=(he|en)\b/.exec(cookie ?? "");
  return m?.[1] === "en" ? "en" : "he";
}

/** The current page's language. The admin panel is always Hebrew. */
export function getLang(): Lang {
  if (typeof document === "undefined") {
    const req = globalThis.__meltonSsrRequest?.();
    if (!req || new URL(req.url).pathname.startsWith("/admin")) return "he";
    return readCookie(req.headers.get("cookie"));
  }
  if (window.location.pathname.startsWith("/admin")) return "he";
  clientLang ??= readCookie(document.cookie);
  return clientLang;
}

export const isEnglish = () => getLang() === "en";
export const dir = () => (isEnglish() ? "ltr" : "rtl");
/** date-fns locale for the current language. */
export const dateLocale = () => (isEnglish() ? enUS : he);

/** Switches language (one year cookie) and reloads so everything re-renders in it. */
export function setLang(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
  window.location.reload();
}

/** Translates a Hebrew UI string (see the file comment). */
export function t(heText: string, vars?: Record<string, string | number>): string {
  let out = isEnglish() ? (EN[heText] ?? heText) : heText;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

/** Display name of a product or category in the current language. */
export function localName(x: { name: string; nameEn?: string | undefined }): string {
  return isEnglish() && x.nameEn ? x.nameEn : x.name;
}

/** Description of a product in the current language. */
export function localDescription(x: { description: string; descriptionEn?: string | undefined }): string {
  return isEnglish() && x.descriptionEn ? x.descriptionEn : x.description;
}
