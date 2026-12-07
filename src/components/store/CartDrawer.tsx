import { Link } from "@tanstack/react-router";
import { ShoppingCart } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCart } from "@/lib/cart";
import { formatILS, formatWeight } from "@/lib/format";
import { isEnglish, t } from "@/lib/i18n";

import { CartLineItem } from "./CartLineItem";

export function CartDrawer() {
  const { lines, totals, isDrawerOpen, setDrawerOpen } = useCart();
  const close = () => setDrawerOpen(false);

  return (
    <Sheet open={isDrawerOpen} onOpenChange={setDrawerOpen}>
      {/* The cart opens from the end edge: left in Hebrew (RTL), right in English */}
      <SheetContent side={isEnglish() ? "right" : "left"} className="flex w-full flex-col gap-0 bg-card p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle className="flex items-center gap-2">
            <ShoppingCart className="size-5" aria-hidden="true" />
            {t("העגלה שלי")}
          </SheetTitle>
          <SheetDescription>{totals.count > 0 ? t("{n} פריטים", { n: totals.count }) : t("העגלה ריקה")}</SheetDescription>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <p className="text-muted-foreground">{t("עוד לא הוספתם מוצרים לעגלה.")}</p>
            <Button asChild onClick={close}>
              <Link to="/catalog/{-$categorySlug}" params={{}}>{t("לקטלוג")}</Link>
            </Button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-border overflow-y-auto px-5">
              {lines.map((line) => (
                <CartLineItem key={line.slug} line={line} onNavigate={close} />
              ))}
            </ul>
            <div className="space-y-3 border-t border-border bg-background px-5 py-4">
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t("משקל משוער")}</dt>
                  <dd className="tabular-nums">{formatWeight(totals.weightKg)}</dd>
                </div>
                <div className="flex justify-between text-base font-bold">
                  <dt>{t("סכום ביניים")}</dt>
                  <dd className="tabular-nums">{formatILS(totals.subtotal)}</dd>
                </div>
              </dl>
              <p className="text-xs text-muted-foreground">{t("כולל מע״מ. דמי משלוח יחושבו בקופה לפי אזור.")}</p>
              <div className="grid gap-2">
                <Button asChild size="lg" className="font-bold">
                  <Link to="/checkout" onClick={close}>{t("להמשך לתשלום")}</Link>
                </Button>
                <Button asChild variant="outline" size="lg" onClick={close}>
                  <Link to="/cart">{t("צפייה בעגלה המלאה")}</Link>
                </Button>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
