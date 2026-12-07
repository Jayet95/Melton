import { Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";

import { useCart, type CartLine } from "@/lib/cart";
import { formatILS } from "@/lib/format";
import { localName, t } from "@/lib/i18n";

import { QuantityStepper } from "./QuantityStepper";

export function CartLineItem({ line, onNavigate }: { line: CartLine; onNavigate?: () => void }) {
  const { setQty, removeItem } = useCart();
  const name = localName(line);
  return (
    <li className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 py-4 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
      <Link to="/product/$slug" params={{ slug: line.slug }} onClick={onNavigate} tabIndex={-1} aria-hidden="true" className="block aspect-square overflow-hidden rounded-md bg-muted">
        {line.image && <img src={line.image} alt="" width={160} height={160} loading="lazy" className="size-full object-cover" />}
      </Link>
      <div className="min-w-0 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to="/product/$slug" params={{ slug: line.slug }} onClick={onNavigate} className="line-clamp-2 text-sm font-bold text-foreground hover:underline">
              {name}
            </Link>
            <p className="text-xs text-muted-foreground">
              {line.brand} · {formatILS(line.price)} / {t(line.unitLabel)}
            </p>
            {line.note && <p className="mt-0.5 text-xs font-semibold text-foreground">{line.note.replace(/^חיתוך: /, t("חיתוך: "))}</p>}
          </div>
          <button
            type="button"
            onClick={() => removeItem(line.slug)}
            aria-label={t("הסרת {name} מהעגלה", { name })}
            className="grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <QuantityStepper value={line.qty} onChange={(n) => setQty(line.slug, n)} size="sm" label={t("כמות עבור {name}", { name })} />
          <span className="font-bold tabular-nums text-foreground">{formatILS(line.price * line.qty)}</span>
        </div>
      </div>
    </li>
  );
}
