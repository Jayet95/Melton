import { format } from "date-fns";
import { Check, Phone } from "lucide-react";

import { formatPhone } from "@/lib/checkout";
import { dateLocale, isEnglish, t } from "@/lib/i18n";
import { trackingSteps } from "@/lib/order-status";
import type { Order, OrderStatus } from "@/types/order";
import { cn } from "@/lib/utils";

type TimelineOrder = Pick<Order, "status" | "history" | "fulfilment" | "driver">;

function reachedAt(order: TimelineOrder, status: OrderStatus): string | undefined {
  for (let i = order.history.length - 1; i >= 0; i--) {
    const e = order.history[i];
    if (e && e.status === status) return e.at;
  }
  return undefined;
}

export function OrderTimeline({ order }: { order: TimelineOrder }) {
  const steps = trackingSteps(order.fulfilment.method);
  const currentIndex = steps.findIndex((s) => s.status === order.status);
  const finished = currentIndex === steps.length - 1;

  return (
    <ol className="relative" aria-label={t("סטטוס ההזמנה")}>
      {steps.map((step, i) => {
        const done = i < currentIndex || (finished && i === currentIndex);
        const current = i === currentIndex && !finished;
        const at = i <= currentIndex ? reachedAt(order, step.status) : undefined;
        const showDriver = step.status === "out_for_delivery" && i <= currentIndex && order.driver;
        return (
          <li key={step.status} className="relative flex gap-4 pb-8 last:pb-0" aria-current={current ? "step" : undefined}>
            {i < steps.length - 1 && (
              <span
                className={cn("absolute start-[1.0625rem] top-9 h-[calc(100%-2.25rem)] w-0.5 transition-colors duration-700", i < currentIndex ? "bg-primary" : "bg-border")}
                aria-hidden="true"
              />
            )}
            <span className="relative grid size-9 shrink-0 place-items-center">
              {current && <span className="absolute inset-0 animate-ping rounded-full bg-primary/40 motion-reduce:animate-none" aria-hidden="true" />}
              <span
                className={cn(
                  "relative grid size-9 place-items-center rounded-full border-2 text-sm font-bold transition-colors duration-500",
                  done && "border-primary bg-primary text-primary-foreground",
                  current && "border-primary bg-card text-primary",
                  !done && !current && "border-border bg-card text-muted-foreground",
                )}
              >
                {done ? <Check className="size-4" aria-hidden="true" /> : i + 1}
              </span>
            </span>
            <div className="min-w-0 pt-1.5">
              <p className={cn("font-bold", !done && !current && "text-muted-foreground")}>
                {t(step.label)}
                {current && <span className="sr-only"> {t("(שלב נוכחי)")}</span>}
              </p>
              {at && <p className="text-sm text-muted-foreground tabular-nums">{format(new Date(at), isEnglish() ? "MMM d, yyyy · h:mm a" : "dd.MM.yyyy · HH:mm", { locale: dateLocale() })}</p>}
              {showDriver && order.driver && (
                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-md bg-muted px-3 py-2 text-sm">
                  <span>
                    {t("הנהג:")} <span className="font-bold">{order.driver.name}</span>
                  </span>
                  <a
                    href={`tel:${order.driver.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground hover:bg-primary-strong"
                    aria-label={t("התקשרות לנהג {name}, {phone}", { name: order.driver.name, phone: formatPhone(order.driver.phone) })}
                  >
                    <Phone className="size-4" aria-hidden="true" /> {t("התקשרות לנהג")}
                  </a>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
