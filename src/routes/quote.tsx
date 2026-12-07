import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { ApiForm } from "@/components/forms/ApiForm";
import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { api } from "@/lib/api";

export const Route = createFileRoute("/quote")({
  head: () => pageHead("בקשת הצעת מחיר", "שלחו כתב כמויות וקבלו הצעת מחיר קבלנית לחומרי בנייה."),
  // ?item=<product name> comes from "price on request" products.
  validateSearch: z.object({ item: z.string().max(200).optional().catch(undefined) }),
  component: QuotePage,
});

function QuotePage() {
  const { item } = Route.useSearch();
  return (
    <InfoPage title="בקשת הצעת מחיר" intro="שלחו לנו רשימת חומרים או כתב כמויות, ונחזור אליכם עם הצעה קבלנית – בדרך כלל באותו יום עסקים.">
      <ApiForm
        submitLabel="שליחת הבקשה"
        successTitle="הבקשה התקבלה"
        successText="נחזור אליכם עם הצעת מחיר בהקדם, בדרך כלל באותו יום עסקים."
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
          { name: "name", label: "שם מלא", required: true, autoComplete: "name" },
          { name: "phone", label: "טלפון", type: "tel", required: true, autoComplete: "tel", placeholder: "050-1234567" },
          { name: "email", label: "אימייל (לא חובה)", type: "email", autoComplete: "email" },
          { name: "company", label: "חברה / עוסק (לא חובה)", autoComplete: "organization" },
          { name: "site", label: "כתובת האתר לאספקה (לא חובה)", placeholder: "עיר, רחוב" },
          { name: "date", label: "תאריך אספקה רצוי (לא חובה)", type: "date" },
          { name: "items", label: "רשימת חומרים וכמויות", type: "textarea", required: true, ...(item ? { defaultValue: `${item} – כמות: ` } : {}), placeholder: "לדוגמה: 40 שקי מלט 25 ק״ג, 2 באלות חול, 300 בלוקי 20…" },
        ]}
      />
    </InfoPage>
  );
}
