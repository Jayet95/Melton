import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, stripSearchParams } from "@tanstack/react-router";
import { SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { Breadcrumbs, type Crumb } from "@/components/store/Breadcrumbs";
import { ProductCard } from "@/components/store/ProductCard";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useAnnounce } from "@/lib/announcer";
import { isSortValue, SORT_OPTIONS } from "@/lib/catalog-filters";
import { categoriesQuery, productsQuery } from "@/lib/queries";
import { SALE_UNIT_LABELS, STORE_FILTER_UNITS, type Category, type ProductListResult, type ProductQuery, type SaleUnit } from "@/types/catalog";
import { formatILS } from "@/lib/format";
import { dir, t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 12;

const searchDefaults = {
  q: "",
  sub: "",
  brand: [] as string[],
  min: 0,
  max: 0,
  unit: [] as string[],
  stock: false,
  il: false,
  pickup: false,
  sort: "recommended",
  show: PAGE_SIZE,
};

const catalogSearchSchema = z.object({
  q: z.string().default("").catch(""),
  sub: z.string().default("").catch(""),
  brand: z.string().array().default([]).catch([]),
  /** Agorot; 0 means no bound. */
  min: z.number().default(0).catch(0),
  max: z.number().default(0).catch(0),
  unit: z.string().array().default([]).catch([]),
  stock: z.boolean().default(false).catch(false),
  il: z.boolean().default(false).catch(false),
  pickup: z.boolean().default(false).catch(false),
  sort: z.string().default("recommended").catch("recommended"),
  show: z.number().default(PAGE_SIZE).catch(PAGE_SIZE),
});

export const Route = createFileRoute("/catalog/{-$categorySlug}")({
  // zod v4 schemas are Standard Schema: the router validates and types search directly.
  validateSearch: catalogSearchSchema,
  search: { middlewares: [stripSearchParams(searchDefaults)] },
  loaderDeps: ({ search }) => ({ search }),
  loader: async ({ params, context, deps }) => {
    const categories = await context.queryClient.ensureQueryData(categoriesQuery());
    const slug = params.categorySlug;
    const category = slug ? categories.find((c) => c.slug === slug) : undefined;
    if (slug && !category) throw notFound();
    await context.queryClient.ensureQueryData(productsQuery(toQuery(deps.search, slug)));
    return { categoryName: category?.name ?? null };
  },
  head: ({ loaderData }) => {
    const name = loaderData?.categoryName ? t(loaderData.categoryName) : null;
    const title = name ? t("{name} | מלטון חומרי בנייה", { name }) : t("קטלוג מוצרים | מלטון חומרי בנייה");
    const description = name
      ? t("{name} במחירי קבלן – משלוח עם מנוף או איסוף עצמי.", { name })
      : t("כל חומרי הבנייה במקום אחד – סינון לפי מותג, מחיר, יחידת מכירה וזמינות.");
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: CategoryNotFound,
  errorComponent: CatalogError,
  component: CatalogPage,
});

function CategoryNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold">{t("הקטגוריה לא נמצאה")}</h1>
      <p className="mt-2 text-muted-foreground">{t("ייתכן שהקישור שגוי או שהקטגוריה הוסרה.")}</p>
      <Button asChild className="mt-6">
        <Link to="/catalog/{-$categorySlug}" params={{}}>{t("לכל המוצרים")}</Link>
      </Button>
    </div>
  );
}

function CatalogError() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold">{t("לא הצלחנו לטעון את הקטלוג")}</h1>
      <Button asChild className="mt-6">
        <Link to="/">{t("לדף הבית")}</Link>
      </Button>
    </div>
  );
}

const isSaleUnit = (u: string): u is SaleUnit => (STORE_FILTER_UNITS as string[]).includes(u);

type SearchPatch = Partial<z.infer<typeof catalogSearchSchema>>;

function toQuery(search: z.infer<typeof catalogSearchSchema>, category: string | undefined): ProductQuery {
  const q: ProductQuery = {
    q: search.q,
    sub: search.sub,
    brands: search.brand,
    units: search.unit.filter(isSaleUnit),
    inStock: search.stock,
    israeliStandard: search.il,
    pickup: search.pickup,
    sort: isSortValue(search.sort) ? search.sort : "recommended",
  };
  if (category) q.category = category;
  if (search.min > 0) q.minPrice = search.min;
  if (search.max > 0) q.maxPrice = search.max;
  return q;
}

