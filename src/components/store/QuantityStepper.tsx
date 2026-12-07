import { Minus, Plus } from "lucide-react";

import { MAX_QTY } from "@/lib/cart";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  label: string;
  size?: "sm" | "md";
  disabled?: boolean;
  className?: string;
}

export function QuantityStepper({ value, onChange, label, size = "md", disabled, className }: QuantityStepperProps) {
  const set = (n: number) => onChange(Math.max(1, Math.min(MAX_QTY, Number.isFinite(n) ? Math.floor(n) : 1)));
  const btn = cn(
    "grid place-items-center text-foreground transition-colors hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed",
    size === "sm" ? "size-11" : "size-11",
  );
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex items-center rounded-md border border-input bg-card", disabled && "opacity-60", className)}
    >
      <button type="button" className={cn(btn, "rounded-s-md")} onClick={() => set(value + 1)} disabled={disabled || value >= MAX_QTY} aria-label={t("הגדלת כמות")}>
        <Plus className="size-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_QTY}
        value={value}
        disabled={disabled}
        aria-label={t("כמות")}
        onChange={(e) => set(Number(e.target.value))}
        className={cn(
          "h-full w-12 border-x border-input bg-transparent text-center font-semibold tabular-nums [appearance:textfield] focus:outline-hidden [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          size === "sm" ? "h-11 text-sm" : "h-11",
        )}
      />
      <button type="button" className={cn(btn, "rounded-e-md")} onClick={() => set(value - 1)} disabled={disabled || value <= 1} aria-label={t("הקטנת כמות")}>
        <Minus className="size-4" />
      </button>
    </div>
  );
}
