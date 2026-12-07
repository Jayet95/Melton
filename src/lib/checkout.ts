import { z } from "zod";

import { NO_DELIVERY_DATES } from "@/lib/holidays";
import { t } from "@/lib/i18n";
import type { DeliveryQuote, DeliveryZone, Unloading } from "@/types/delivery";

/** Strip spaces and dashes: "050-123 4567" → "0501234567". */
export function normalizePhone(phone: string): string {
  return phone.replace(/[\s-]/g, "");
}

/** Israeli mobile: 05X-XXXXXXX (10 digits starting with 05). */
export function isIsraeliMobile(phone: string): boolean {
  return /^05\d{8}$/.test(normalizePhone(phone));
}

export function formatPhone(phone: string): string {
  const p = normalizePhone(phone);
  return p.length === 10 ? `${p.slice(0, 3)}-${p.slice(3)}` : phone;
}

/** 050-1234567 → 050-***4567 */
export function maskPhone(phone: string): string {
  const p = normalizePhone(phone);
  if (p.length < 7) return "***";
  return `${p.slice(0, 3)}-***${p.slice(-4)}`;
}

// Messages are functions so they're translated when validation runs, not when the module loads.
const msg = (he: string) => ({ error: () => t(he) });

export const customerSchema = z.object({
  name: z.string().trim().min(2, msg("נא למלא שם מלא")).max(100, msg("השם ארוך מדי")),
  phone: z.string().trim().refine(isIsraeliMobile, msg("מספר נייד לא תקין (לדוגמה 050-1234567)")),
  email: z.string().trim().email(msg("כתובת אימייל לא תקינה")).max(255),
  taxId: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{9}$/.test(v), msg("ח.פ / ת.ז צריך להכיל 9 ספרות"))
    .default(""),
  company: z.string().trim().max(100, msg("שם החברה ארוך מדי")).default(""),
});

export type CustomerDetails = z.infer<typeof customerSchema>;

/** Delivery cost for a zone (agorot): base fee, plus the zone's crane fee when crane unloading is chosen. */
/** Trucks needed for `weightKg` (at least one); no capacity set = always one truck. */
export function trucksNeeded(weightKg: number, truckCapacityKg?: number): number {
  if (!truckCapacityKg || truckCapacityKg <= 0 || !(weightKg > 0)) return 1;
  return Math.max(1, Math.ceil(weightKg / truckCapacityKg));
}

/** Delivery fee for a zone: the zone's fee (and crane fee) per truck, times the trucks the weight needs. */
export function quoteForZone(zone: DeliveryZone, subtotal: number, unloading: Unloading, weightKg = 0, truckCapacityKg?: number): DeliveryQuote {
  const trucks = trucksNeeded(weightKg, truckCapacityKg);
  const craneFee = (unloading === "crane" ? zone.craneFee : 0) * trucks;
  const baseFee = zone.baseFee * trucks;
  return {
    zoneId: zone.id,
    zoneName: zone.name,
    trucks,
    feePerTruck: zone.baseFee,
    baseFee,
    craneFee,
    total: baseFee + craneFee,
    minOrder: zone.minOrder,
    belowMinimum: subtotal < zone.minOrder,
    days: zone.days,
  };
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Whether a delivery can be requested for this date: from tomorrow on, never on Saturday
 * or a holiday, and only on the zone's delivery weekdays.
 */
export function isDeliveryDateAllowed(date: Date, today: Date, zoneDays?: number[]): boolean {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (d < start) return false;
  if (d.getDay() === 6) return false;
  if (NO_DELIVERY_DATES.includes(toDateKey(d))) return false;
  if (zoneDays && !zoneDays.includes(d.getDay())) return false;
  return true;
}
