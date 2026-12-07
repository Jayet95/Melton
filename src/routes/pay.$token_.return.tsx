import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/pay/$token_/return")({
  head: () => ({
    meta: [
      { title: t("מאמתים את התשלום | מלטון") },
      { name: "description", content: t("אימות התשלום מול חברת הסליקה.") },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PayReturnPage,
});

const MAX_WAIT_MS = 90_000;

function PayReturnPage() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const [startedAt] = useState(() => Date.now());
  const [timedOut, setTimedOut] = useState(false);
  const { data } = useQuery({
    queryKey: ["pay-status", token],
    queryFn: () => api.getPaymentStatus(token),
    refetchInterval: (q) => (q.state.data?.status === "paid" || timedOut ? false : 2000),
  });

  useEffect(() => {
    if (data?.status === "paid" && data.trackingToken) void navigate({ to: "/track/$token", params: { token: data.trackingToken }, replace: true });
  }, [data, navigate]);

  useEffect(() => {
    const t = window.setTimeout(() => setTimedOut(true), MAX_WAIT_MS - (Date.now() - startedAt));
    return () => window.clearTimeout(t);
  }, [startedAt]);

  const closed = data && (data.status === "cancelled" || data.status === "expired");

  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center" aria-live="polite">
      {timedOut || closed ? (
        <>
          <h1 className="text-2xl font-extrabold">{t("לא קיבלנו עדיין אישור תשלום")}</h1>
          <p className="mt-2 text-muted-foreground">{t("אם חויבתם, האישור יגיע בדקות הקרובות. אפשר לבדוק שוב או לחזור לדף התשלום.")}</p>
          <Button asChild size="lg" className="mt-6 font-bold">
            <Link to="/pay/$token" params={{ token }}>{t("חזרה לדף התשלום")}</Link>
          </Button>
        </>
      ) : (
        <>
          <Loader2 className="mx-auto size-12 animate-spin text-primary" aria-hidden="true" />
          <h1 className="mt-5 text-2xl font-extrabold">{t("מאמתים את התשלום…")}</h1>
          <p className="mt-2 text-muted-foreground">{t("זה לוקח רק כמה שניות. אין לסגור את הדף.")}</p>
        </>
      )}
    </div>
  );
}
