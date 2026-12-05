import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { he } from "date-fns/locale";
import { Ban, FlaskConical, Loader2, MessageCircle, Share2, Truck, Warehouse } from "lucide-react";
import { toast } from "sonner";

import { OrderTimeline } from "@/components/orders/OrderTimeline";
import { Button } from "@/components/ui/button";
import { useEffect, useRef } from "react";

import { useSettings } from "@/hooks/use-settings";
import { api, IS_MOCK } from "@/lib/api";
import { useAnnounce } from "@/lib/announcer";
import { formatILS } from "@/lib/format";
import { fullAddress, whatsappHref } from "@/lib/hours";
import { nextStatus, STATUS_LABELS } from "@/lib/order-status";
import type { OrderStatus, PublicOrder } from "@/types/order";
import { absoluteUrl, shareOrCopy } from "@/lib/share";

export const Route = createFileRoute("/track/$token")({
  head: () => ({
    meta: [
      { title: "מעקב הזמנה | מלטון חומרי בנייה" },
      { name: "description", content: "סטטוס ההזמנה שלך במלטון בזמן אמת." },
      { property: "og:title", content: "מעקב הזמנה | מלטון" },
      { property: "og:description", content: "סטטוס ההזמנה שלך במלטון בזמן אמת." },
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
        <Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="טוען" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-extrabold">הקישור למעקב לא תקין</h1>
        <p className="mt-2 text-muted-foreground">ייתכן שהקישור שגוי. אפשר לאתר את ההזמנה לפי מספר הזמנה וטלפון.</p>
        <Button asChild className="mt-6"><Link to="/track">איתור הזמנה</Link></Button>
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
    if (prevStatus.current !== order.status) announce(`סטטוס ההזמנה עודכן: ${STATUS_LABELS[order.status]}`);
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
    const result = await shareOrCopy({ title: `מעקב הזמנה ${order.number}`, text: `מעקב אחרי הזמנה ${order.number} במלטון`, url: absoluteUrl(`/track/${order.token}`) });
    if (result === "copied") toast.success("הקישור הועתק");
    if (result === "failed") toast.error("לא הצלחנו לשתף את הקישור");
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
      <header className="rounded-lg border border-border bg-card p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">מעקב הזמנה</p>
            <h1 className="text-2xl font-extrabold sm:text-3xl" dir="ltr">{order.number}</h1>
            <p className="mt-1 text-sm text-muted-foreground">הוזמנה ב־{format(new Date(order.createdAt), "d בMMMM yyyy, HH:mm", { locale: he })}</p>
          </div>
          <Button variant="outline" onClick={() => void share()} className="font-semibold">
            <Share2 aria-hidden="true" /> שתף קישור
          </Button>
        </div>
        <dl className="mt-5 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">אופן קבלה</dt>
            <dd className="mt-0.5 flex items-center gap-1.5 font-semibold">
              {isDelivery ? <Truck className="size-4" aria-hidden="true" /> : <Warehouse className="size-4" aria-hidden="true" />}
              {isDelivery ? `משלוח${order.fulfilment.unloading === "crane" ? " עם מנוף" : ""}` : "איסוף עצמי"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{isDelivery ? "כתובת" : "איסוף מ"}</dt>
            <dd className="mt-0.5 font-semibold">{isDelivery ? `${order.fulfilment.address}, ${order.fulfilment.city}` : fullAddress(settings)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">טלפון</dt>
            <dd className="mt-0.5 font-semibold tabular-nums" dir="ltr" style={{ textAlign: "right" }}>{order.maskedPhone}</dd>
          </div>
          {isDelivery && order.fulfilment.date && (
            <div>
              <dt className="text-muted-foreground">תאריך אספקה מבוקש</dt>
              <dd className="mt-0.5 font-semibold">{format(new Date(`${order.fulfilment.date}T12:00:00`), "EEEE, d בMMMM", { locale: he })}</dd>
            </div>
          )}
        </dl>
      </header>

      <section aria-labelledby="status-title" className="mt-6 rounded-lg border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 id="status-title" className="mb-5 text-lg font-bold">סטטוס ההזמנה</h2>
        {cancelled ? (
          <div role="alert" className="flex items-start gap-3 rounded-md bg-destructive px-4 py-4 text-destructive-foreground">
            <Ban className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-bold">ההזמנה {STATUS_LABELS[order.status]}</p>
              <p className="text-sm opacity-90">
                {order.status === "refunded" ? "הסכום הוחזר לאמצעי התשלום." : "אם חויבתם, הזיכוי יבוצע לאמצעי התשלום."} לשאלות דברו איתנו.
              </p>
            </div>
          </div>
        ) : (
          <OrderTimeline order={order} />
        )}

        {IS_MOCK && (
          <div className="mt-6 flex flex-wrap items-center gap-2 rounded-md border border-dashed border-warning bg-warning/10 p-3 text-sm">
            <FlaskConical className="size-4" aria-hidden="true" />
            <span className="font-semibold">כלי פיתוח (מוצג רק במצב נתוני דמו):</span>
            <Button size="sm" variant="secondary" disabled={!next || simulate.isPending} onClick={() => next && simulate.mutate(next)}>
              {next ? `קדם ל־"${STATUS_LABELS[next]}"` : "אין סטטוס הבא"}
            </Button>
            <Button size="sm" variant="outline" disabled={cancelled} onClick={() => simulate.mutate("cancelled")}>
              סמן כבוטלה
            </Button>
          </div>
        )}
      </section>

      <section aria-labelledby="items-title" className="mt-6 rounded-lg border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 id="items-title" className="mb-3 text-lg font-bold">פריטים בהזמנה</h2>
        <ul className="divide-y divide-border text-sm">
          {order.items.map((i) => (
            <li key={i.slug} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block font-semibold">{i.name}</span>
                <span className="text-muted-foreground">{i.qty} × {i.unitLabel}</span>
              </span>
              <span className="shrink-0 tabular-nums">{formatILS(i.price * i.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-muted-foreground">סכום ביניים</dt><dd className="tabular-nums">{formatILS(order.totals.subtotal)}</dd></div>
          {isDelivery && <div className="flex justify-between"><dt className="text-muted-foreground">דמי משלוח</dt><dd className="tabular-nums">{formatILS(order.totals.delivery)}</dd></div>}
          {order.totals.crane > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">תוספת מנוף</dt><dd className="tabular-nums">{formatILS(order.totals.crane)}</dd></div>}
          <div className="flex justify-between pt-1 text-base font-extrabold"><dt>סה״כ</dt><dd className="tabular-nums">{formatILS(order.totals.total)}</dd></div>
        </dl>
      </section>

      <div className="mt-6">
        <Button asChild size="lg" variant="secondary" className="h-12 w-full font-bold">
          <a href={whatsappHref(settings.whatsapp, `שלום, יש לי שאלה לגבי הזמנה ${order.number}`)} target="_blank" rel="noreferrer">
            <MessageCircle aria-hidden="true" /> צריכים עזרה? דברו איתנו בוואטסאפ
          </a>
        </Button>
      </div>
    </div>
  );
}
