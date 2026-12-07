import type { ReactNode } from "react";

import { t } from "@/lib/i18n";

import { Breadcrumbs } from "./Breadcrumbs";

export function InfoPage({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <Breadcrumbs items={[{ label: t("דף הבית"), link: { to: "/" } }, { label: title }]} />
      <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">{title}</h1>
      {intro && <p className="mt-2 text-lg text-muted-foreground">{intro}</p>}
      <div className="mt-8 space-y-6 leading-relaxed text-foreground [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_li]:ms-5 [&_li]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
    </div>
  );
}

export function pageHead(title: string, description: string) {
  const full = `${title} | ${t("מלטון חומרי בנייה")}`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
