import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { BadgeCheck, FileText, ShoppingCart, Truck, Warehouse } from "lucide-react";
import { useEffect, useState } from "react";

import { Breadcrumbs } from "@/components/store/Breadcrumbs";
import { ProductRail } from "@/components/store/ProductRail";
import { QuantityCalculator } from "@/components/store/QuantityCalculator";
import { QuantityStepper } from "@/components/store/QuantityStepper";
import { StockBadge } from "@/components/store/StockBadge";
import { Button } from "@/components/ui/button";
import { categoriesQuery, productQuery, relatedQuery } from "@/lib/queries";
import { SALE_UNIT_LABELS } from "@/types/catalog";
import { useCart } from "@/lib/cart";
import { formatILS } from "@/lib/format";
import { localDescription, localName, t } from "@/lib/i18n";
import { productImages, productJsonLd } from "@/lib/seo";
import { CutToSize, cutNote, type CutRequest } from "@/components/store/CutToSize";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/product/$slug")({
  loader: async ({ params, context }) => {
    const product = await context.queryClient.ensureQueryData(productQuery(params.slug));
    if (!product) throw notFound();
    void context.queryClient.prefetchQuery(relatedQuery(params.slug));
    return { name: localName(product), brand: product.brand, description: localDescription(product), jsonLd: productJsonLd(product), image: productImages(product)[0] ?? "" };
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: t("מוצר לא נמצא | מלטון") }, { name: "robots", content: "noindex" }] };
    }
    const title = loaderData.brand
      ? t("{name} – {brand} | מלטון חומרי בנייה", { name: loaderData.name, brand: loaderData.brand })
      : t("{name} | מלטון חומרי בנייה", { name: loaderData.name });
    return {
      meta: [
        { title },
        { name: "description", content: loaderData.description },
        { property: "og:title", content: title },
        { property: "og:description", content: loaderData.description },
        { property: "og:type", content: "product" },
        ...(loaderData.image ? [{ property: "og:image", content: loaderData.image }] : []),
        { name: "twitter:card", content: "summary_large_image" },
      ],
      // schema.org Product, so Google shows the price and availability.
      scripts: [{ type: "application/ld+json", children: JSON.stringify(loaderData.jsonLd) }],
    };
  },
  notFoundComponent: ProductNotFound,
  errorComponent: ProductError,
  component: ProductPage,
});

function ProductNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold">{t("המוצר לא נמצא")}</h1>
      <p className="mt-2 text-muted-foreground">{t("ייתכן שהמוצר הוסר מהקטלוג.")}</p>
      <Button asChild className="mt-6">
        <Link to="/catalog/{-$categorySlug}" params={{}}>{t("לקטלוג")}</Link>
      </Button>
    </div>
  );
}

function ProductError() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold">{t("לא הצלחנו לטעון את המוצר")}</h1>
      <Button asChild className="mt-6">
        <Link to="/">{t("לדף הבית")}</Link>
      </Button>
    </div>
  );
}

function ProductPage() {
  const { slug } = Route.useParams();
  // Keyed so quantity and selected image reset when moving between products.
  return <ProductView key={slug} slug={slug} />;
}

