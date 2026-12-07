import { createFileRoute, Link } from "@tanstack/react-router";
import { Info, MessageCircle, ShieldCheck, Truck, Warehouse } from "lucide-react";

import { Breadcrumbs } from "@/components/store/Breadcrumbs";
import { CartLineItem } from "@/components/store/CartLineItem";
import { Button } from "@/components/ui/button";

import { useSettings } from "@/hooks/use-settings";
import { fullAddress, whatsappHref } from "@/lib/hours";
import { useCart } from "@/lib/cart";
import { needsCrane } from "@/lib/cart-math";
import type { FulfilmentMethod } from "@/types/delivery";
import { formatILS, formatWeight } from "@/lib/format";
import { localName, t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: t("עגלת קניות | מלטון חומרי בנייה") },
      { name: "description", content: t("סיכום ההזמנה, בחירת משלוח או איסוף עצמי ומעבר לתשלום.") },
      { property: "og:title", content: t("עגלת קניות | מלטון חומרי בנייה") },
      { property: "og:description", content: t("סיכום ההזמנה, בחירת משלוח או איסוף עצמי ומעבר לתשלום.") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { lines, totals, method, setMethod } = useCart();
  const settings = useSettings();
  const methods: { value: FulfilmentMethod; title: string; text: string; icon: typeof Truck }[] = [
    { value: "delivery", title: t("משלוח"), text: t("עד האתר, עם מנוף לפי הצורך"), icon: Truck },
    { value: "pickup", title: t("איסוף עצמי"), text: fullAddress(settings), icon: Warehouse },
  ];

  const orderMessage = () => {
    const rows = lines.map((l) => `• ${localName(l)} (${l.sku}) × ${l.qty} – ${formatILS(l.price * l.qty)}`);
    return [
      t("שלום, אשמח להזמין:"),
      ...rows,
      t("סכום ביניים: {amount} ({method})", { amount: formatILS(totals.subtotal), method: method === "delivery" ? t("משלוח") : t("איסוף עצמי") }),
    ].join("\n");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      <Breadcrumbs items={[{ label: t("דף הבית"), link: { to: "/" } }, { label: t("עגלת קניות") }]} />
      <h1 className="mt-4 mb-6 text-3xl font-extrabold sm:text-4xl">{t("עגלת קניות")}</h1>

      {lines.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card px-6 py-16 text-center">
          <p className="text-lg font-bold">{t("העגלה ריקה")}</p>
          <p className="mt-1 text-muted-foreground">{t("הוסיפו מוצרים מהקטלוג והם יופיעו כאן.")}</p>
          <Button asChild className="mt-6" size="lg">
            <Link to="/catalog/{-$categorySlug}" params={{}}>{t("לקטלוג")}</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <section aria-labelledby="items-title" className="rounded-lg border border-border bg-card px-4 shadow-card sm:px-6">
            <h2 id="items-title" className="sr-only">
              {t("פריטים בעגלה")}
            </h2>
            <ul className="divide-y divide-border">
              {lines.map((line) => (
                <CartLineItem key={line.slug} line={line} />
              ))}
            </ul>
          </section>

          <aside aria-labelledby="summary-title" className="space-y-4 lg:sticky lg:top-44 lg:self-start">
            <fieldset className="rounded-lg border border-border bg-card p-5 shadow-card">
              <legend className="sr-only">{t("אופן קבלת ההזמנה")}</legend>
              <p className="mb-3 font-bold" aria-hidden="true">
                {t("אופן קבלת ההזמנה")}
              </p>
              <div className="grid gap-2">
                {methods.map(({ value, title, text, icon: Icon }) => (
                  <label
                    key={value}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-md border-2 p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                      method === value ? "border-primary bg-primary/5" : "border-border hover:bg-muted",
                    )}
                  >
                    <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} className="sr-only" />
                    <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block font-bold">{title}</span>
                      <span className="block text-xs text-muted-foreground">{text}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="rounded-lg border border-border bg-card p-5 shadow-card">
              <h2 id="summary-title" className="mb-4 text-lg font-bold">
                {t("סיכום הזמנה")}
              </h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t("סכום ביניים ({n} פריטים)", { n: totals.count })}</dt>
                  <dd className="tabular-nums">{formatILS(totals.subtotal)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t("משקל משוער")}</dt>
                  <dd className="tabular-nums">{formatWeight(totals.weightKg)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{method === "delivery" ? t("דמי משלוח") : t("איסוף עצמי")}</dt>
                  <dd className="tabular-nums">{method === "delivery" ? t("לפי אזור, בקופה") : t("חינם")}</dd>
                </div>
                <div className="flex justify-between border-t border-border pt-3 text-lg font-extrabold">
                  <dt>{method === "delivery" ? t("סה״כ לפני משלוח") : t("סה״כ לתשלום")}</dt>
                  <dd className="tabular-nums">{formatILS(totals.subtotal)}</dd>
                </div>
              </dl>
              <p className="mt-1 text-xs text-muted-foreground">{t("כל המחירים כוללים מע״מ")}</p>

              {method === "delivery" && (
                <p className="mt-4 flex gap-2 rounded-md bg-muted p-3 text-xs leading-relaxed text-foreground">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    {t("דמי המשלוח נקבעים לפי אזור האספקה ויחושבו בקופה לאחר בחירת העיר.")}
                    {needsCrane(totals.weightKg) && ` ${t("ההזמנה שוקלת מעל טון ותסופק במשאית מנוף.")}`}
                  </span>
                </p>
              )}

              <Button asChild size="lg" className="mt-5 h-12 w-full text-base font-bold">
                <Link to="/checkout">{t("להמשך לתשלום")}</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="mt-2 w-full font-semibold">
                <a href={whatsappHref(settings.whatsapp, orderMessage())} target="_blank" rel="noreferrer">
                  <MessageCircle aria-hidden="true" />
                  {t("שליחת ההזמנה בוואטסאפ")}
                </a>
              </Button>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-3.5" aria-hidden="true" /> {t("תשלום מאובטח")}
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
