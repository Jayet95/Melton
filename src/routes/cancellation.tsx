import { createFileRoute } from "@tanstack/react-router";

import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { RichText } from "@/components/store/RichText";
import { useSettings } from "@/hooks/use-settings";
import { telHref } from "@/lib/hours";

export const Route = createFileRoute("/cancellation")({
  head: () => pageHead("מדיניות ביטולים", "איך מבטלים הזמנה, מה ניתן להחזיר ומתי מקבלים זיכוי."),
  component: CancellationPage,
});

function CancellationPage() {
  const s = useSettings();
  return (
    <InfoPage title="מדיניות ביטולים" intro="ביטול עסקה בהתאם לחוק הגנת הצרכן, התשמ״א-1981.">
      <RichText text={s.cancellationText} />
      <section>
        <h2>יצירת קשר לביטול</h2>
        <p>
          טלפון{" "}
          <a href={telHref(s.phone)} dir="ltr" className="font-semibold underline">
            {s.phone}
          </a>{" "}
          · אימייל{" "}
          <a href={`mailto:${s.email}`} dir="ltr" className="font-semibold underline">
            {s.email}
          </a>
        </p>
      </section>
    </InfoPage>
  );
}
