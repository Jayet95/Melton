import { Check } from "lucide-react";

import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Step names in Hebrew; show them with t(). */
export const CHECKOUT_STEPS = ["פרטים", "משלוח", "תשלום"] as const;

export function CheckoutStepper({ current, onSelect }: { current: number; onSelect: (step: number) => void }) {
  return (
    <ol className="flex items-center gap-2" aria-label={t("שלבי ההזמנה")}>
      {CHECKOUT_STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2 last:flex-none">
            <button
              type="button"
              disabled={!done}
              onClick={() => onSelect(i)}
              aria-current={active ? "step" : undefined}
              className="flex items-center gap-2 rounded-md disabled:cursor-default"
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full border-2 text-sm font-bold",
                  done && "border-primary bg-primary text-primary-foreground",
                  active && "border-primary bg-card text-foreground",
                  !done && !active && "border-border bg-card text-muted-foreground",
                )}
              >
                {done ? <Check className="size-4" aria-hidden="true" /> : i + 1}
              </span>
              <span className={cn("text-sm font-semibold sm:text-base", active ? "text-foreground" : "text-muted-foreground")}>{t(label)}</span>
            </button>
            {i < CHECKOUT_STEPS.length - 1 && <span className={cn("h-0.5 flex-1 rounded-full", done ? "bg-primary" : "bg-border")} aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
