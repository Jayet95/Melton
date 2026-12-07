// Customer / store notifications (SMS, WhatsApp, email). No provider is connected yet, so events
// are only logged (visible in Cloudflare Workers logs). Plug a provider in here later.
import type { Order } from "@/types/order";

import type { Env } from "./d1";
import { buildNewOrderEmail, sendOwnerEmail } from "./owner-email";

export type NotifyEvent =
  | { kind: "order_created"; order: Order; origin: string }
  | { kind: "order_status"; order: Order; origin: string }
  | { kind: "tracking_link"; order: Order; origin: string }
  | { kind: "payment_request"; orderNumber: string; link: string; channels: string[] }
  | { kind: "quote"; name: string; origin: string }
  | { kind: "message"; name: string; origin: string }
  | { kind: "callback"; orderNumber: string; name: string; origin: string };

export async function notify(_env: Env, event: NotifyEvent): Promise<void> {
  const summary =
    "order" in event
      ? { kind: event.kind, order: event.order.number, status: event.order.status, track: `${event.origin}/track/${event.order.token}` }
      : event;
  console.log("[notify]", JSON.stringify(summary));
  // Owner gets an email for every new web order (the daily report summarises them again).
  if (event.kind === "order_created") await sendOwnerEmail(buildNewOrderEmail(event.order, event.origin));
}
