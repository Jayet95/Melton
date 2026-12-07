import { isEnglish, t } from "@/lib/i18n";
import type { OpeningHoursDay, StoreSettings } from "@/types/settings";

const DAY_LETTERS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const DAY_SHORT_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "א׳–ה׳ 08:00–16:00 · ו׳ 08:00–13:00 · שבת סגור" ("Sun–Thu 08:00–16:00 · Fri 08:00–13:00 · Sat Closed" in English). */
export function hoursSummary(hours: OpeningHoursDay[]): string {
  const letters = isEnglish() ? DAY_SHORT_EN : DAY_LETTERS;
  const sorted = [...hours].sort((a, b) => a.day - b.day);
  const groups: { from: number; to: number; open: string | null; close: string | null }[] = [];
  for (const h of sorted) {
    const last = groups.at(-1);
    if (last && last.open === h.open && last.close === h.close && last.to === h.day - 1) last.to = h.day;
    else groups.push({ from: h.day, to: h.day, open: h.open, close: h.close });
  }
  return groups
    .map((g) => {
      const days = g.from === 6 && g.to === 6 ? t("שבת") : g.from === g.to ? letters[g.from] : `${letters[g.from]}–${letters[g.to]}`;
      return g.open && g.close ? `${days} ${g.open}–${g.close}` : `${days} ${t("סגור")}`;
    })
    .join(" · ");
}

/** Lines for a table: [{ days, time }] */
export function hoursRows(hours: OpeningHoursDay[]): { days: string; time: string }[] {
  return hoursSummary(hours)
    .split(" · ")
    .map((part) => {
      const i = part.lastIndexOf(" ");
      return { days: part.slice(0, i), time: part.slice(i + 1) };
    });
}

function israelNow(now: Date): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jerusalem", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { day, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Whether the store is open at `now`, in Israel time. */
export function isOpenNow(hours: OpeningHoursDay[], now: Date): boolean {
  const { day, minutes } = israelNow(now);
  const today = hours.find((h) => h.day === day);
  if (!today?.open || !today.close) return false;
  return minutes >= toMinutes(today.open) && minutes < toMinutes(today.close);
}

const digits = (phone: string) => phone.replace(/\D/g, "");

/** 052-382-2500 → tel:+972523822500 */
export function telHref(phone: string): string {
  const d = digits(phone);
  return `tel:+972${d.startsWith("0") ? d.slice(1) : d}`;
}

/** WhatsApp link with an optional prefilled message. */
export function whatsappHref(phone: string, message?: string): string {
  const d = digits(phone);
  const intl = `972${d.startsWith("0") ? d.slice(1) : d}`;
  return `https://wa.me/${intl}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

/** The address for display, in the current language. */
export function fullAddress(s: Pick<StoreSettings, "address" | "city">): string {
  return `${t(s.address)}, ${t(s.city)}`;
}

/** The address as stored (Hebrew), for map and navigation searches. */
function mapAddress(s: Pick<StoreSettings, "address" | "city">): string {
  return `${s.address}, ${s.city}`;
}

export function wazeHref(s: Pick<StoreSettings, "address" | "city">): string {
  return `https://waze.com/ul?q=${encodeURIComponent(mapAddress(s))}&navigate=yes`;
}

export function googleMapsHref(s: Pick<StoreSettings, "address" | "city">): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapAddress(s))}`;
}

export function googleMapsEmbed(s: Pick<StoreSettings, "address" | "city">): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(mapAddress(s))}&output=embed&hl=${isEnglish() ? "en" : "he"}`;
}
