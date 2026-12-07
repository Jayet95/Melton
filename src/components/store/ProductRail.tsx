import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { isEnglish, t } from "@/lib/i18n";
import type { Product } from "@/types/catalog";

import { ProductCard } from "./ProductCard";

/** Horizontally scrolling row of product cards with previous/next buttons (RTL aware). */
export function ProductRail({ products, label }: { products: Product[]; label: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    // scrollLeft is 0 at the start; it grows negative in RTL and positive in LTR.
    const pos = Math.abs(el.scrollLeft);
    setCanPrev(pos > 4);
    setCanNext(pos + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = scroller.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const scrollBy = (direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    // direction 1 = forward = toward the left in RTL, toward the right in LTR.
    const sign = isEnglish() ? 1 : -1;
    el.scrollBy({ left: sign * direction * el.clientWidth * 0.85, behavior: "smooth" });
  };

  // "Previous" points to the start side: right in Hebrew, left in English.
  const PrevIcon = isEnglish() ? ChevronLeft : ChevronRight;
  const NextIcon = isEnglish() ? ChevronRight : ChevronLeft;

  return (
    <div className="relative">
      <div className="mb-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => scrollBy(-1)}
          disabled={!canPrev}
          aria-label={t("מוצרים קודמים")}
          className="grid size-10 place-items-center rounded-full border border-border bg-card text-foreground shadow-card transition hover:bg-muted disabled:opacity-40"
        >
          <PrevIcon className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => scrollBy(1)}
          disabled={!canNext}
          aria-label={t("מוצרים הבאים")}
          className="grid size-10 place-items-center rounded-full border border-border bg-card text-foreground shadow-card transition hover:bg-muted disabled:opacity-40"
        >
          <NextIcon className="size-5" />
        </button>
      </div>
      <div
        ref={scroller}
        role="region"
        aria-label={label}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2"
      >
        {products.map((p) => (
          <ProductCard key={p.slug} product={p} className="w-[72%] shrink-0 snap-start sm:w-[44%] md:w-[31%] lg:w-[23.5%]" />
        ))}
      </div>
    </div>
  );
}
