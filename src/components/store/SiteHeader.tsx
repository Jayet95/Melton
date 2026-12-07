import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Menu, Phone, Search, ShoppingCart, Truck, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useSettings } from "@/hooks/use-settings";
import { useCart } from "@/lib/cart";
import { hoursSummary, telHref } from "@/lib/hours";
import { isEnglish, t } from "@/lib/i18n";
import { categoriesQuery } from "@/lib/queries";

import { Logo } from "./Logo";
import { LanguageSwitch } from "./LanguageSwitch";
import { OpenNow } from "./OpenNow";

function SearchBar({ id }: { id: string }) {
  const navigate = useNavigate();
  const search = useSearch({ strict: false });
  const current = typeof search.q === "string" ? search.q : "";
  const [value, setValue] = useState(current);
  useEffect(() => setValue(current), [current]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void navigate({ to: "/catalog/{-$categorySlug}", params: {}, search: { q: value.trim() } });
  };

  return (
    <form role="search" onSubmit={onSubmit} className="relative w-full">
      <label htmlFor={id} className="sr-only">
        {t("חיפוש מוצרים")}
      </label>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t("חפשו מוצר, מותג או מק״ט")}
        className="h-12 w-full rounded-lg border border-input bg-card pe-14 ps-4 text-base text-foreground placeholder:text-muted-foreground focus:border-primary"
      />
      <button type="submit" aria-label={t("חיפוש")} className="absolute end-0.5 top-0.5 grid size-11 place-items-center rounded-md bg-primary text-primary-foreground transition-colors hover:bg-primary-strong">
        <Search className="size-5" aria-hidden="true" />
      </button>
    </form>
  );
}

function CartButton() {
  const { totals, setDrawerOpen } = useCart();
  return (
    <button
      type="button"
      onClick={() => setDrawerOpen(true)}
      aria-label={t("עגלת קניות, {n} פריטים", { n: totals.count })}
      className="relative grid size-11 place-items-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted"
    >
      <ShoppingCart className="size-5" aria-hidden="true" />
      {totals.count > 0 && (
        <span className="absolute -end-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold leading-5 text-primary-foreground tabular-nums" aria-hidden="true">
          {totals.count > 999 ? "999+" : totals.count}
        </span>
      )}
    </button>
  );
}

function MobileMenu() {
  const [open, setOpen] = useState(false);
  const settings = useSettings();
  const { data: categories = [] } = useQuery(categoriesQuery());
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button type="button" aria-label={t("תפריט קטגוריות")} className="grid size-11 place-items-center rounded-lg border border-border bg-card text-foreground lg:hidden">
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </SheetTrigger>
      <SheetContent side={isEnglish() ? "left" : "right"} className="w-[85%] overflow-y-auto bg-card p-0">
        <SheetHeader className="border-b border-border p-5">
          <SheetTitle>{t("קטגוריות")}</SheetTitle>
        </SheetHeader>
        <nav aria-label={t("קטגוריות")} className="p-2">
          <Link to="/catalog/{-$categorySlug}" params={{}} onClick={() => setOpen(false)} className="block rounded-md px-3 py-3 font-semibold text-foreground hover:bg-muted">
            {t("כל המוצרים")}
          </Link>
          {categories.map((c) => (
            <Link key={c.slug} to="/catalog/{-$categorySlug}" params={{ categorySlug: c.slug }} onClick={() => setOpen(false)} className="block rounded-md px-3 py-3 text-foreground hover:bg-muted">
              {t(c.name)}
            </Link>
          ))}
        </nav>
        <div className="space-y-3 border-t border-border p-5 text-sm">
          <a href={telHref(settings.phone)} className="flex min-h-11 items-center gap-2 font-semibold text-foreground">
            <Phone className="size-4" aria-hidden="true" /> <span dir="ltr">{settings.phone}</span>
          </a>
          <p className="text-muted-foreground">{hoursSummary(settings.hours)}</p>
          <Link to="/quote" onClick={() => setOpen(false)} className="flex min-h-11 items-center font-semibold text-primary">
            {t("בקשת הצעת מחיר")}
          </Link>
          <Link to="/track" onClick={() => setOpen(false)} className="flex min-h-11 items-center font-semibold text-foreground">
            {t("מעקב הזמנה")}
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function SiteHeader() {
  const settings = useSettings();
  const { data: categories = [] } = useQuery(categoriesQuery());
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="bg-secondary text-secondary-foreground">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-1.5 text-xs sm:text-sm">
          <p className="flex items-center gap-2">
            <Truck className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <span>{t("משלוח עם מנוף עד האתר · איסוף עצמי מהמחסן")}</span>
          </p>
          <p className="hidden items-center gap-3 md:flex">
            <span>{hoursSummary(settings.hours)}</span>
            <OpenNow />
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-3">
        <div className="flex items-center gap-3 lg:gap-6">
          <MobileMenu />
          <Logo />
          <div className="hidden flex-1 md:block">
            <SearchBar id="header-search" />
          </div>
          <div className="ms-auto flex items-center gap-2 md:ms-0">
            <a href={telHref(settings.phone)} className="hidden h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-bold text-foreground transition-colors hover:bg-muted sm:flex">
              <Phone className="size-4 text-primary" aria-hidden="true" />
              <span className="sr-only">{t("חיוג אלינו: ")}</span>
              <span dir="ltr" className="tabular-nums">{settings.phone}</span>
            </a>
            <a href={telHref(settings.phone)} aria-label={t("חיוג {phone}", { phone: settings.phone })} className="grid size-11 place-items-center rounded-lg border border-border bg-card text-foreground sm:hidden">
              <Phone className="size-5" aria-hidden="true" />
            </a>
            <Link to="/account" className="hidden h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted lg:flex">
              <UserRound className="size-5" aria-hidden="true" />
              {t("אזור אישי")}
            </Link>
            <Link to="/account" aria-label={t("אזור אישי")} className="grid size-11 place-items-center rounded-lg border border-border bg-card text-foreground lg:hidden">
              <UserRound className="size-5" aria-hidden="true" />
            </Link>
            <LanguageSwitch />
            <CartButton />
          </div>
        </div>
        <div className="mt-3 md:hidden">
          <SearchBar id="mobile-search" />
        </div>
      </div>

      <nav aria-label={t("קטגוריות ראשיות")} className="hidden border-t border-border bg-card lg:block">
        <ul className="no-scrollbar mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4">
          {categories.map((c) => (
            <li key={c.slug} className="shrink-0">
              <Link
                to="/catalog/{-$categorySlug}"
                params={{ categorySlug: c.slug }}
                className="flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-medium text-foreground transition-colors hover:border-brand"
                activeProps={{ className: "border-brand! font-bold", "aria-current": "page" }}
              >
                {t(c.name)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
