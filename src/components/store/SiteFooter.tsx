import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Clock, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";

import { useSettings } from "@/hooks/use-settings";
import { COMPANY_NUMBER } from "@/lib/settings-defaults";
import { fullAddress, googleMapsHref, hoursRows, telHref, wazeHref, whatsappHref } from "@/lib/hours";
import { t } from "@/lib/i18n";
import { categoriesQuery } from "@/lib/queries";

import { Logo } from "./Logo";
import { OpenNow } from "./OpenNow";

export function SiteFooter() {
  const s = useSettings();
  const { data: categories = [] } = useQuery(categoriesQuery());
  const linkClass = "inline-flex min-h-11 items-center gap-2 hover:underline";
  return (
    <footer className="mt-16 bg-concrete-deep text-secondary-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <Logo tone="inverted" />
          <p className="text-sm leading-relaxed text-secondary-foreground/80">{t("ספק חומרי בנייה לקבלנים ולבונים פרטיים. מלאי גדול, מחירי קבלן ומשלוח עם מנוף עד האתר.")}</p>
        </div>

        <div>
          <h2 className="mb-3 text-sm font-bold text-brand-on-dark">{t("יצירת קשר")}</h2>
          <address className="space-y-1 text-sm not-italic">
            <p className="flex gap-2 py-2">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{fullAddress(s)}</span>
            </p>
            <p className="flex flex-wrap gap-x-4">
              <a href={wazeHref(s)} target="_blank" rel="noreferrer" className={linkClass}>
                <Navigation className="size-4" aria-hidden="true" /> {t("נווט ב-Waze")}
              </a>
              <a href={googleMapsHref(s)} target="_blank" rel="noreferrer" className={linkClass}>
                <MapPin className="size-4" aria-hidden="true" /> Google Maps
              </a>
            </p>
            <p>
              <a href={telHref(s.phone)} className={linkClass}>
                <Phone className="size-4 shrink-0" aria-hidden="true" />
                <span dir="ltr">{s.phone}</span>
              </a>
            </p>
            <p>
              <a href={whatsappHref(s.whatsapp)} target="_blank" rel="noreferrer" className={linkClass}>
                <MessageCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>
                  {t("וואטסאפ:")} <span dir="ltr">{s.whatsapp}</span>
                </span>
              </a>
            </p>
            <p>
              <a href={`mailto:${s.email}`} className={linkClass}>
                <Mail className="size-4 shrink-0" aria-hidden="true" />
                <span dir="ltr">{s.email}</span>
              </a>
            </p>
          </address>
        </div>

        <div>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-brand-on-dark">
            <Clock className="size-4" aria-hidden="true" /> {t("שעות פתיחה")}
          </h2>
          <dl className="space-y-2 text-sm">
            {hoursRows(s.hours).map((h) => (
              <div key={h.days} className="flex justify-between gap-4 border-b border-secondary-foreground/15 pb-2">
                <dt>{h.days}</dt>
                <dd className="tabular-nums">{h.time}</dd>
              </div>
            ))}
          </dl>
          <OpenNow className="mt-3 text-sm" />
        </div>

        <div className="grid grid-cols-2 gap-6 lg:grid-cols-1">
          <nav aria-label={t("מידע")}>
            <h2 className="mb-3 text-sm font-bold text-brand-on-dark">{t("מידע")}</h2>
            <ul className="text-sm">
              <li><Link to="/about" className={linkClass}>{t("אודות")}</Link></li>
              <li><Link to="/terms" className={linkClass}>{t("תקנון")}</Link></li>
              <li><Link to="/cancellation" className={linkClass}>{t("מדיניות ביטולים")}</Link></li>
              <li><Link to="/privacy" className={linkClass}>{t("מדיניות פרטיות")}</Link></li>
              <li><Link to="/accessibility" className={linkClass}>{t("הצהרת נגישות")}</Link></li>
              <li><Link to="/contact" className={linkClass}>{t("צור קשר")}</Link></li>
              <li><Link to="/track" className={linkClass}>{t("מעקב הזמנה")}</Link></li>
            </ul>
          </nav>
          <nav aria-label={t("קטגוריות")} className="lg:hidden">
            <h2 className="mb-3 text-sm font-bold text-brand-on-dark">{t("קטגוריות")}</h2>
            <ul className="text-sm">
              {categories.slice(0, 5).map((c) => (
                <li key={c.slug}>
                  <Link to="/catalog/{-$categorySlug}" params={{ categorySlug: c.slug }} className={linkClass}>
                    {t(c.name)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
      <div className="border-t border-secondary-foreground/15">
        <p className="mx-auto max-w-7xl px-4 py-4 pb-24 text-xs text-secondary-foreground/75 sm:pb-4">{t("© {name}, ח.פ. {number}. כל הזכויות שמורות.", { name: t(s.legalName), number: COMPANY_NUMBER })}</p>
      </div>
    </footer>
  );
}
