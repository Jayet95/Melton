import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { t } from "@/lib/i18n";

import type { Category } from "@/types/catalog";

export function CategoryCard({ category }: { category: Category }) {
  return (
    <Link
      to="/catalog/{-$categorySlug}"
      params={{ categorySlug: category.slug }}
      className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-card transition-shadow hover:shadow-raised"
    >
      <div className="aspect-[4/3] overflow-hidden bg-muted">
        <img
          src={category.image}
          alt=""
          width={720}
          height={540}
          loading="lazy"
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
      <div className="flex items-center justify-between gap-2 p-3 sm:p-4">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-foreground sm:text-base">{t(category.name)}</h3>
          <p className="text-xs text-muted-foreground">{t("{n} מוצרים", { n: category.productCount })}</p>
        </div>
        <ArrowLeft className="size-4 shrink-0 text-primary transition-transform ltr:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1" aria-hidden="true" />
      </div>
    </Link>
  );
}
