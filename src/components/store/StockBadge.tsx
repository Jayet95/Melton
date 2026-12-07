import { CheckCircle2, CircleAlert, CircleX } from "lucide-react";

import { STOCK_LABELS, type StockStatus } from "@/types/catalog";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const styles: Record<StockStatus, string> = {
  // Darker green text so the small label keeps 4.5:1 contrast on the tinted background.
  in: "bg-success/12 text-[oklch(0.4_0.1_150)] border-success/25",
  low: "bg-warning/25 text-warning-foreground border-warning/50",
  out: "bg-muted text-muted-foreground border-border",
};

/** Text + icon, never color alone. */
export function StockBadge({ status, className }: { status: StockStatus; className?: string }) {
  const Icon = status === "in" ? CheckCircle2 : status === "low" ? CircleAlert : CircleX;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold", styles[status], className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {t(STOCK_LABELS[status])}
    </span>
  );
}
