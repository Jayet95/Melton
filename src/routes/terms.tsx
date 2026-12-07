import { createFileRoute } from "@tanstack/react-router";

import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { RichText } from "@/components/store/RichText";
import { useSettings } from "@/hooks/use-settings";
import { isEnglish, t } from "@/lib/i18n";
import { TERMS_EN } from "@/lib/i18n/legal-en";

export const Route = createFileRoute("/terms")({
  head: () => pageHead(t("תקנון האתר"), t("תנאי השימוש והרכישה באתר מלטון מסחר וחומרי בנייה.")),
  component: TermsPage,
});

function TermsPage() {
  const s = useSettings();
  return (
    <InfoPage title={t("תקנון האתר")} intro={t("תנאי השימוש והרכישה באתר {name}.", { name: t(s.name) })}>
      {isEnglish() ? (
        <>
          <p className="rounded-md border border-border bg-muted p-3 text-sm">{t("תרגום לנוחות בלבד. הנוסח המחייב הוא הנוסח בעברית.")}</p>
          <RichText text={TERMS_EN} />
        </>
      ) : (
        <RichText text={s.termsText} />
      )}
    </InfoPage>
  );
}
