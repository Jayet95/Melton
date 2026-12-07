import { createFileRoute, Link } from "@tanstack/react-router";

import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/hooks/use-settings";
import { fullAddress } from "@/lib/hours";
import { t } from "@/lib/i18n";
import { COMPANY_NUMBER } from "@/lib/settings-defaults";

export const Route = createFileRoute("/about")({
  head: () => pageHead(t("אודות"), t("מלטון – מסחר וחומרי בנייה בלוד: מלט, בלוקים, חול וחצץ, ברזל ורשתות, גבס ועוד, עם איסוף עצמי ומשלוחים במשאית.")),
  component: AboutPage,
});

function AboutPage() {
  const s = useSettings();
  return (
    <InfoPage title={t("אודות מלטון")} intro={t("{name} – חומרי בנייה לקבלנים, לבעלי מקצוע וללקוחות פרטיים.", { name: t(s.name) })}>
      <section>
        <h2>{t("מה אנחנו עושים")}</h2>
        <p>
          {t("{name} עוסקת במסחר בחומרי בנייה. מהמחסן שלנו ב{city} אנחנו מספקים חומרים לאתרי בנייה, לשיפוצים ולעבודות גמר – מהזמנה קטנה לאיסוף עצמי ועד משאיות מלאות לאתר.", { name: t(s.legalName), city: t(s.city) })}
        </p>
      </section>
      <section>
        <h2>{t("מה אפשר למצוא אצלנו")}</h2>
        <ul>
          <li>{t("מלט, בטון ותוספים")}</li>
          <li>{t("בלוקים ולבנים")}</li>
          <li>{t("חול, חצץ ומצע")}</li>
          <li>{t("ברזל בניין, רשתות וחוטי קשירה")}</li>
          <li>{t("גבס, לוחות ופרופילים")}</li>
          <li>{t("ומוצרים נוספים לפי הזמנה")}</li>
        </ul>
      </section>
      <section>
        <h2>{t("איך זה עובד")}</h2>
        <ul>
          <li>{t("הזמנה באתר, בטלפון או בוואטסאפ.")}</li>
          <li>{t("איסוף עצמי מהמחסן ללא עלות, או משלוח במשאית עם אפשרות לפריקה במנוף.")}</li>
          <li>{t("הצעות מחיר מותאמות לקבלנים ולהזמנות גדולות.")}</li>
          <li>{t("מעקב אחרי ההזמנה בקישור אישי.")}</li>
        </ul>
      </section>
      <section>
        <h2>{t("פרטי העסק")}</h2>
        <p>
          {t(s.legalName)}, {t("ח.פ.")} {COMPANY_NUMBER}
          <br />
          {fullAddress(s)}
          <br />
          {t("טלפון:")} <span dir="ltr">{s.phone}</span> · {t("אימייל:")} <span dir="ltr">{s.email}</span>
        </p>
      </section>
      <div className="flex flex-wrap gap-3">
        <Button asChild className="font-bold"><Link to="/catalog/{-$categorySlug}" params={{}}>{t("לקטלוג המוצרים")}</Link></Button>
        <Button asChild variant="outline" className="font-bold"><Link to="/contact">{t("צור קשר")}</Link></Button>
      </div>
    </InfoPage>
  );
}
