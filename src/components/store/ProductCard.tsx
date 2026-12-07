import { Link } from "@tanstack/react-router";
import { FileText, ShoppingCart } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { Product } from "@/types/catalog";
import { useCart } from "@/lib/cart";
import { formatILS } from "@/lib/format";
import { cn } from "@/lib/utils";

import { QuantityStepper } from "./QuantityStepper";
import { StockBadge } from "./StockBadge";

export function ProductCard({ product, className, priority = false }: { product: Product; className?: string; priority?: boolean }) {
  const { addItem } = useCart();
  const [qty, setQty] = useState(1);
  const soldOut = product.stock === "out";
  // Price 0 = "price on request": no cart, ask for a quote instead.
  const onRequest = product.price <= 0;
  const image = product.images[0];
  const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;

  return (
    <article className={cn("group relative flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-card transition-shadow hover:shadow-raised", className)}>
      <Link to="/product/$slug" params={{ slug: product.slug }} className="relative block aspect-square overflow-hidden bg-muted" tabIndex={-1} aria-hidden="true">
        {image && (
          <img
            src={image}
            alt=""
            width={720}
            height={720}
            loading={priority ? "eager" : "lazy"}
            className={cn("size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]", soldOut && "opacity-60 grayscale")}
          />
        )}
        {discount > 0 && <span className="absolute start-3 top-3 rounded-md bg-primary px-2 py-1 text-xs font-bold text-primary-foreground">מבצע −{discount}%</span>}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">{product.brand}</span>
          <StockBadge status={product.stock} />
        </div>
        <h3 className="line-clamp-2 min-h-[2.75rem] text-base font-bold leading-snug text-foreground">
          <Link to="/product/$slug" params={{ slug: product.slug }} className="rounded-sm hover:text-primary">
            {product.name}
          </Link>
        </h3>
        {onRequest ? (
          <div className="mt-auto">
            <p className="text-lg font-extrabold text-foreground">מחיר לפי הצעה</p>
            <p className="text-xs text-muted-foreground">{product.unitLabel} · צרו קשר לקבלת מחיר</p>
          </div>
        ) : (
        <div className="mt-auto">
          <p className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-xl font-extrabold tabular-nums text-foreground">{formatILS(product.price)}</span>
            <span className="text-sm text-muted-foreground">/ {product.unitLabel}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {product.oldPrice && (
              <s className="me-2 tabular-nums">
                <span className="sr-only">במקום </span>
                {formatILS(product.oldPrice)}
              </s>
            )}
            כולל מע״מ
          </p>
        </div>
        )}
        {onRequest ? (
          <Button asChild size="sm" variant="outline" className="mt-2 font-bold">
            <Link to="/quote" search={{ item: product.name }} aria-label={`בקשת הצעת מחיר: ${product.name}`}>
              <FileText aria-hidden="true" /> בקשת הצעת מחיר
            </Link>
          </Button>
        ) : (
        <div className="mt-2 flex flex-wrap gap-2">
          <QuantityStepper value={qty} onChange={setQty} size="sm" label={`כמות עבור ${product.name}`} disabled={soldOut} />
          <Button
            size="sm"
            className="min-w-0 flex-1 font-bold"
            disabled={soldOut}
            onClick={() => {
              addItem(product, qty);
              setQty(1);
            }}
            aria-label={soldOut ? `${product.name} – אזל מהמלאי` : `הוספה לעגלה: ${product.name}`}
          >
            <ShoppingCart aria-hidden="true" />
            {soldOut ? "אזל" : "הוספה לעגלה"}
          </Button>
        </div>
        )}
      </div>
    </article>
  );
}
