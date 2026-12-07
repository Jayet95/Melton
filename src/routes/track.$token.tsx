import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { Ban, FlaskConical, Loader2, MessageCircle, Share2, Truck, Warehouse } from "lucide-react";
import { toast } from "sonner";

import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { Button } from "@/components/ui/button";
import { useEffect, useRef } from "react";

import { useSettings } from "@/hooks/use-settings";
import { api, IS_MOCK } from "@/lib/api";
import { useAnnounce } from "@/lib/announcer";
import { formatILS } from "@/lib/format";
import { dateLocale, isEnglish, t } from "@/lib/i18n";
import { fullAddress, whatsappHref } from "@/lib/hours";
import { nextStatus, STATUS_LABELS } from "@/lib/order-status";
import type { OrderStatus, PublicOrder } from "@/types/order";
import { NEEDED_WHEN_LABELS } from "@/types/order";
import { absoluteUrl, shareOrCopy } from "@/lib/share";

export const Route = createFileRoute("/track/$token")({
  head: () => ({
    meta: [
      { title: t("מעקב הזמנה | מלטון חומרי בנייה") },
      { name: "description", content: t("סטטוס ההזמנה שלך במלטון בזמן אמת.") },
      { property: "og:title", content: t("מעקב הזמנה | מלטון") },
      { property: "og:description", content: t("סטטוס ההזמנה שלך במלטון בזמן אמת.") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TrackOrderPage,
});

function TrackOrderPage() {
  const { token } = Route.useParams();
  const { isPending: loading, data: order } = useQuery({
    queryKey: ["track", token],
    queryFn: () => api.trackOrder(token),
    // Live status: poll every 20s and refetch when the tab regains focus.
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });

  if (loading) {
    return (
      <div className="grid min-h-[50vh] place-items-center" aria-busy="true">
        <Loader2 className="size-8 animate-spin text-muted-foreground" aria-label={t("טוען")} />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-extrabold">{t("הקישור למעקב לא תקין")}</h1>
        <p className="mt-2 text-muted-foreground">{t("ייתכן שהקישור שגוי. אפשר לאתר את ההזמנה לפי מספר הזמנה וטלפון.")}</p>
        <Button asChild className="mt-6"><Link to="/track">{t("איתור הזמנה")}</Link></Button>
      </div>
    );
  }

  return <TrackOrderView order={order} />;
}

function TrackOrderView({ order }: { order: PublicOrder }) {
  const settings = useSettings();
  const announce = useAnnounce();
  const qc = useQueryClient();
  const prevStatus = useRef(order.status);
  useEffect(() => {
    if (prevStatus.current !== order.status) announce(t("סטטוס ההזמנה עודכן: {status}", { status: t(STATUS_LABELS[order.status]) }));
    prevStatus.current = order.status;
  }, [order.status, announce]);
  const simulate = useMutation({
    mutationFn: (status: OrderStatus) => api.dev.simulateOrderStatus(order.token, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["track", order.token] }),
  });
  const cancelled = order.status === "cancelled" || order.status === "refunded";
  const isDelivery = order.fulfilment.method === "delivery";
  const next = nextStatus(order);

  const share = async () => {
    const result = await shareOrCopy({ title: t("מעקב הזמנה {number}", { number: order.number }), text: t("מעקב אחרי הזמנה {number} במלטון", { number: order.number }), url: absoluteUrl(`/track/${order.token}`) });
    if (result === "copied") toast.success(t("הקישור הועתק"));
    if (result === "failed") toast.error(t("לא הצלחנו לשתף את הקישור"));
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <header className="rounded-lg border border-border bg-card p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">{t("מעקב הזמנה")}</p>
            <h1 className="text-2xl font-extrabold sm:text-3xl" dir="ltr">{order.number}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("הוזמנה ב־{date}", { date: format(new Date(order.createdAt), isEnglish() ? "MMMM d, yyyy, h:mm a" : "d בMMMM yyyy, HH:mm", { locale: dateLocale() }) })}</p>
          </div>
          <Button variant="outline" onClick={() => void share()} className="font-semibold">
            <Share2 aria-hidden="true" /> {t("שתף קישור")}
          </Button>
        </div>
        <dl className="mt-5 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">{t("אופן קבלה")}</dt>
            <dd className="mt-0.5 flex items-center gap-1.5 font-semibold">
              {isDelivery ? <Truck className="size-4" aria-hidden="true" /> : <Warehouse className="size-4" aria-hidden="true" />}
              {isDelivery ? (order.fulfilment.unloading === "crane" ? t("משלוח עם מנוף") : t("משלוח")) : t("איסוף עצמי")}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{isDelivery ? t("כתובת") : t("איסוף מ")}</dt>
            <dd className="mt-0.5 font-semibold">{isDelivery ? `${order.fulfilment.address}, ${order.fulfilment.city}` : fullAddress(settings)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("טלפון")}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums" dir="ltr" style={{ textAlign: isEnglish() ? "left" : "right" }}>{order.maskedPhone}</dd>
          </div>
          {(order.fulfilment.date || order.fulfilment.when) && (
            <div>
              <dt className="text-muted-foreground">{isDelivery ? t("תאריך אספקה מבוקש") : t("מועד איסוף מבוקש")}</dt>
              <dd className="mt-0.5 font-semibold">
                {order.fulfilment.when === "today"
                  ? t("היום – דחוף")
                  : order.fulfilment.date
                    ? format(new Date(`${order.fulfilment.date}T12:00:00`), isEnglish() ? "EEEE, MMMM d" : "EEEE, d בMMMM", { locale: dateLocale() })
                    : t(NEEDED_WHEN_LABELS[order.fulfilment.when ?? "flexible"])}
              </dd>
            </div>
          )}
        </dl>
      </header>

      <section aria-labelledby="status-title" className="mt-6 rounded-lg border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 id="status-title" className="mb-5 text-lg font-bold">{t("סטטוס ההזמנה")}</h2>
        {cancelled ? (
          <div role="alert" className="flex items-start gap-3 rounded-md bg-destructive px-4 py-4 text-destructive-foreground">
            <Ban className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">{order.status === "refunded" ? t("ההזמנה זוכתה") : t("ההזמנה בוטלה")}</p>
              <p className="text-sm opacity-90">
                {order.status === "refunded" ? t("הסכום הוחזר לאמצעי התשלום.") : t("אם חויבתם, הזיכוי יבוצע לאמצעי התשלום.")} {t("לשאלות דברו איתנו.")}
              </p>
            </div>
          </div>
        ) : (
          <OrderTimeline order={order} />
        )}

        {IS_MOCK && (
          <div className="mt-6 flex flex-wrap items-center gap-2 rounded-md border border-dashed border-warning bg-warning/10 p-3 text-sm">
            <FlaskConical className="size-4" aria-hidden="true" />
            <span className="font-semibold">{t("כלי פיתוח (מוצג רק במצב נתוני דמו):")}</span>
            <Button size="sm" variant="secondary" disabled={!next || simulate.isPending} onClick={() => next && simulate.mutate(next)}>
              {next ? t('קדם ל־"{status}"', { status: t(STATUS_LABELS[next]) }) : t("אין סטטוס הבא")}
            </Button>
            <Button size="sm" variant="outline" disabled={cancelled} onClick={() => simulate.mutate("cancelled")}>
              {t("סמן כבוטלה")}
            </Button>
          </div>
        )}
      </section>

      <section aria-labelledby="items-title" className="mt-6 rounded-lg border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 id="items-title" className="mb-3 text-lg font-bold">{t("פריטים בהזמנה")}</h2>
        <ul className="divide-y divide-border text-sm">
          {order.items.map((i) => (
            <li key={i.slug} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block font-semibold">{i.name}</span>
                <span className="text-muted-foreground">{i.qty} × {i.unitLabel}</span>
                {i.note && <span className="block text-sm font-medium">{i.note}</span>}
              </span>
              <span className="shrink-0 tabular-nums">{formatILS(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-muted-foreground">{t("סכום ביניים")}</dt><dd className="tabular-nums">{formatILS(order.totals.subtotal)}</dd></div>
          {isDelivery && <div className="flex justify-between"><dt className="text-muted-foreground">{t("דמי משלוח")}</dt><dd className="tabular-nums">{formatILS(order.totals.delivery)}</dd></div>}
          {order.totals.crane > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">{t("תוספת מנוף")}</dt><dd className="tabular-nums">{formatILS(order.totals.crane)}</dd></div>}
          <div className="flex justify-between pt-1 text-base font-extrabold"><dt>{t("סה״כ")}</dt><dd className="tabular-nums">{formatILS(order.totals.total)}</dd></div>
        </dl>
      </section>

      <div className="mt-6">
        <Button asChild size="lg" variant="secondary" className="h-12 w-full font-bold">
          <a href={whatsappHref(settings.whatsapp, t("שלום, יש לי שאלה לגבי הזמנה {number}", { number: order.number }))} target="_blank" rel="noreferrer">
            <MessageCircle aria-hidden="true" /> {t("צריכים עזרה? דברו איתנו בוואטסאפ")}
          </a>
        </Button>
      </div>
    </div>
  );
}
