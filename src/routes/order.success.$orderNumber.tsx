import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Copy, Loader2, MessageSquareText } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { PENDING_ORDER_KEY, useCart } from "@/lib/cart";
import { formatILS } from "@/lib/format";
import { t } from "@/lib/i18n";
import { absoluteUrl, copyText } from "@/lib/share";

export const Route = createFileRoute("/order/success/$orderNumber")({
  head: ({ params }) => ({
    meta: [
      { title: t("הזמנה {n} התקבלה | מלטון", { n: params.orderNumber }) },
      { name: "description", content: t("ההזמנה התקבלה ושולמה בהצלחה.") },
      { property: "og:title", content: t("ההזמנה התקבלה | מלטון") },
      { property: "og:description", content: t("ההזמנה התקבלה ושולמה בהצלחה.") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderSuccessPage,
});

function OrderSuccessPage() {
  const { orderNumber } = Route.useParams();
  const { isPending: loading, data: order } = useQuery({ queryKey: ["order-confirmation", orderNumber], queryFn: () => api.getOrderConfirmation(orderNumber) });
  const { clear } = useCart();
  useEffect(() => {
    try {
      if (sessionStorage.getItem(PENDING_ORDER_KEY) !== orderNumber) return;
      sessionStorage.removeItem(PENDING_ORDER_KEY);
    } catch {
      return;
    }
    clear();
  }, [orderNumber, clear]);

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
        <h1 className="text-2xl font-extrabold">{t("לא מצאנו את ההזמנה")}</h1>
        <p className="mt-2 text-muted-foreground">{t("אפשר לאתר אותה לפי מספר הזמנה וטלפון.")}</p>
        <Button asChild className="mt-6"><Link to="/track">{t("איתור הזמנה")}</Link></Button>
      </div>
    );
  }

  const trackPath = `/track/${order.token}`;

  return (
    <div className="mx-auto max-w-xl px-4 py-12 text-center sm:py-20">
      <CheckCircle2 className="mx-auto size-24 text-success" strokeWidth={1.5} aria-hidden="true" />
      <h1 className="mt-6 text-3xl font-extrabold sm:text-4xl">{t("תודה! ההזמנה התקבלה")}</h1>
      <p className="mt-3 text-lg">
        {t("מספר הזמנה:")} <span className="font-extrabold tabular-nums" dir="ltr">{order.number}</span>
      </p>
      <p className="mt-1 text-muted-foreground">{t("סה״כ שולם {amount}", { amount: formatILS(order.total) })}</p>
      <p className="mx-auto mt-6 flex max-w-sm items-center justify-center gap-2 rounded-lg bg-muted px-4 py-3 text-sm font-medium">
        <MessageSquareText className="size-5 shrink-0 text-primary" aria-hidden="true" />
        {t("שלחנו לך SMS עם קישור למעקב")}
      </p>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild size="lg" className="h-12 px-8 font-bold">
          <Link to="/track/$token" params={{ token: order.token }}>{t("למעקב אחרי ההזמנה")}</Link>
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="h-12 px-6 font-semibold"
          onClick={async () => {
            const ok = await copyText(absoluteUrl(trackPath));
            if (ok) toast.success(t("הקישור הועתק"));
            else toast.error(t("לא הצלחנו להעתיק את הקישור"));
          }}
        >
          <Copy aria-hidden="true" /> {t("העתקת קישור")}
        </Button>
      </div>
      <Link to="/" className="mt-8 inline-block text-sm font-semibold text-muted-foreground underline">{t("חזרה לחנות")}</Link>
    </div>
  );
}
