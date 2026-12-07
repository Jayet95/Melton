import type { FulfilmentMethod, Unloading } from "./delivery";

/** Order types. Money in agorot. */

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "seen"
  | "picking"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "refunded";

export interface OrderItem {
  slug: string;
  name: string;
  sku: string;
  unitLabel: string;
  price: number;
  qty: number;
  weightKg: number;
  /** Customer request for this line, e.g. cutting sizes ("חיתוך: ..."). */
  note?: string;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  at: string;
  by?: string;
  note?: string;
}

export interface OrderCustomer {
  name: string;
  phone: string;
  email: string;
  taxId: string;
  company: string;
}

/** When the customer needs the goods (the store calls to set the exact time). */
export type NeededWhen = "today" | "tomorrow" | "date" | "flexible";
export const NEEDED_WHEN_LABELS: Record<NeededWhen, string> = {
  today: "היום – דחוף",
  tomorrow: "מחר",
  date: "בתאריך מסוים",
  flexible: "גמיש – לתאם בטלפון",
};

export interface OrderFulfilment {
  method: FulfilmentMethod;
  /** When the goods are needed; with "today"/"tomorrow"/"date" the date is in `date`. */
  when?: NeededWhen;
  city?: string;
  address?: string;
  notes?: string;
  /** Requested delivery date, YYYY-MM-DD. */
  date?: string;
  unloading?: Unloading;
  zoneId?: string;
}

export interface OrderTotals {
  subtotal: number;
  delivery: number;
  crane: number;
  total: number;
  weightKg: number;
}

export interface Order {
  number: string;
  /** Unguessable token for the public tracking link. */
  token: string;
  createdAt: string;
  customer: OrderCustomer;
  fulfilment: OrderFulfilment;
  items: OrderItem[];
  totals: OrderTotals;
  status: OrderStatus;
  history: OrderStatusEvent[];
  driver?: { name: string; phone: string };
  payment: { provider: string; reference: string; paidAt?: string; method?: string; last4?: string; approval?: string };
  internalNote?: string;
  source: "web" | "manual";
}

/** What the public tracking page receives: no email, phone masked. */
export interface PublicOrder {
  number: string;
  token: string;
  createdAt: string;
  customerFirstName: string;
  maskedPhone: string;
  fulfilment: OrderFulfilment;
  items: OrderItem[];
  totals: OrderTotals;
  status: OrderStatus;
  history: OrderStatusEvent[];
  driver?: { name: string; phone: string };
}

export interface CreateOrderInput {
  customer: OrderCustomer;
  fulfilment: OrderFulfilment;
  items: { slug: string; qty: number; note?: string }[];
  turnstileToken?: string;
}

export interface CreateOrderResult {
  orderNumber: string;
  trackingToken: string;
  total: number;
}

export interface StartPaymentResult {
  /** Hosted payment page URL; null when the payment completed without a redirect (mock). */
  redirectUrl: string | null;
  paid: boolean;
}
