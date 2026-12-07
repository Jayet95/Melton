import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgePercent, ClipboardList, ShieldCheck, Truck, Warehouse } from "lucide-react";

import { ProductCard } from "@/components/store/ProductCard";
import { ProductMarquee } from "@/components/store/ProductMarquee";
import { ProductRail } from "@/components/store/ProductRail";
import { Button } from "@/components/ui/button";
import heroImage from "@/assets/products/hero.webp.asset.json";
import { featuredProductsQuery, productsQuery, saleProductsQuery } from "@/lib/queries";

/** Best sellers shown in the moving strip at the top of the home page. */
const BEST_SELLERS = { category: "steel-mesh" } as const;

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  loader: ({ context }) => Promise.allSettled([context.queryClient.ensureQueryData(featuredProductsQuery()), context.queryClient.ensureQueryData(saleProductsQuery()), context.queryClient.ensureQueryData(productsQuery(BEST_SELLERS))]),
  head: () => ({
    meta: [
      { title: "מלטון מסחר וחומרי בנייה – כל חומרי הבנייה עד אליך לאתר" },
      { name: "description", content: "מלט, בלוקים, ברזל, גבס, איטום, צבעים וכלי עבודה במחירי קבלן. משלוח עם מנוף או איסוף עצמי מהמחסן בלוד." },
      { property: "og:title", content: "מלטון – כל חומרי הבנייה עד אליך לאתר" },
      { property: "og:description", content: "מחירי קבלן, משלוח עם מנוף ואיסוף עצמי מהמחסן." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const trustItems = [
  { icon: Truck, title: "משלוח עם מנוף", text: "פריקה עד האתר" },
  { icon: Warehouse, title: "איסוף עצמי מהמחסן", text: "מוכן תוך שעתיים" },
  { icon: BadgePercent, title: "מחירי קבלן", text: "גם בהזמנות קטנות" },
  { icon: ShieldCheck, title: "תשלום מאובטח", text: "בדף מאובטח של חברת הסליקה" },
];

function Index() {
  const { data: featured = [] } = useQuery(featuredProductsQuery());
  const { data: sale = [] } = useQuery(saleProductsQuery());
  const { data: bestSellers } = useQuery(productsQuery(BEST_SELLERS));
  const best = bestSellers?.items ?? [];

  return (
    <>
      {best.length > 0 && (
        <section aria-labelledby="best-title" className="border-b border-border bg-muted/50 py-5">
          <div className="mx-auto mb-3 flex max-w-7xl items-end justify-between gap-4 px-4">
            <h2 id="best-title" className="text-xl font-extrabold text-foreground sm:text-2xl">ברזל ורשתות – הנמכרים ביותר</h2>
            <Link to="/catalog/{-$categorySlug}" params={{ categorySlug: BEST_SELLERS.category }} className="inline-flex min-h-11 shrink-0 items-center text-sm font-bold text-primary hover:underline">
              לכל המוצרים
            </Link>
          </div>
          <ProductMarquee products={best} label="ברזל ורשתות – הנמכרים ביותר" />
        </section>
      )}
      <section className="relative isolate overflow-hidden bg-concrete-deep">
        {/* Decorative: the headline carries the message. */}
        <img src={heroImage.url} alt="" fetchPriority="high" width={1600} height={900} className="absolute inset-0 -z-10 size-full object-cover object-[30%_center]" />
        <div className="absolute inset-0 -z-10 bg-linear-to-l from-concrete-deep via-concrete-deep/85 to-concrete-deep/20" aria-hidden="true" />
        <div className="mx-auto max-w-7xl px-4 py-16 sm:py-24 lg:py-32">
          <div className="max-w-xl">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-secondary-foreground/10 px-3 py-1 text-sm font-semibold text-secondary-foreground">
              <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
              ספק חומרי בנייה לקבלנים ולבונים פרטיים
            </p>
            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-secondary-foreground sm:text-5xl lg:text-6xl">
              כל חומרי הבנייה —<br />
              <span className="text-brand">עד אליך לאתר</span>
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-secondary-foreground/90">מלט, בלוקים, ברזל, גבס ואיטום ממותגים מובילים. מזמינים אונליין, ואנחנו מביאים עם מנוף.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="px-8 font-bold">
                <Link to="/catalog/{-$categorySlug}" params={{}}>לקטלוג</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-secondary-foreground/60 bg-transparent px-8 font-bold text-secondary-foreground hover:bg-secondary-foreground/10 hover:text-secondary-foreground">
                <Link to="/quote">בקשת הצעת מחיר</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="trust-title" className="border-b border-border bg-card">
        <h2 id="trust-title" className="sr-only">היתרונות שלנו</h2>
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-px bg-border lg:grid-cols-4">
          {trustItems.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3 bg-card px-4 py-5 sm:px-6">
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-foreground sm:text-base">{title}</span>
                <span className="block text-xs text-muted-foreground sm:text-sm">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14" aria-labelledby="featured-title">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 id="featured-title" className="text-2xl font-extrabold text-foreground sm:text-3xl">מוצרים נבחרים</h2>
              <p className="mt-1 text-muted-foreground">המוצרים שהלקוחות שלנו מזמינים הכי הרבה</p>
            </div>
            <Link to="/catalog/{-$categorySlug}" params={{}} className="inline-flex min-h-11 shrink-0 items-center text-sm font-bold text-primary hover:underline">
              לכל המוצרים
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {featured.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} className="h-full" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {sale.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14" aria-labelledby="deals-title">
          <div className="mb-2">
            <h2 id="deals-title" className="text-2xl font-extrabold text-foreground sm:text-3xl">מבצעים החודש</h2>
            <p className="mt-1 text-muted-foreground">מחירים מיוחדים עד גמר המלאי</p>
          </div>
          <ProductRail products={sale} label="מבצעים החודש" />
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 pt-14" aria-labelledby="quote-cta-title">
        <div className="flex flex-col items-start gap-6 rounded-lg bg-secondary p-6 text-secondary-foreground sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-brand text-secondary">
              <ClipboardList className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h2 id="quote-cta-title" className="text-xl font-extrabold sm:text-2xl">יש לכם כתב כמויות?</h2>
              <p className="mt-1 text-secondary-foreground/85">שלחו לנו את הרשימה ונחזור אליכם עם הצעת מחיר קבלנית.</p>
            </div>
          </div>
          <Button asChild size="lg" className="px-8 font-bold">
            <Link to="/quote">בקשת הצעת מחיר</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
