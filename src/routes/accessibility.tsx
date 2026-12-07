import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";

import { ApiForm } from "@/components/forms/ApiForm";
import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { RichText } from "@/components/store/RichText";
import { useSettings } from "@/hooks/use-settings";
import { api } from "@/lib/api";
import { fullAddress, telHref, whatsappHref } from "@/lib/hours";
import { dateLocale, isEnglish, t } from "@/lib/i18n";
import { ACCESSIBILITY_STATEMENT_EN } from "@/lib/i18n/legal-en";

export const Route = createFileRoute("/accessibility")({
  head: () => pageHead(t("הצהרת נגישות"), t("רמת הנגישות של האתר והעסק, רכז הנגישות ודרכי פנייה.")),
  component: AccessibilityPage,
});

function AccessibilityPage() {
  const s = useSettings();
  const a = s.accessibility;
  const reviewed = a.lastReview ? format(new Date(`${a.lastReview}T12:00:00`), isEnglish() ? "MMMM d, yyyy" : "d בMMMM yyyy", { locale: dateLocale() }) : "";
  const physical: string[] = [];
  if (a.physical.parking && a.physical.stepFreeEntrance) physical.push(t("בעסק קיימת חניית נכים וכניסה נגישה."));
  else {
    if (a.physical.parking) physical.push(t("בעסק קיימת חניית נכים."));
    if (a.physical.stepFreeEntrance) physical.push(t("הכניסה לעסק נגישה."));
  }
  if (a.physical.toilets) physical.push(t("בעסק קיימים שירותים נגישים."));
  if (a.physical.counter) physical.push(t("עמדת השירות מונמכת ונגישה."));

  return (
    <InfoPage title={t("הצהרת נגישות")} intro={t("אנחנו פועלים כדי שהאתר והעסק יהיו נגישים לכל הלקוחות, כולל אנשים עם מוגבלות.")}>
      <RichText text={isEnglish() ? ACCESSIBILITY_STATEMENT_EN : a.statementText} />

      <section>
        <h2>{t("רמת הנגישות")}</h2>
        <p>{t("האתר הונגש בהתאם לתקן הישראלי ת״י 5568 ולהנחיות WCAG 2.1 ברמה AA.")}{reviewed && ` ${t("הבדיקה האחרונה בוצעה ב־{date}.", { date: reviewed })}`}</p>
      </section>

      <section>
        <h2>{t("מה הונגש באתר")}</h2>
        <ul>
          <li>{t("ניווט מלא באמצעות מקלדת, עם סימון פוקוס ברור, וקישור „דלג לתוכן הראשי”.")}</li>
          <li>{t("תמיכה בקוראי מסך: מבנה כותרות, תוויות לשדות, הודעות שגיאה והודעות עדכון (כמו הוספה לעגלה).")}</li>
          <li>{t("ניגודיות צבעים מספקת; מידע אינו מועבר באמצעות צבע בלבד.")}</li>
          <li>{t("תמיכה בהגדלת טקסט עד 200% ובמסכים צרים, ומטרות לחיצה גדולות.")}</li>
          <li>{t("כיבוד הגדרת „הפחתת תנועה” של המכשיר. רצועת המוצרים הנעה בדף הבית נעצרת בכפתור „עצירה”, במעבר עכבר או בפוקוס מקלדת.")}</li>
          <li>{t("תפריט נגישות (כפתור בפינה השמאלית התחתונה): הגדלת טקסט, ניגודיות גבוהה, גווני אפור, הדגשת קישורים, גופן קריא, עצירת אנימציות וסמן גדול.")}</li>
        </ul>
      </section>

      <section>
        <h2>{t("מגבלות ידועות וחלופות")}</h2>
        <p>
          {t("ייתכן שחלק מהמסמכים שמגיעים מספקים חיצוניים (כמו דפי מידע של יצרנים) ודף התשלום של חברת הסליקה אינם נגישים במלואם. נתקלתם בקושי? אפשר להזמין ולשלם גם בטלפון, ונשמח לשלוח כל מידע בפורמט נגיש.")}
        </p>
      </section>

      <section>
        <h2>{t("דרכי שירות חלופיות")}</h2>
        <ul>
          <li>
            {t("טלפון:")} <a href={telHref(s.phone)} dir="ltr" className="font-semibold underline">{s.phone}</a> – {t("כולל הזמנה טלפונית")}
          </li>
          <li>
            {t("וואטסאפ:")} <a href={whatsappHref(s.whatsapp)} target="_blank" rel="noreferrer" dir="ltr" className="font-semibold underline">{s.whatsapp}</a>
          </li>
          <li>
            {t("אימייל:")} <a href={`mailto:${s.email}`} dir="ltr" className="font-semibold underline">{s.email}</a>
          </li>
        </ul>
      </section>

      {physical.length > 0 && (
        <section>
          <h2>{t("נגישות פיזית בעסק")}</h2>
          <p>
            {t("מחסן ונקודת איסוף:")} {fullAddress(s)}. {physical.join(" ")}
          </p>
        </section>
      )}

      <section>
        <h2>{t("רכז הנגישות")}</h2>
        <p>
          {t("רכז הנגישות:")} {a.coordinatorName}, {t("טלפון")}{" "}
          <a href={telHref(a.coordinatorPhone)} dir="ltr" className="font-semibold underline">{a.coordinatorPhone}</a>, {t("אימייל")}{" "}
          <a href={`mailto:${a.coordinatorEmail}`} dir="ltr" className="font-semibold underline">{a.coordinatorEmail}</a>
        </p>
      </section>

      <section>
        <h2>{t("משוב על נגישות")}</h2>
        <p>
          {t("נתקלתם בבעיית נגישות באתר או בעסק? ספרו לנו ונטפל בה. אפשר גם להיעזר ב")}<Link to="/contact" className="font-semibold underline">{t("עמוד צור קשר")}</Link>.
        </p>
        <ApiForm
          submitLabel={t("שליחת המשוב")}
          successTitle={t("תודה על המשוב")}
          successText={t("רכז הנגישות יחזור אליכם בהקדם.")}
          onSubmit={(v, turnstileToken) =>
            api.sendMessage({ kind: "accessibility", name: v["name"] ?? "", phone: v["phone"] ?? "", email: v["email"] ?? "", message: v["message"] ?? "", ...(turnstileToken ? { turnstileToken } : {}) })
          }
          fields={[
            { name: "name", label: t("שם"), required: true, autoComplete: "name" },
            { name: "phone", label: t("טלפון"), type: "tel", required: true, autoComplete: "tel", placeholder: "050-1234567" },
            { name: "email", label: t("אימייל (לא חובה)"), type: "email", autoComplete: "email" },
            { name: "message", label: t("תיאור הבעיה"), type: "textarea", required: true, hint: t("באיזה עמוד, ומה ניסיתם לעשות") },
          ]}
        />
      </section>
    </InfoPage>
  );
}
