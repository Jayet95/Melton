import { createFileRoute } from "@tanstack/react-router";

import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { RichText } from "@/components/store/RichText";
import { useSettings } from "@/hooks/use-settings";
import { telHref } from "@/lib/hours";
import { isEnglish, t } from "@/lib/i18n";
import { CANCELLATION_EN } from "@/lib/i18n/legal-en";

export const Route = createFileRoute("/cancellation")({
  head: () => pageHead(t("מדיניות ביטולים"), t("איך מבטלים הזמנה, מה ניתן להחזיר ומתי מקבלים זיכוי.")),
  component: CancellationPage,
});

function CancellationPage() {
  const s = useSettings();
  return (
    <InfoPage title={t("מדיניות ביטולים")} intro={t("ביטול עסקה בהתאם לחוק הגנת הצרכן, התשמ״א-1981.")}>
      {isEnglish() ? (
        <>
          <p className="rounded-md border border-border bg-muted p-3 text-sm">{t("תרגום לנוחות בלבד. הנוסח המחייב הוא הנוסח בעברית.")}</p>
          <RichText text={CANCELLATION_EN} />
        </>
      ) : (
        <RichText text={s.cancellationText} />
      )}
      <section>
        <h2>{t("יצירת קשר לביטול")}</h2>
        <p>
          {t("טלפון")}{" "}
          <a href={telHref(s.phone)} dir="ltr" className="font-semibold underline">
            {s.phone}
          </a>{" "}
          · {t("אימייל")}{" "}
          <a href={`mailto:${s.email}`} dir="ltr" className="font-semibold underline">
            {s.email}
          </a>
        </p>
      </section>
    </InfoPage>
  );
}