function CatalogPage() {
  const { categorySlug } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const announce = useAnnounce();
  const { data: categories = [] } = useQuery(categoriesQuery());
  const category = categorySlug ? categories.find((c) => c.slug === categorySlug) : undefined;
  const sort = isSortValue(search.sort) ? search.sort : "recommended";
  const show = Math.max(PAGE_SIZE, Math.min(500, Math.floor(search.show)));
  const { data, isFetching } = useQuery({ ...productsQuery(toQuery(search, categorySlug)), placeholderData: keepPreviousData });
  const results = data?.items ?? [];
  const total = data?.total ?? 0;
  const visible = results.slice(0, show);

  const lastAnnounced = useRef<number | null>(null);
  useEffect(() => {
    if (!data || isFetching) return;
    if (lastAnnounced.current !== null && lastAnnounced.current !== data.total) announce(t("נמצאו {n} מוצרים", { n: data.total }));
    lastAnnounced.current = data.total;
  }, [data, isFetching, announce]);

  const update = (patch: SearchPatch) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch, show: PAGE_SIZE }),
      replace: true,
      resetScroll: false,
    });
  };

  const crumbs: Crumb[] = [
    { label: t("דף הבית"), link: { to: "/" } },
    category ? { label: t("קטלוג"), link: { to: "/catalog/{-$categorySlug}", params: {} } } : { label: t("קטלוג") },
  ];
  if (category) crumbs.push({ label: t(category.name) });

  const panel = <FilterPanel facets={data?.facets} categories={categories} search={search} categorySlug={category?.slug} onChange={update} />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
      <Breadcrumbs items={crumbs} />
      <div className="mt-4 mb-6">
        <h1 className="text-3xl font-extrabold text-foreground sm:text-4xl">{category ? t(category.name) : t("כל המוצרים")}</h1>
        {category && <p className="mt-1 text-muted-foreground">{category.description}</p>}
      </div>

      <div className="grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside aria-label={t("סינון מוצרים")} className="hidden lg:block">
          <div className="sticky top-44 max-h-[calc(100vh-12rem)] overflow-y-auto rounded-lg border border-border bg-card p-5 shadow-card">
            {panel}
          </div>
        </aside>

        <section aria-labelledby="results-count">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p id="results-count" className="text-sm font-semibold text-foreground" aria-live="polite">
              {t("{n} מוצרים", { n: total })}
            </p>
            <div className="flex items-center gap-2">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="h-10 gap-2 font-semibold lg:hidden">
                    <SlidersHorizontal className="size-4" aria-hidden="true" />
                    {t("סינון")}
                    {countActive(search) > 0 && (
                      <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                        {countActive(search)}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent side="bottom" className="flex max-h-[85vh] flex-col gap-0 rounded-t-2xl bg-card p-0">
                  <SheetHeader className="border-b border-border px-5 py-4">
                    <SheetTitle>{t("סינון")}</SheetTitle>
                  </SheetHeader>
                  <div className="flex-1 overflow-y-auto px-5 py-4">{panel}</div>
                  <div className="border-t border-border p-4">
                    <SheetTrigger asChild>
                      <Button size="lg" className="w-full font-bold">
                        {t("הצגת {n} מוצרים", { n: total })}
                      </Button>
                    </SheetTrigger>
                  </div>
                </SheetContent>
              </Sheet>
              <label htmlFor="sort" className="sr-only">
                {t("מיון")}
              </label>
              <select
                id="sort"
                value={sort}
                onChange={(e) => update({ sort: e.target.value })}
                className="h-10 rounded-md border border-input bg-card px-3 text-sm font-medium text-foreground"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {t("מיון:")} {t(o.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ActiveChips search={search} categoryName={category ? t(category.name) : undefined} onChange={update} />

          {data && total === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-card px-6 py-16 text-center">
              <p className="text-lg font-bold">{t("לא נמצאו מוצרים")}</p>
              <p className="mt-1 text-muted-foreground">{t("נסו להסיר חלק מהסינונים או לחפש מילה אחרת.")}</p>
              <Button asChild variant="outline" className="mt-4">
                <Link to="/catalog/{-$categorySlug}" params={category ? { categorySlug: category.slug } : {}}>
                  {t("נקה הכל")}
                </Link>
              </Button>
            </div>
          ) : (
            <>
              <ul className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 xl:grid-cols-3">
                {visible.map((p, i) => (
                  <li key={p.slug} className="flex">
                    <ProductCard product={p} priority={i < 3} className="w-full" />
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-col items-center gap-3">
                <p className="text-sm text-muted-foreground">
                  {t("מוצגים {shown} מתוך {total}", { shown: visible.length, total })}
                </p>
                {visible.length < total && (
                  <Button
                    variant="outline"
                    size="lg"
                    className="min-w-48 font-bold"
                    onClick={() =>
                      void navigate({ search: (prev) => ({ ...prev, show: show + PAGE_SIZE }), replace: true, resetScroll: false })
                    }
                  >
                    {t("טען עוד")}
                  </Button>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

type CatalogSearch = z.infer<typeof catalogSearchSchema>;

function countActive(s: CatalogSearch): number {
  return (
    (s.q ? 1 : 0) +
    (s.sub ? 1 : 0) +
    s.brand.length +
    (s.min > 0 || s.max > 0 ? 1 : 0) +
    s.unit.length +
    (s.stock ? 1 : 0) +
    (s.il ? 1 : 0) +
    (s.pickup ? 1 : 0)
  );
}

function ActiveChips({ search, categoryName, onChange }: { search: CatalogSearch; categoryName: string | undefined; onChange: (p: SearchPatch) => void }) {
  const chips: { key: string; label: string; remove: () => void }[] = [];
  if (search.q) chips.push({ key: "q", label: t("חיפוש: {q}", { q: search.q }), remove: () => onChange({ q: "" }) });
  if (search.sub) chips.push({ key: "sub", label: t(search.sub), remove: () => onChange({ sub: "" }) });
  for (const b of search.brand) chips.push({ key: `b-${b}`, label: b, remove: () => onChange({ brand: search.brand.filter((x) => x !== b) }) });
  if (search.min > 0 || search.max > 0) {
    const label = search.min > 0 && search.max > 0
      ? `${formatILS(search.min)} – ${formatILS(search.max)}`
      : search.min > 0
        ? t("מ־{price}", { price: formatILS(search.min) })
        : t("עד {price}", { price: formatILS(search.max) });
    chips.push({ key: "price", label, remove: () => onChange({ min: 0, max: 0 }) });
  }
  for (const u of search.unit.filter(isSaleUnit)) chips.push({ key: `u-${u}`, label: t(SALE_UNIT_LABELS[u]), remove: () => onChange({ unit: search.unit.filter((x) => x !== u) }) });
  if (search.stock) chips.push({ key: "stock", label: t("במלאי בלבד"), remove: () => onChange({ stock: false }) });
  if (search.il) chips.push({ key: "il", label: t("עומד בתקן ישראלי"), remove: () => onChange({ il: false }) });
  if (search.pickup) chips.push({ key: "pickup", label: t("זמין לאיסוף עצמי"), remove: () => onChange({ pickup: false }) });

  if (chips.length === 0) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2" aria-label={t("סינונים פעילים")}>
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={c.remove}
          aria-label={t("הסרת סינון: {label}", { label: c.label })}
          className="inline-flex items-center gap-1.5 rounded-full border border-secondary/20 bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground transition-opacity hover:opacity-85"
        >
          {c.label}
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange({ ...searchDefaults, sort: search.sort })}
        className="rounded-full px-3 py-1.5 text-sm font-bold text-primary-strong underline-offset-4 hover:underline"
      >
        {t("נקה הכל")}
      </button>
      {categoryName && <span className="sr-only">{t("בקטגוריה {name}", { name: categoryName })}</span>}
    </div>
  );
}

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-b border-border py-5 first:pt-0 last:border-b-0 last:pb-0">
      <legend className="mb-3 text-sm font-bold text-foreground">{title}</legend>
      {children}
    </fieldset>
  );
}

function FilterPanel({
  facets,
  categories,
  search,
  categorySlug,
  onChange,
}: {
  facets: ProductListResult["facets"] | undefined;
  categories: Category[];
  search: CatalogSearch;
  categorySlug: string | undefined;
  onChange: (p: SearchPatch) => void;
}) {
  const brands = facets?.brands ?? [];
  const bounds = facets?.priceRange ?? { min: 0, max: 0 };
  const category = categorySlug ? categories.find((c) => c.slug === categorySlug) : undefined;

  const currentRange: [number, number] = [search.min > 0 ? search.min : bounds.min, search.max > 0 ? search.max : bounds.max];
  const [range, setRange] = useState<[number, number]>(currentRange);
  useEffect(() => setRange(currentRange), [currentRange[0], currentRange[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleIn = (list: string[], value: string) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  const unitCounts = new Map<string, number>((facets?.units ?? []).map((u) => [u.unit, u.count]));

  return (
    <div>
      <FilterSection title={t("קטגוריה")}>
        <ul className="space-y-0.5 text-sm">
          <li>
            <Link
              to="/catalog/{-$categorySlug}"
              params={{}}
              search={(prev) => ({ ...prev, sub: "", brand: [], min: 0, max: 0, show: PAGE_SIZE })}
              className={cn("block rounded-md px-2 py-1.5 hover:bg-muted", !categorySlug && "bg-muted font-bold")}
            >
              {t("כל הקטגוריות")}
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c.slug}>
              <Link
                to="/catalog/{-$categorySlug}"
                params={{ categorySlug: c.slug }}
                search={(prev) => ({ ...prev, sub: "", brand: [], min: 0, max: 0, show: PAGE_SIZE })}
                className={cn("block rounded-md px-2 py-1.5 hover:bg-muted", c.slug === categorySlug && "bg-muted font-bold")}
                aria-current={c.slug === categorySlug ? "page" : undefined}
              >
                {t(c.name)}
              </Link>
              {c.slug === categorySlug && category && (
                <ul className="my-1 ms-3 space-y-0.5 border-s-2 border-primary/40 ps-2" aria-label={t("תת-קטגוריה")}>
                  {category.subcategories.map((sub) => (
                    <li key={sub}>
                      <button
                        type="button"
                        aria-pressed={search.sub === sub}
                        onClick={() => onChange({ sub: search.sub === sub ? "" : sub })}
                        className={cn("w-full rounded-md px-2 py-1 text-start hover:bg-muted", search.sub === sub && "font-bold text-primary-strong")}
                      >
                        {t(sub)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </FilterSection>

      <FilterSection title={t("מותג")}>
        <ul className="space-y-2.5">
          {brands.map(({ brand, count }) => {
            const id = `brand-${brand}`;
            return (
              <li key={brand} className="flex items-center gap-2">
                <Checkbox
                  id={id}
                  checked={search.brand.includes(brand)}
                  onCheckedChange={() => onChange({ brand: toggleIn(search.brand, brand) })}
                  disabled={count === 0 && !search.brand.includes(brand)}
                />
                <Label htmlFor={id} className="flex flex-1 cursor-pointer justify-between text-sm font-normal">
                  <span>{brand}</span>
                  <span className="text-muted-foreground tabular-nums">({count})</span>
                </Label>
              </li>
            );
          })}
        </ul>
      </FilterSection>

      {bounds.max > bounds.min && (
        <FilterSection title={t("טווח מחיר")}>
          <Slider
            dir={dir()}
            min={bounds.min}
            max={bounds.max}
            step={100}
            minStepsBetweenThumbs={1}
            value={range}
            thumbLabels={[t("מחיר מינימלי"), t("מחיר מקסימלי")]}
            onValueChange={(v) => setRange([v[0] ?? bounds.min, v[1] ?? bounds.max])}
            onValueCommit={(v) => {
              const lo = v[0] ?? bounds.min;
              const hi = v[1] ?? bounds.max;
              onChange({ min: lo > bounds.min ? lo : 0, max: hi < bounds.max ? hi : 0 });
            }}
          />
          <div className="mt-2 flex justify-between text-xs font-medium tabular-nums text-muted-foreground">
            <span>{formatILS(range[0])}</span>
            <span>{formatILS(range[1])}</span>
          </div>
        </FilterSection>
      )}

      <FilterSection title={t("יחידת מכירה")}>
        <div className="flex flex-wrap gap-2">
          {STORE_FILTER_UNITS.map((u) => {
            const active = search.unit.includes(u);
            const count = unitCounts.get(u) ?? 0;
            return (
              <button
                key={u}
                type="button"
                aria-pressed={active}
                disabled={count === 0 && !active}
                onClick={() => onChange({ unit: toggleIn(search.unit, u) })}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-40",
                  active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground hover:bg-muted",
                )}
              >
                {t(SALE_UNIT_LABELS[u])}
              </button>
            );
          })}
        </div>
      </FilterSection>

      <FilterSection title={t("זמינות ותקן")}>
        <div className="space-y-4">
          {(
            [
              { key: "stock", label: "במלאי בלבד" },
              { key: "il", label: "עומד בתקן ישראלי" },
              { key: "pickup", label: "זמין לאיסוף עצמי" },
            ] as const
          ).map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between gap-3">
              <Label htmlFor={`sw-${key}`} className="cursor-pointer text-sm font-normal">
                {t(label)}
              </Label>
              <Switch id={`sw-${key}`} checked={search[key]} onCheckedChange={(v) => onChange({ [key]: v })} />
            </div>
          ))}
        </div>
      </FilterSection>
    </div>
  );
}
