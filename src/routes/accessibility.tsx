import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { he } from "date-fns/locale";

import { ApiForm } from "@/components/forms/ApiForm";
import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { RichText } from "@/components/store/RichText";
import { useSettings } from "@/hooks/use-settings";
import { api } from "@/lib/api";
import { fullAddress, telHref, whatsappHref } from "@/lib/hours";

export const Route = createFileRoute("/accessibility")({
  head: () => pageHead("הצהרת נגישות", "רמת הנגישות של האתר והעסק, רכז הנגישות ודרכי פנייה."),
  component: AccessibilityPage,
});

function AccessibilityPage() {
  const s = useSettings();
  const a = s.accessibility;
  const reviewed = a.lastReview ? format(new Date(`${a.lastReview}T12:00:00`), "d בMMMM yyyy", { locale: he }) : "";
  const physical: string[] = [];
  if (a.physical.parking && a.physical.stepFreeEntrance) physical.push("בעסק קיימת חניית נכים וכניסה נגישה.");
  else {
    if (a.physical.parking) physical.push("בעסק קיימת חניית נכים.");
    if (a.physical.stepFreeEntrance) physical.push("הכניסה לעסק נגישה.");
  }
  if (a.physical.toilets) physical.push("בעסק קיימים שירותים נגישים.");
  if (a.physical.counter) physical.push("עמדת השירות מונמכת ונגישה.");

  return (
    <InfoPage title="הצהרת נגישות" intro="אנחנו פועלים כדי שהאתר והעסק יהיו נגישים לכל הלקוחות, כולל אנשים עם מוגבלות.">
      <RichText text={a.statementText} />

      <section>
        <h2>רמת הנגישות</h2>
        <p>האתר הונגש בהתאם לתקן הישראלי ת״י 5568 ולהנחיות WCAG 2.1 ברמה AA.{reviewed && ` הבדיקה האחרונה בוצעה ב־${reviewed}.`}</p>
      </section>

      <section>
        <h2>מה הונגש באתר</h2>
        <ul>
          <li>ניווט מלא באמצעות מקלדת, עם סימון פוקוס ברור, וקישור „דלג לתוכן הראשי”.</li>
          <li>תמיכה בקוראי מסך: מבנה כותרות, תוויות לשדות, הודעות שגיאה והודעות עדכון (כמו הוספה לעגלה).</li>
          <li>ניגודיות צבעים מספקת; מידע אינו מועבר באמצעות צבע בלבד.</li>
          <li>תמיכה בהגדלת טקסט עד 200% ובמסכים צרים, ומטרות לחיצה גדולות.</li>
          <li>כיבוד הגדרת „הפחתת תנועה” של המכשיר. רצועת המוצרים הנעה בדף הבית נעצרת בכפתור „עצירה”, במעבר עכבר או בפוקוס מקלדת.</li>
          <li>תפריט נגישות (כפתור בפינה השמאלית התחתונה): הגדלת טקסט, ניגודיות גבוהה, גווני אפור, הדגשת קישורים, גופן קריא, עצירת אנימציות וסמן גדול.</li>
        </ul>
      </section>

      <section>
        <h2>מגבלות ידועות וחלופות</h2>
        <p>
          ייתכן שחלק מהמסמכים שמגיעים מספקים חיצוניים (כמו דפי מידע של יצרנים) ודף התשלום של חברת הסליקה אינם נגישים במלואם. נתקלתם בקושי? אפשר להזמין
          ולשלם גם בטלפון, ונשמח לשלוח כל מידע בפורמט נגיש.
        </p>
      </section>

      <section>
        <h2>דרכי שירות חלופיות</h2>
        <ul>
          <li>
            טלפון: <a href={telHref(s.phone)} dir="ltr" className="font-semibold underline">{s.phone}</a> – כולל הזמנה טלפונית
          </li>
          <li>
            וואטסאפ: <a href={whatsappHref(s.whatsapp)} target="_blank" rel="noreferrer" dir="ltr" className="font-semibold underline">{s.whatsapp}</a>
          </li>
          <li>
            אימייל: <a href={`mailto:${s.email}`} dir="ltr" className="font-semibold underline">{s.email}</a>
          </li>
        </ul>
      </section>

      {physical.length > 0 && (
        <section>
          <h2>נגישות פיזית בעסק</h2>
          <p>
            מחסן ונקודת איסוף: {fullAddress(s)}. {physical.join(" ")}
          </p>
        </section>
      )}

      <section>
        <h2>רכז הנגישות</h2>
        <p>
          רכז הנגישות: {a.coordinatorName}, טלפון{" "}
          <a href={telHref(a.coordinatorPhone)} dir="ltr" className="font-semibold underline">{a.coordinatorPhone}</a>, אימייל{" "}
          <a href={`mailto:${a.coordinatorEmail}`} dir="ltr" className="font-semibold underline">{a.coordinatorEmail}</a>
        </p>
      </section>

      <section>
        <h2>משוב על נגישות</h2>
        <p>
          נתקלתם בבעיית נגישות באתר או בעסק? ספרו לנו ונטפל בה. אפשר גם להיעזר ב<Link to="/contact" className="font-semibold underline">עמוד צור קשר</Link>.
        </p>
        <ApiForm
          submitLabel="שליחת המשוב"
          successTitle="תודה על המשוב"
          successText="רכז הנגישות יחזור אליכם בהקדם."
          onSubmit={(v, turnstileToken) =>
            api.sendMessage({ kind: "accessibility", name: v["name"] ?? "", phone: v["phone"] ?? "", email: v["email"] ?? "", message: v["message"] ?? "", ...(turnstileToken ? { turnstileToken } : {}) })
          }
          fields={[
            { name: "name", label: "שם", required: true, autoComplete: "name" },
            { name: "phone", label: "טלפון", type: "tel", required: true, autoComplete: "tel", placeholder: "050-1234567" },
            { name: "email", label: "אימייל (לא חובה)", type: "email", autoComplete: "email" },
            { name: "message", label: "תיאור הבעיה", type: "textarea", required: true, hint: "באיזה עמוד, ומה ניסיתם לעשות" },
          ]}
        />
      </section>
    </InfoPage>
  );
}
