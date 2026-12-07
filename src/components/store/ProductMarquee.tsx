import { Pause, Play } from "lucide-react";
import { useState, type ReactNode } from "react";

import type { Product } from "@/types/catalog";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { ProductCard } from "./ProductCard";

/**
 * A continuously moving row of product cards (best sellers on the home page).
 * The list is rendered twice so the loop is seamless; the copy is hidden from screen readers.
 * WCAG 2.2.2: a pause button stops it, and it also pauses on hover / keyboard focus and stops
 * for reduced motion or the accessibility menu's "stop animations".
 */
export function ProductMarquee({ products, title, titleId, action }: { products: Product[]; title: string; titleId: string; action?: ReactNode }) {
  const [paused, setPaused] = useState(false);
  if (products.length === 0) return null;
  // Short lists are repeated so the strip is always wider than the screen.
  const base = products.length >= 6 ? products : Array.from({ length: Math.ceil(6 / products.length) }, () => products).flat();
  const seconds = Math.max(20, base.length * 5);
  return (
    <>
      <div className="mx-auto mb-3 flex max-w-7xl items-center justify-between gap-4 px-4">
        <h2 id={titleId} className="text-xl font-extrabold text-foreground sm:text-2xl">{title}</h2>
        <div className="flex shrink-0 items-center gap-2">
          {action}
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-pressed={paused}
            aria-label={t("עצירת תנועת המוצרים")}
            title={paused ? t("הפעלת התנועה") : t("עצירת התנועה")}
            className="grid size-11 place-items-center rounded-full border border-border bg-card text-foreground shadow-card hover:bg-muted"
          >
            {paused ? <Play className="size-5" aria-hidden="true" /> : <Pause className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>
      <div className={cn("marquee overflow-hidden", paused && "marquee-paused")} role="region" aria-labelledby={titleId}>
        <ul className="marquee-track flex w-max gap-4 py-1" style={{ ["--marquee-duration" as string]: `${seconds}s` }}>
          {[...base, ...base].map((p, i) => {
            const copy = i >= base.length || base.indexOf(p) !== i;
            return (
              <li key={`${p.slug}-${i}`} className="w-44 shrink-0 sm:w-56" aria-hidden={copy || undefined} inert={copy || undefined}>
                <ProductCard product={p} className="h-full" />
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
