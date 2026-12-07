import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { Ban, CheckCircle2, Clock, Loader2, Lock, Phone, PhoneCall, ShieldCheck, Truck, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useEffect, useState } from "react";

import { Logo } from "@/components/store/Logo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useSettings } from "@/hooks/use-settings";
import { api, errorMessage } from "@/lib/api";
import { formatILS } from "@/lib/format";
import { dateLocale, isEnglish, t } from "@/lib/i18n";
import { telHref } from "@/lib/hours";
import type { PublicPaymentRequest } from "@/types/payment-request";

export const Route = createFileRoute("/pay/$token")({
  head: () => ({
    meta: [
      { title: t("דרישת תשלום | מלטון חומרי בנייה") },
      { name: "description", content: t("תשלום מאובטח עבור הזמנה במלטון.") },
      { property: "og:title", content: t("דרישת תשלום | מלטון") },
      { property: "og:description", content: t("תשלום מאובטח עבור הזמנה במלטון.") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: z.object({ payment: z.enum(["failed"]).optional().catch(undefined) }),
  component: PayPage,
});

const PAYMENT_BRANDS = ["Visa", "Mastercard", "Bit", "Apple Pay"];

function PayPage() {
  const { token } = Route.useParams();
  const { payment: paymentResult } = Route.useSearch();
  const navigate = useNavigate();
  useEffect(() => {
    if (paymentResult !== "failed") return;
    toast.error(t("התשלום לא אושר"), { description: t("לא בוצע חיוב. אפשר לנסות שוב או לבקש שנחזור אליך.") });
    void navigate({ to: "/pay/$token", params: { token }, search: {}, replace: true });
  }, [paymentResult, navigate, token]);
  const { data, isPending, isError } = useQuery({ queryKey: ["pay", token], queryFn: () => api.getPaymentRequest(token), refetchOnWindowFocus: true });

  if (isPending) {
    return (
      <div className="grid min-h-[50vh] place-items-center" aria-busy="true">
        <Loader2 className="size-8 animate-spin text-muted-foreground" aria-label={t("טוען")} />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <StateCard icon={<Ban className="size-16 text-muted-foreground" aria-hidden="true" />} title={t("הקישור לתשלום לא תקין")}>
        {t("ייתכן שהקישור שגוי או חלקי. צרו איתנו קשר ונשלח קישור חדש.")}
      </StateCard>
    );
  }
  return <PayView req={data} />;
}

function StateCard({ icon, title, children, action }: { icon: React.ReactNode; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  const s = useSettings();
  return (
    <div className="mx-auto max-w-md px-4 py-14 text-center sm:py-20">
      <div className="mx-auto w-fit">{icon}</div>
      <h1 className="mt-5 text-2xl font-extrabold sm:text-3xl">{title}</h1>
      <p className="mt-2 text-muted-foreground">{children}</p>
      <div className="mt-6 flex flex-col gap-3">
        {action}
        <Button asChild size="lg" variant="outline" className="font-bold">
          <a href={telHref(s.phone)}>
            <Phone aria-hidden="true" /> {t("חייגו אלינו")} <span dir="ltr">{s.phone}</span>
          </a>
        </Button>
      </div>
    </div>
  );
}

function PayView({ req }: { req: PublicPaymentRequest }) {
  const s = useSettings();
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const start = useMutation({
    mutationFn: () => api.startPayment(req.token),
    onSuccess: ({ redirectUrl }) => window.location.assign(redirectUrl),
    onError: (e) => toast.error(t("לא ניתן להתחיל את התשלום"), { description: t(errorMessage(e)) }),
  });
  const callback = useMutation({
    mutationFn: () => api.requestCallback(req.token),
    onSuccess: () => toast.success(t("קיבלנו! נציג יחזור אליך בהקדם")),
    onError: (e) => toast.error(t(errorMessage(e))),
  });

  if (req.status === "paid") {
    return (
      <StateCard
        icon={<CheckCircle2 className="size-20 text-success" strokeWidth={1.5} aria-hidden="true" />}
        title={t("התשלום התקבל, תודה!")}
        action={
          req.trackingToken ? (
            <Button asChild size="lg" className="font-bold">
              <Link to="/track/$token" params={{ token: req.trackingToken }}>{t("למעקב אחרי ההזמנה")}</Link>
            </Button>
          ) : undefined
        }
      >
        {t("הזמנה")} <span dir="ltr">{req.orderNumber}</span> {t("שולמה במלואה.")}
      </StateCard>
    );
  }
  if (req.status === "expired") {
    return (
      <StateCard icon={<Clock className="size-16 text-muted-foreground" aria-hidden="true" />} title={t("פג תוקף דרישת התשלום")}>
        {t("צרו איתנו קשר ונשלח קישור חדש לתשלום עבור הזמנה")} <span dir="ltr">{req.orderNumber}</span>.
      </StateCard>
    );
  }
  if (req.status === "cancelled") {
    return (
      <StateCard icon={<Ban className="size-16 text-destructive" aria-hidden="true" />} title={t("דרישת התשלום בוטלה")}>
        {t("אין צורך לשלם בקישור זה. לשאלות דברו איתנו.")}
      </StateCard>
    );
  }

  const isDelivery = req.fulfilment.method === "delivery";

  return (
    <div className="mx-auto max-w-lg px-4 py-6 sm:py-10">
      <div className="mb-5 flex justify-center">
        <Logo />
      </div>
      <div className="rounded-lg border border-border bg-card p-5 shadow-card sm:p-7">
        <h1 className="text-center text-2xl font-extrabold">{t("דרישת תשלום")}</h1>
        <p className="mt-1 text-center text-muted-foreground">
          {t("שלום {name}, הזמנה", { name: req.customerFirstName })} <span dir="ltr" className="font-semibold">{req.orderNumber}</span>
        </p>

        <div className="my-6 rounded-lg bg-muted px-4 py-5 text-center">
          <p className="text-sm text-muted-foreground">{t("סכום לתשלום")}</p>
          <p className="mt-1 text-4xl font-extrabold tabular-nums sm:text-5xl">{formatILS(req.amount)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t("כולל מע״מ")}</p>
          <p className="mt-3 text-sm">{t("בתוקף עד")} {format(new Date(req.expiresAt), isEnglish() ? "EEEE, MMMM d, h:mm a" : "EEEE d בMMMM, HH:mm", { locale: dateLocale() })}</p>
        </div>

        {req.note && (
          <p className="mb-5 rounded-md border-s-4 border-brand bg-brand/10 px-4 py-3 text-sm">
            <span className="font-bold">{t("הערה מהחנות:")} </span>
            {req.note}
          </p>
        )}

        {req.items.length > 0 && (
          <section aria-labelledby="pay-items" className="mb-5">
            <h2 id="pay-items" className="mb-2 text-sm font-bold">{t("פריטים")}</h2>
            <ul className="divide-y divide-border rounded-md border border-border text-sm">
              {req.items.map((i) => (
                <li key={i.slug} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0 truncate">
                    {i.name} <span className="text-muted-foreground">× {i.qty}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatILS(i.price * i.qty)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mb-6 flex items-start gap-2 text-sm">
          {isDelivery ? <Truck className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <Warehouse className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
          <span>
            {isDelivery ? t("משלוח ל{place}", { place: [req.fulfilment.address, req.fulfilment.city].filter(Boolean).join(", ") }) : t("איסוף עצמי מהמחסן")}
            {req.fulfilment.date && ` · ${format(new Date(`${req.fulfilment.date}T12:00:00`), isEnglish() ? "EEEE, MMMM d" : "EEEE d בMMMM", { locale: dateLocale() })}`}
          </span>
        </p>

        {req.mode === "phone" ? (
          <div className="space-y-3">
            <p className="rounded-md bg-muted p-4 text-center font-semibold">{t("נציג ממלטון יחזור אליך להשלמת התשלום בטלפון")}</p>
            <Button size="lg" className="h-12 w-full text-base font-bold" onClick={() => callback.mutate()} disabled={callback.isPending || callback.isSuccess}>
              {callback.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <PhoneCall aria-hidden="true" />}
              {callback.isSuccess ? t("קיבלנו – נחזור אליך בהקדם") : t("התקשרו אליי עכשיו")}
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 w-full font-bold">
              <a href={telHref(s.phone)}>
                <Phone aria-hidden="true" /> {t("חייגו אלינו")} <span dir="ltr">{s.phone}</span>
              </a>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <div className="flex items-start gap-3">
                <Checkbox
                  id="pay-terms"
                  checked={accepted}
                  onCheckedChange={(v) => {
                    setAccepted(v === true);
                    setTermsError(false);
                  }}
                  className="mt-0.5 size-5"
                  aria-describedby={termsError ? "pay-terms-error" : undefined}
                />
                <label htmlFor="pay-terms" className="text-sm leading-relaxed">
                  {t("קראתי ואני מסכים/ה ל")}
                  <Link to="/terms" target="_blank" className="font-semibold underline">{t("תקנון")}</Link>
                  ,{" "}
                  <Link to="/cancellation" target="_blank" className="font-semibold underline">{t("מדיניות הביטולים")}</Link>
                  {" "}{t("ול")}
                  <Link to="/privacy" target="_blank" className="font-semibold underline">{t("מדיניות הפרטיות")}</Link>
                </label>
              </div>
              {termsError && (
                <p id="pay-terms-error" className="mt-1 text-sm text-destructive" role="alert">
                  {t("יש לאשר את התקנון, מדיניות הביטולים ומדיניות הפרטיות")}
                </p>
              )}
            </div>
            <Button
              size="lg"
              className="h-14 w-full text-lg font-bold"
              onClick={() => (accepted ? start.mutate() : setTermsError(true))}
              disabled={start.isPending}
            >
              {start.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Lock aria-hidden="true" />}
              {start.isPending ? t("מעבירים לדף התשלום…") : t("לתשלום מאובטח")}
            </Button>
            <ul className="flex flex-wrap items-center justify-center gap-2" aria-label={t("אמצעי תשלום נתמכים")}>
              {PAYMENT_BRANDS.map((b) => (
                <li key={b} dir="ltr" className="rounded border border-border bg-card px-2.5 py-1 text-xs font-bold text-muted-foreground">
                  {b}
                </li>
              ))}
            </ul>
            <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
              {t("התשלום מתבצע בדף מאובטח של חברת הסליקה")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
