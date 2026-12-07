import { createFileRoute } from "@tanstack/react-router";

import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { RichText } from "@/components/store/RichText";
import { useSettings } from "@/hooks/use-settings";
import { isEnglish, t } from "@/lib/i18n";
import { COMPANY_NUMBER } from "@/lib/settings-defaults";
import type { StoreSettings } from "@/types/settings";

export const Route = createFileRoute("/privacy")({
  head: () => pageHead(t("מדיניות פרטיות"), t("איזה מידע אנחנו אוספים באתר מלטון, למה, עם מי הוא משותף ואיך אפשר לעיין בו או למחוק אותו.")),
  component: PrivacyPage,
});

/** Privacy policy (חוק הגנת הפרטיות, התשמ״א-1981, including amendment 13). Reflects what the site actually does. */
function privacyText(s: StoreSettings): string {
  return `## מי אנחנו
- האתר מופעל על ידי ${s.legalName}, ח.פ. ${COMPANY_NUMBER}, ${s.address}, ${s.city} ("מלטון"). מלטון אחראית על המידע שנאסף באתר.
- לכל שאלה בנושא פרטיות: ${s.email} או ${s.phone}.

## איזה מידע אנחנו אוספים
- פרטים שאתם מוסרים בהזמנה, בבקשת הצעת מחיר או בטופס יצירת קשר: שם, טלפון, אימייל, שם חברה ומספר עוסק/ח.פ., כתובת למשלוח והערות.
- פרטי ההזמנה: המוצרים, הסכומים, אופן האספקה וסטטוס ההזמנה.
- בהתחברות לאזור האישי עם Google: שם, כתובת אימייל ומזהה החשבון ב-Google. איננו מקבלים את הסיסמה שלכם.
- פרטים שתשמרו באזור האישי: טלפון, חברה, ח.פ. וכתובות משלוח.
- מידע טכני בסיסי הנדרש להפעלת האתר ולאבטחתו, כגון כתובת IP ויומני שרת.
- פרטי כרטיס האשראי אינם מגיעים אלינו ואינם נשמרים באתר. התשלום מתבצע בדף המאובטח של חברת הסליקה.
- אינכם חייבים למסור מידע, אך בלי הפרטים הנדרשים לא נוכל לטפל בהזמנה או בפנייה.

## למה אנחנו משתמשים במידע
- טיפול בהזמנות: אישור, תיאום אספקה, משלוח, חשבונית ושירות לקוחות.
- מענה לבקשות הצעת מחיר ולפניות.
- הפעלת האזור האישי: היסטוריית הזמנות, הזמנה חוזרת ומילוי אוטומטי של פרטים.
- אבטחת האתר, מניעת הונאות ועמידה בחובות על פי דין (למשל שמירת מסמכים חשבונאיים).
- איננו שולחים דיוור פרסומי בלי הסכמה מפורשת, ואיננו מוכרים מידע אישי.

## עם מי המידע משותף
- חברת הסליקה והנהלת החשבונות SUMIT – לביצוע התשלום והפקת חשבונית.
- Cloudflare – אחסון האתר ומסד הנתונים.
- Google – התחברות לאזור האישי (רק אם בחרתם בה) ושליחת עדכונים בדואר.
- נהגים ומובילים מטעמנו – שם, טלפון וכתובת לצורך האספקה בלבד.
- רשויות, כאשר הדין מחייב זאת.
- חלק מספקי השירות שומרים מידע בשרתים מחוץ לישראל, בהתאם לתקנות הגנת הפרטיות.

## עוגיות (Cookies) ואחסון בדפדפן
- האתר משתמש רק בעוגיות ובאחסון הנחוצים לפעולתו: עגלת הקניות, ההתחברות לאזור האישי והגדרות נגישות.
- איננו משתמשים בעוגיות פרסום או בכלי מעקב של צד שלישי.

## אבטחת מידע
- האתר מוצפן (HTTPS), הגישה לממשק הניהול מוגבלת לעובדים מורשים בלבד, והגישה למידע ניתנת רק למי שזקוק לו לצורך עבודתו.
- אף מערכת אינה חסינה לחלוטין. אם ייוודע לנו על אירוע אבטחה, נפעל בהתאם לדין.

## שמירת המידע
- פרטי הזמנות ומסמכים חשבונאיים נשמרים כל עוד הדבר נדרש לפי דין (בדרך כלל 7 שנים).
- פרטי האזור האישי נשמרים כל עוד החשבון פעיל, או עד שתבקשו למחוק אותם.

## הזכויות שלכם
- לעיין במידע שנשמר עליכם, לבקש לתקן אותו או למחוק אותו, בכפוף לחובות השמירה על פי דין.
- להתנתק מהאזור האישי ולבקש את סגירתו בכל עת.
- לבקשה: ${s.email} או ${s.phone}. נשיב בתוך 30 יום.

## עדכונים
- אנו עשויים לעדכן מדיניות זו מעת לעת. הנוסח העדכני מפורסם תמיד בעמוד זה.`;
}

