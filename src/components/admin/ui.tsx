import { Pencil } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { STATUS_LABELS } from "@/lib/order-status";
import type { OrderStatus } from "@/types/order";
import { PRODUCT_STATUS_LABELS, type AdminProduct, type ProductStatus } from "@/types/admin";
import { cn } from "@/lib/utils";

const orderTone: Record<OrderStatus, string> = {
  pending_payment: "bg-muted text-muted-foreground",
  paid: "bg-primary/15 text-primary",
  seen: "bg-warning/25 text-warning-foreground",
  picking: "bg-warning/25 text-warning-foreground",
  ready: "bg-secondary/15 text-secondary",
  out_for_delivery: "bg-secondary text-secondary-foreground",
  delivered: "bg-success/15 text-success",
  cancelled: "bg-destructive/15 text-destructive",
  refunded: "bg-destructive/15 text-destructive",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-bold", orderTone[status])}>{STATUS_LABELS[status]}</span>;
}

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  const tone = status === "active" ? "bg-success/15 text-success" : status === "hidden" ? "bg-muted text-muted-foreground" : "bg-warning/25 text-warning-foreground";
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-bold", tone)}>{PRODUCT_STATUS_LABELS[status]}</span>;
}

export type StockLevel = "in" | "low" | "out";
export function stockLevel(p: Pick<AdminProduct, "stockQty" | "lowStockThreshold">): StockLevel {
  if (p.stockQty <= 0) return "out";
  if (p.stockQty <= p.lowStockThreshold) return "low";
  return "in";
}

export function StatCard({ label, value, icon, tone = "default" }: { label: string; value: ReactNode; icon: ReactNode; tone?: "default" | "warning" | "primary" }) {
  return (
    <div className="flex items-center gap-4 rounded-lg border border-border bg-card p-4 shadow-card">
      <span className={cn("grid size-12 shrink-0 place-items-center rounded-lg", tone === "warning" ? "bg-warning/25 text-warning-foreground" : tone === "primary" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground")}>{icon}</span>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-extrabold tabular-nums">{value}</p>
      </div>
    </div>
  );
}

/**
 * Click-to-edit number. Enter saves, Escape cancels. `display` renders the value when not editing.
 */
export function InlineNumber({
  value,
  onSave,
  display,
  label,
  disabled,
  step = "any",
  integer,
}: {
  value: number;
  onSave: (v: number) => boolean;
  display: ReactNode;
  label: string;
  disabled?: boolean;
  step?: string;
  integer?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) {
      setDraft(String(value));
      requestAnimationFrame(() => ref.current?.select());
    }
  }, [editing, value]);

  if (disabled) return <span className="tabular-nums">{display}</span>;

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="group inline-flex items-center gap-1 rounded px-1 py-0.5 tabular-nums hover:bg-muted" aria-label={`עריכת ${label}`}>
        {display}
        <Pencil className="size-3 opacity-0 transition-opacity group-hover:opacity-60 group-focus-visible:opacity-60" aria-hidden="true" />
      </button>
    );
  }

  const commit = () => {
    const n = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(n) && (!integer || Number.isInteger(n)) && onSave(n)) setEditing(false);
  };

  return (
    <input
      ref={ref}
      type="number"
      inputMode="decimal"
      step={step}
      aria-label={label}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        }
        if (e.key === "Escape") setEditing(false);
      }}
      onBlur={() => setEditing(false)}
      className="h-8 w-24 rounded border border-primary bg-card px-2 text-sm tabular-nums focus:outline-hidden focus:ring-2 focus:ring-ring/30"
    />
  );
}

export const adminInput =
  "h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-hidden focus:ring-2 focus:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60";

export function Panel({ title, children, actions, className }: { title?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-lg border border-border bg-card p-4 shadow-card sm:p-5", className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
