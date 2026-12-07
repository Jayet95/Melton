import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { ApiForm } from "@/components/forms/ApiForm";
import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { api } from "@/lib/api";
import { t } from "@/lib/i18n";

export const Route = createFileRoute("/quote")({
  head: () => pageHead(t("בקשת הצעת מחיר"), t("שלחו כתב כמויות וקבלו הצעת מחיר קבלנית לחומרי בנייה.")),
  // ?item=<product name> comes from "price on request" products.
  validateSearch: z.object({ item: z.string().max(200).optional().catch(undefined) }),
  component: QuotePage,
});

function QuotePage() {
  const { item } = Route.useSearch();
  return (
    <InfoPage title={t("בקשת הצעת מחיר")} intro={t("שלחו לנו רשימת חומרים או כתב כמויות, ונחזור אליכם עם הצעה קבלנית – בדרך כלל באותו יום עסקים.")}>
      <ApiForm
        submitLabel={t("שליחת הבקשה")}
        successTitle={t("הבקשה התקבלה")}
        successText={t("נחזור אליכם עם הצעת מחיר בהקדם, בדרך כלל באותו יום עסקים.")}
        onSubmit={(v, turnstileToken) =>
          api.createQuoteRequest({
            name: v["name"] ?? "",
            phone: v["phone"] ?? "",
            email: v["email"] ?? "",
            company: v["company"] ?? "",
            site: v["site"] ?? "",
            date: v["date"] ?? "",
            items: v["items"] ?? "",
            ...(turnstileToken ? { turnstileToken } : {}),
          })
        }
        fields={[
          { name: "name", label: t("שם מלא"), required: true, autoComplete: "name" },
          { name: "phone", label: t("טלפון"), type: "tel", required: true, autoComplete: "tel", placeholder: "050-1234567" },
          { name: "email", label: t("אימייל (לא חובה)"), type: "email", autoComplete: "email" },
          { name: "company", label: t("חברה / עוסק (לא חובה)"), autoComplete: "organization" },
          { name: "site", label: t("כתובת האתר לאספקה (לא חובה)"), placeholder: t("עיר, רחוב") },
          { name: "date", label: t("תאריך אספקה רצוי (לא חובה)"), type: "date" },
          { name: "items", label: t("רשימת חומרים וכמויות"), type: "textarea", required: true, ...(item ? { defaultValue: t("{item} – כמות: ", { item }) } : {}), placeholder: t("לדוגמה: 40 שקי מלט 25 ק״ג, 2 באלות חול, 300 בלוקי 20…") },
        ]}
      />
    </InfoPage>
  );
}
