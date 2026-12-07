import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, PackageSearch } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { isIsraeliMobile } from "@/lib/checkout";
import { api, errorMessage } from "@/lib/api";
import { isEnglish, t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/track/")({
  head: () => ({
    meta: [
      { title: t("מעקב הזמנה | מלטון חומרי בנייה") },
      { name: "description", content: t("בדקו את סטטוס ההזמנה לפי מספר הזמנה וטלפון.") },
      { property: "og:title", content: t("מעקב הזמנה | מלטון") },
      { property: "og:description", content: t("בדקו את סטטוס ההזמנה לפי מספר הזמנה וטלפון.") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackLookupPage,
});

function TrackLookupPage() {
  const navigate = useNavigate();
  const [number, setNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!number.trim()) return setError(t("נא למלא מספר הזמנה"));
    if (!isIsraeliMobile(phone)) return setError(t("נא למלא את מספר הנייד שאיתו בוצעה ההזמנה"));
    setBusy(true);
    setError("");
    let order: { token: string } | null = null;
    try {
      order = await api.findOrder(number.trim(), phone);
    } catch (err) {
      setBusy(false);
      return setError(errorMessage(err));
    }
    setBusy(false);
    if (!order) return setError(t("לא מצאנו הזמנה עם הפרטים האלה. בדקו את מספר ההזמנה והטלפון."));
    await navigate({ to: "/track/$token", params: { token: order.token } });
  };

  const input = "h-12 w-full rounded-md border border-input bg-card px-3 text-base focus:border-primary focus:outline-hidden focus:ring-2 focus:ring-ring/30";

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-20">
      <PackageSearch className="mx-auto size-14 text-primary" strokeWidth={1.5} aria-hidden="true" />
      <h1 className="mt-4 text-center text-3xl font-extrabold">{t("מעקב הזמנה")}</h1>
      <p className="mt-2 text-center text-muted-foreground">{t("הזינו את מספר ההזמנה והטלפון הנייד שאיתו הזמנתם.")}</p>
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="mt-8 space-y-4 rounded-lg border border-border bg-card p-5 shadow-card">
        <div>
          <label htmlFor="order-number" className="mb-1 block text-sm font-semibold">{t("מספר הזמנה")}</label>
          <input id="order-number" dir="ltr" placeholder="ML-100241" value={number} onChange={(e) => setNumber(e.target.value)} className={cn(input, !isEnglish() && "text-end")} />
        </div>
        <div>
          <label htmlFor="order-phone" className="mb-1 block text-sm font-semibold">{t("טלפון נייד")}</label>
          <input id="order-phone" type="tel" inputMode="tel" dir="ltr" autoComplete="tel" placeholder="050-1234567" value={phone} onChange={(e) => setPhone(e.target.value)} className={cn(input, !isEnglish() && "text-end")} />
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" size="lg" className="h-12 w-full font-bold" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />} {t("איתור ההזמנה")}
        </Button>
      </form>
    </div>
  );
}
