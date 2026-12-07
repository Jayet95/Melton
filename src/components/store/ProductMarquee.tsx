import type { Product } from "@/types/catalog";

import { ProductCard } from "./ProductCard";

/**
 * A continuously moving row of product cards (best sellers on the home page).
 * The list is rendered twice so the loop is seamless; the copy is hidden from screen readers.
 * Pauses on hover and keyboard focus, and stops for reduced motion / the "stop animations" setting.
 */
export function ProductMarquee({ products, label }: { products: Product[]; label: string }) {
  if (products.length === 0) return null;
  // Short lists are repeated so the strip is always wider than the screen.
  const base = products.length >= 6 ? products : Array.from({ length: Math.ceil(6 / products.length) }, () => products).flat();
  const seconds = Math.max(20, base.length * 5);
  return (
    <div className="marquee overflow-hidden" role="region" aria-label={label}>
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
  );
}
