import { createFileRoute, Link } from "@tanstack/react-router";

import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/hooks/use-settings";
import { fullAddress } from "@/lib/hours";
import { COMPANY_NUMBER } from "@/lib/settings-defaults";

export const Route = createFileRoute("/about")({
  head: () => pageHead("אודות", "מלטון – מסחר וחומרי בנייה בלוד: מלט, בלוקים, חול וחצץ, ברזל ורשתות, גבס ועוד, עם איסוף עצמי ומשלוחים במשאית."),
  component: AboutPage,
});

function AboutPage() {
  const s = useSettings();
  return (
    <InfoPage title="אודות מלטון" intro={`${s.name} – חומרי בנייה לקבלנים, לבעלי מקצוע וללקוחות פרטיים.`}>
      <section>
        <h2>מה אנחנו עושים</h2>
        <p>
          {s.legalName} עוסקת במסחר בחומרי בנייה. מהמחסן שלנו ב{s.city} אנחנו מספקים חומרים לאתרי בנייה, לשיפוצים ולעבודות
          גמר – מהזמנה קטנה לאיסוף עצמי ועד משאיות מלאות לאתר.
        </p>
      </section>
      <section>
        <h2>מה אפשר למצוא אצלנו</h2>
        <ul>
          <li>מלט, בטון ותוספים</li>
          <li>בלוקים ולבנים</li>
          <li>חול, חצץ ומצע</li>
          <li>ברזל בניין, רשתות וחוטי קשירה</li>
          <li>גבס, לוחות ופרופילים</li>
          <li>ומוצרים נוספים לפי הזמנה</li>
        </ul>
      </section>
      <section>
        <h2>איך זה עובד</h2>
        <ul>
          <li>הזמנה באתר, בטלפון או בוואטסאפ.</li>
          <li>איסוף עצמי מהמחסן ללא עלות, או משלוח במשאית עם אפשרות לפריקה במנוף.</li>
          <li>הצעות מחיר מותאמות לקבלנים ולהזמנות גדולות.</li>
          <li>מעקב אחרי ההזמנה בקישור אישי.</li>
        </ul>
      </section>
      <section>
        <h2>פרטי העסק</h2>
        <p>
          {s.legalName}, ח.פ. {COMPANY_NUMBER}
          <br />
          {fullAddress(s)}
          <br />
          טלפון: <span dir="ltr">{s.phone}</span> · אימייל: <span dir="ltr">{s.email}</span>
        </p>
      </section>
      <div className="flex flex-wrap gap-3">
        <Button asChild className="font-bold"><Link to="/catalog/{-$categorySlug}" params={{}}>לקטלוג המוצרים</Link></Button>
        <Button asChild variant="outline" className="font-bold"><Link to="/contact">צור קשר</Link></Button>
      </div>
    </InfoPage>
  );
}
