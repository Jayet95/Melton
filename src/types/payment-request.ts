import type { FulfilmentMethod } from "./delivery";
import type { OrderItem } from "./order";

/** Payment requests for orders taken by phone or WhatsApp. Money in agorot. */

export type PaymentRequestMode = "gateway" | "external_link" | "phone";
export const PAYMENT_MODE_LABELS: Record<PaymentRequestMode, string> = {
  gateway: "תשלום אונליין דרך הסולק",
  external_link: "קישור חיצוני מהסולק",
  phone: "תשלום טלפוני",
};

export type PaymentChannel = "sms" | "whatsapp" | "email" | "link";
export const PAYMENT_CHANNEL_LABELS: Record<PaymentChannel, string> = { sms: "SMS", whatsapp: "WhatsApp", email: "מייל", link: "קישור" };

export type PaymentRequestStatus = "sent" | "opened" | "paid" | "expired" | "cancelled";
export const PAYMENT_REQUEST_STATUS_LABELS: Record<PaymentRequestStatus, string> = {
  sent: "נשלחה",
  opened: "נפתחה ע״י הלקוח",
  paid: "שולמה",
  expired: "פג תוקף",
  cancelled: "בוטלה",
};

export type ManualPaymentMethod = "terminal" | "transfer" | "cash" | "bit";
export const MANUAL_PAYMENT_LABELS: Record<ManualPaymentMethod, string> = {
  terminal: "כרטיס במסוף",
  transfer: "העברה",
  cash: "מזומן",
  bit: "ביט",
};

export interface PaymentRequest {
  id: string;
  token: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  amount: number;
  note: string;
  mode: PaymentRequestMode;
  externalUrl: string;
  channels: PaymentChannel[];
  createdAt: string;
  expiresAt: string;
  status: PaymentRequestStatus;
  openedAt: string | null;
  paidAt: string | null;
  sentCount: number;
  paidDetails: { reference: string; last4: string; approval: string; method: ManualPaymentMethod | "gateway" } | null;
  callbackRequestedAt: string | null;
}

export interface CreatePaymentRequestInput {
  amount: number;
  note: string;
  validHours: number;
  mode: PaymentRequestMode;
  externalUrl: string;
  channels: PaymentChannel[];
}

/** What the customer sees on /pay/:token. */
export interface PublicPaymentRequest {
  token: string;
  orderNumber: string;
  customerFirstName: string;
  items: OrderItem[];
  fulfilment: { method: FulfilmentMethod; city?: string; address?: string; date?: string };
  amount: number;
  note: string;
  expiresAt: string;
  mode: PaymentRequestMode;
  status: PaymentRequestStatus;
  trackingToken: string;
}
