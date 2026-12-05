import type { FulfilmentMethod } from "@/types/delivery";

import type { Order, OrderStatus } from "@/types/order";

/** Customer-facing tracking steps in order. Pickup orders skip "out for delivery". */
export function trackingSteps(method: FulfilmentMethod): { status: OrderStatus; label: string }[] {
  const steps: { status: OrderStatus; label: string }[] = [
    { status: "paid", label: "התקבלה ושולמה" },
    { status: "seen", label: "נצפתה ע״י הצוות" },
    { status: "picking", label: "בליקוט והכנה" },
    { status: "ready", label: method === "delivery" ? "מוכנה למשלוח" : "מוכנה לאיסוף" },
  ];
  if (method === "delivery") steps.push({ status: "out_for_delivery", label: "יצאה למשלוח" });
  steps.push({ status: "delivered", label: method === "delivery" ? "נמסרה" : "נאספה" });
  return steps;
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "ממתינה לתשלום",
  paid: "שולמה",
  seen: "נצפתה",
  picking: "בליקוט",
  ready: "מוכנה",
  out_for_delivery: "יצאה למשלוח",
  delivered: "נמסרה",
  cancelled: "בוטלה",
  refunded: "זוכתה",
};

export function isClosedNegative(status: OrderStatus): boolean {
  return status === "cancelled" || status === "refunded";
}

/** The next customer-facing status, or null when the order is finished or cancelled. */
export function nextStatus(order: Pick<Order, "status" | "fulfilment">): OrderStatus | null {
  if (isClosedNegative(order.status)) return null;
  if (order.status === "pending_payment") return "paid";
  const steps = trackingSteps(order.fulfilment.method).map((s) => s.status);
  const i = steps.indexOf(order.status);
  return i >= 0 && i < steps.length - 1 ? (steps[i + 1] ?? null) : null;
}