function ProductView({ slug }: { slug: string }) {
  const { data: product } = useSuspenseQuery(productQuery(slug));
  const { data: categories = [] } = useQuery(categoriesQuery());
  const { data: related = [] } = useQuery(relatedQuery(slug));
  const { addItem } = useCart();
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);

  // Lift the floating buttons above the sticky add-to-cart bar on phones.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const set = () => document.documentElement.style.setProperty("--sticky-bar-h", mq.matches ? "4.75rem" : "0px");
    set();
    mq.addEventListener("change", set);
    return () => {
      mq.removeEventListener("change", set);
      document.documentElement.style.removeProperty("--sticky-bar-h");
    };
  }, []);

  if (!product) return <ProductNotFound />;

  const category = categories.find((c) => c.slug === product.category);
  const soldOut = product.stock === "out";
  // Price 0 = "price on request": no cart, ask for a quote instead.
  const onRequest = product.price <= 0;
  const mainImage = product.images[activeImage] ?? product.images[0];
  const [cut, setCut] = useState<CutRequest>({ wanted: false, details: "" });
  const note = product.cutToSize ? cutNote(cut) : "";
  const add = () => addItem(product, qty, note ? { note } : undefined);
  // The quote form gets the product (and cutting sizes) as its first line.
  const quoteItem = `${product.name}${note ? ` – ${note}` : ""}`.slice(0, 200);
  const name = localName(product);
  const unitLabel = t(product.unitLabel);

  const specRows: [string, string][] = [
    [t("מותג"), product.brand],
    [t("מק״ט"), product.sku],
    [t("יחידת מכירה"), `${t(SALE_UNIT_LABELS[product.saleUnit])} – ${unitLabel}`],
    [t("משקל"), product.specs.weight],
    [t("מידות"), product.specs.dimensions],
    [t("תקן"), product.specs.standard],
    [t("חומר"), product.specs.material],
    [t("כיסוי"), product.specs.coverage],
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-6 sm:pt-8 lg:pb-8">
      <Breadcrumbs
        items={[
          { label: t("דף הבית"), link: { to: "/" } },
          { label: t("קטלוג"), link: { to: "/catalog/{-$categorySlug}", params: {} } },
          ...(category ? [{ label: t(category.name), link: { to: "/catalog/{-$categorySlug}" as const, params: { categorySlug: category.slug } } }] : []),
          { label: name },
        ]}
      />

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-12">
        {/* Gallery */}
        <div>
          <div className="aspect-square overflow-hidden rounded-lg border border-border bg-muted">
            {mainImage && (
              <img
                src={mainImage}
                alt={`${name} – ${product.brand}`}
                width={720}
                height={720}
                fetchPriority="high"
                className="size-full object-cover"
              />
            )}
          </div>
          {product.images.length > 1 && (
            <div className="mt-3 flex gap-3" role="group" aria-label={t("תמונות המוצר")}>
              {product.images.map((img, i) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  aria-label={t("הצגת תמונה {n}", { n: i + 1 })}
                  aria-pressed={i === activeImage}
                  className={cn(
                    "size-20 overflow-hidden rounded-md border-2 bg-muted transition-colors",
                    i === activeImage ? "border-primary" : "border-transparent hover:border-border",
                  )}
                >
                  <img src={img} alt="" width={160} height={160} loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="space-y-6">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{product.brand}</span>
              <span className="text-muted-foreground" aria-hidden="true">·</span>
              <span className="text-sm text-muted-foreground">{t("מק״ט")} {product.sku}</span>
            </div>
            <h1 className="text-3xl font-extrabold leading-tight text-foreground sm:text-4xl">{name}</h1>
            <p className="mt-3 text-muted-foreground">{localDescription(product)}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StockBadge status={product.stock} />
            {product.israeliStandard && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-xs font-semibold">
                <BadgeCheck className="size-3.5 text-success" aria-hidden="true" /> {t("עומד בתקן ישראלי")}
              </span>
            )}
          </div>

          <div className="rounded-lg border border-border bg-card p-5 shadow-card">
            {product.cutToSize && <CutToSize value={cut} onChange={setCut} />}
            {onRequest ? (
              <>
                <p className="text-3xl font-extrabold text-foreground">{t("מחיר לפי הצעה")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{unitLabel} · {t("השאירו פרטים ונחזור אליכם עם מחיר, או התקשרו אלינו.")}</p>
                <Button asChild size="lg" className="mt-5 w-full font-bold">
                  <Link to="/quote" search={{ item: quoteItem }}>
                    <FileText aria-hidden="true" /> {t("בקשת הצעת מחיר")}
                  </Link>
                </Button>
              </>
            ) : (
            <>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-4xl font-extrabold tabular-nums text-foreground">{formatILS(product.price)}</span>
              <span className="text-base text-muted-foreground">/ {unitLabel}</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {product.oldPrice && (
                <>
                  <s className="tabular-nums">{formatILS(product.oldPrice)}</s>{" "}
                  <span className="me-2 font-bold text-primary">{t("חסכון של {amount}", { amount: formatILS(product.oldPrice - product.price) })}</span>
                </>
              )}
              {t("כולל מע״מ")}
            </p>
            <div className="mt-5 hidden gap-3 lg:flex">
              <QuantityStepper value={qty} onChange={setQty} label={t("כמות עבור {name}", { name })} disabled={soldOut} />
              <Button size="lg" className="flex-1 font-bold" onClick={add} disabled={soldOut}>
                <ShoppingCart aria-hidden="true" />
                {soldOut ? t("אזל מהמלאי") : t("הוספה לעגלה")}
              </Button>
            </div>
            </>
            )}
            <ul className="mt-5 grid gap-2 border-t border-border pt-4 text-sm sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <Truck className="size-4 text-primary" aria-hidden="true" /> {t("משלוח עם מנוף עד האתר")}
              </li>
              <li className={cn("flex items-center gap-2", !product.pickup && "text-muted-foreground line-through")}>
                <Warehouse className="size-4 text-primary" aria-hidden="true" />
                {product.pickup ? t("זמין לאיסוף עצמי") : t("לא זמין לאיסוף עצמי")}
              </li>
            </ul>
          </div>

          {product.calculator && (
            <QuantityCalculator product={product} calculator={product.calculator} onApply={(n) => setQty(n)} />
          )}

          <section aria-labelledby="specs-title">
            <h2 id="specs-title" className="mb-3 text-lg font-bold">{t("מפרט טכני")}</h2>
            <table className="w-full overflow-hidden rounded-lg border border-border bg-card text-sm">
              <tbody>
                {specRows.map(([k, v]) => (
                  <tr key={k} className="border-b border-border last:border-b-0">
                    <th scope="row" className="w-1/3 bg-muted/50 px-4 py-2.5 text-start font-semibold text-foreground">
                      {k}
                    </th>
                    <td className="px-4 py-2.5 text-foreground">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-14" aria-labelledby="related-title">
          <h2 id="related-title" className="text-2xl font-extrabold">{t("מוצרים משלימים")}</h2>
          <p className="mt-1 text-muted-foreground">{t("מה עוד כדאי להזמין יחד")}</p>
          <ProductRail products={related} label={t("מוצרים משלימים")} />
        </section>
      )}

      {/* Sticky add-to-cart bar on mobile */}
      {onRequest ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 p-3 shadow-raised backdrop-blur lg:hidden">
          <Button asChild className="h-11 w-full font-bold">
            <Link to="/quote" search={{ item: quoteItem }}>
              <FileText aria-hidden="true" /> {t("בקשת הצעת מחיר")}
            </Link>
          </Button>
        </div>
      ) : (
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 p-3 shadow-raised backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="min-w-0 shrink">
            <p className="text-lg font-extrabold leading-tight tabular-nums">{formatILS(product.price * qty)}</p>
            <p className="truncate text-xs text-muted-foreground">{t("כולל מע״מ")}</p>
          </div>
          <QuantityStepper value={qty} onChange={setQty} size="sm" label={t("כמות עבור {name}", { name })} disabled={soldOut} className="shrink-0" />
          <Button className="h-10 flex-1 font-bold" onClick={add} disabled={soldOut}>
            <ShoppingCart aria-hidden="true" />
            {soldOut ? t("אזל") : t("הוספה לעגלה")}
          </Button>
        </div>
      </div>
      )}
    </div>
  );
}
