/** Delivery types. Money in agorot. */

export interface DeliveryZone {
  id: string;
  name: string;
  cities: string[];
  baseFee: number;
  craneFee: number;
  minOrder: number;
  /** Delivery weekdays, 0 = Sunday … 5 = Friday. */
  days: number[];
}

export type Unloading = "manual" | "crane";
export type FulfilmentMethod = "delivery" | "pickup";

export interface DeliveryQuote {
  zoneId: string;
  zoneName: string;
  baseFee: number;
  craneFee: number;
  total: number;
  minOrder: number;
  belowMinimum: boolean;
  days: number[];
}

/** Short Hebrew weekday names, index 0 = Sunday. */
export const WEEKDAY_NAMES = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"] as const;
