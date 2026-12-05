import { createFileRoute } from "@tanstack/react-router";
import { Clock, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";

import { ApiForm } from "@/components/forms/ApiForm";
import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { OpenNow } from "@/components/store/OpenNow";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/hooks/use-settings";
import { api } from "@/lib/api";
import { fullAddress, googleMapsEmbed, googleMapsHref, hoursRows, telHref, wazeHref, whatsappHref } from "@/lib/hours";
import { DEFAULT_SETTINGS } from "@/lib/settings-defaults";
import type { StoreSettings } from "@/types/settings";

export const Route = createFileRoute("/contact")({
  head: () => {
    const base = pageHead("צור קשר", "טלפון, וואטסאפ, כתובת המחסן בלוד ושעות הפתיחה של מלטון.");
    return { ...base, scripts: [{ type: "application/ld+json", children: JSON.stringify(localBusinessJsonLd(DEFAULT_SETTINGS)) }] };
  },
  component: ContactPage,
});

const DAY_CODES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function localBusinessJsonLd(s: StoreSettings) {
  return {
    "@context": "https://schema.org",
    "@type": "HardwareStore",
    name: s.name,
    legalName: s.legalName,
    telephone: `+972${s.phone.replace(/\D/g, "").slice(1)}`,
    email: s.email,
    address: { "@type": "PostalAddress", streetAddress: s.address, addressLocality: s.city, addressCountry: "IL" },
    openingHoursSpecification: s.hours
      .filter((h) => h.open && h.close)
      .map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${DAY_CODES[h.day]}`, opens: h.open, closes: h.close })),
  };
}

function ContactPage() {
  const s = useSettings();
  const card = "flex min-h-11 items-center gap-3 rounded-lg border border-border bg-card p-4 shadow-card";
  return (
    <InfoPage title="צור קשר" intro="נשמח לעזור בבחירת חומרים, בתיאום משלוח או בהצעת מחיר.">
      <ul className="grid gap-3 sm:grid-cols-2 [&_li]:ms-0 [&_li]:list-none">
        <li>
          <a href={telHref(s.phone)} className={`${card} hover:bg-muted`}>
            <Phone className="size-5 text-primary" aria-hidden="true" />
            <span><span className="block text-sm text-muted-foreground">טלפון</span><span dir="ltr" className="font-bold">{s.phone}</span></span>
          </a>
        </li>
        <li>
          <a href={whatsappHref(s.whatsapp)} target="_blank" rel="noreferrer" className={`${card} hover:bg-muted`}>
            <MessageCircle className="size-5 text-primary" aria-hidden="true" />
            <span><span className="block text-sm text-muted-foreground">וואטסאפ</span><span dir="ltr" className="font-bold">{s.whatsapp}</span></span>
          </a>
        </li>
        <li className={card}>
          <MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <span><span className="block text-sm text-muted-foreground">כתובת המחסן</span><span className="font-bold">{fullAddress(s)}</span></span>
        </li>
        <li>
          <a href={`mailto:${s.email}`} className={`${card} hover:bg-muted`}>
            <Mail className="size-5 text-primary" aria-hidden="true" />
            <span className="min-w-0"><span className="block text-sm text-muted-foreground">אימייל</span><span dir="ltr" className="block truncate font-bold">{s.email}</span></span>
          </a>
        </li>
      </ul>

      <section className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
        <iframe
          title={`מפה: מיקום מחסן מלטון, ${fullAddress(s)}`}
          src={googleMapsEmbed(s)}
          className="h-72 w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
        <div className="flex flex-wrap gap-3 p-4">
          <Button asChild variant="outline" className="font-bold">
            <a href={wazeHref(s)} target="_blank" rel="noreferrer"><Navigation aria-hidden="true" /> נווט ב-Waze</a>
          </Button>
          <Button asChild variant="outline" className="font-bold">
            <a href={googleMapsHref(s)} target="_blank" rel="noreferrer"><MapPin aria-hidden="true" /> פתיחה ב-Google Maps</a>
          </Button>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card p-5 shadow-card">
        <h2 className="flex items-center gap-2"><Clock className="size-5" aria-hidden="true" /> שעות פתיחה</h2>
        <dl className="space-y-1">
          {hoursRows(s.hours).map((h) => (
            <div key={h.days} className="flex justify-between"><dt>{h.days}</dt><dd className="tabular-nums">{h.time}</dd></div>
          ))}
        </dl>
        <OpenNow className="mt-3" />
      </section>

      <section>
        <h2>השאירו הודעה</h2>
        <ApiForm
          submitLabel="שליחת הפנייה"
          successTitle="הפנייה נשלחה"
          successText="נחזור אליכם בהקדם בשעות הפעילות."
          onSubmit={(v, turnstileToken) =>
            api.sendMessage({ kind: "contact", name: v["name"] ?? "", phone: v["phone"] ?? "", email: v["email"] ?? "", message: v["message"] ?? "", ...(turnstileToken ? { turnstileToken } : {}) })
          }
          fields={[
            { name: "name", label: "שם", required: true, autoComplete: "name" },
            { name: "phone", label: "טלפון", type: "tel", required: true, autoComplete: "tel", placeholder: "050-1234567" },
            { name: "email", label: "אימייל (לא חובה)", type: "email", autoComplete: "email" },
            { name: "message", label: "הודעה", type: "textarea", required: true },
          ]}
        />
      </section>
    </InfoPage>
  );
}
