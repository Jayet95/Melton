import { createFileRoute } from "@tanstack/react-router";

import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { RichText } from "@/components/store/RichText";
import { useSettings } from "@/hooks/use-settings";

export const Route = createFileRoute("/terms")({
  head: () => pageHead("תקנון האתר", "תנאי השימוש והרכישה באתר מלטון מסחר וחומרי בנייה."),
  component: TermsPage,
});

function TermsPage() {
  const s = useSettings();
  return (
    <InfoPage title="תקנון האתר" intro={`תנאי השימוש והרכישה באתר ${s.name}.`}>
      <RichText text={s.termsText} />
    </InfoPage>
  );
}