/** English version of privacyText (same structure). The Hebrew version is the binding one. */
function privacyTextEn(s: StoreSettings): string {
  return `## Who we are
- The website is operated by ${t(s.legalName)}, Company No. ${COMPANY_NUMBER}, ${t(s.address)}, ${t(s.city)} ("Melton"). Melton is responsible for the information collected on the website.
- For any privacy question: ${s.email} or ${s.phone}.

## What information we collect
- Details you provide in an order, a quote request or the contact form: name, phone, email, company name and business/company number, delivery address and notes.
- Order details: the products, amounts, delivery method and order status.
- When signing in to your account with Google: your name, email address and Google account ID. We do not receive your password.
- Details you save in your account: phone, company, company number and delivery addresses.
- Basic technical information needed to operate and secure the website, such as IP address and server logs.
- Credit card details do not reach us and are not stored on the website. Payment is made on the payment processor's secure page.
- You are not required to provide information, but without the required details we cannot handle your order or inquiry.

## Why we use the information
- Handling orders: confirmation, delivery scheduling, shipping, invoicing and customer service.
- Responding to quote requests and inquiries.
- Operating your account: order history, reordering and automatic filling of details.
- Securing the website, preventing fraud and complying with legal obligations (for example, keeping accounting records).
- We do not send marketing mail without explicit consent, and we do not sell personal information.

## Who we share information with
- SUMIT, the payment processing and accounting company – to process payment and issue invoices.
- Cloudflare – hosting of the website and database.
- Google – sign-in to your account (only if you chose it) and sending email updates.
- Our drivers and carriers – name, phone and address for delivery purposes only.
- Authorities, when required by law.
- Some service providers store information on servers outside Israel, in accordance with the Privacy Protection Regulations.

## Cookies and browser storage
- The website uses only the cookies and storage needed for it to work: the shopping cart, signing in to your account, language and accessibility settings.
- We do not use advertising cookies or third-party tracking tools.

## Information security
- The website is encrypted (HTTPS), access to the admin panel is restricted to authorized employees only, and access to information is given only to those who need it for their work.
- No system is completely immune. If we become aware of a security incident, we will act in accordance with the law.

## Data retention
- Order details and accounting records are kept for as long as required by law (usually 7 years).
- Account details are kept for as long as the account is active, or until you ask us to delete them.

## Your rights
- To review the information stored about you, and to ask us to correct or delete it, subject to legal retention obligations.
- To sign out of your account and ask for it to be closed at any time.
- Requests: ${s.email} or ${s.phone}. We will reply within 30 days.

## Updates
- We may update this policy from time to time. The current version is always published on this page.`;
}

function PrivacyPage() {
  const s = useSettings();
  return (
    <InfoPage title={t("מדיניות פרטיות")} intro={t("איך אנחנו שומרים על המידע שלכם.")}>
      {isEnglish() ? (
        <>
          <p className="rounded-md border border-border bg-muted p-3 text-sm">{t("תרגום לנוחות בלבד. הנוסח המחייב הוא הנוסח בעברית.")}</p>
          <RichText text={privacyTextEn(s)} />
        </>
      ) : (
        <RichText text={privacyText(s)} />
      )}
    </InfoPage>
  );
}
