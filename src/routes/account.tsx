import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, FileText, Repeat, UserRound } from "lucide-react";

import { InfoPage, pageHead } from "@/components/store/InfoPage";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/hooks/use-settings";
import { telHref } from "@/lib/hours";

export const Route = createFileRoute("/account")({
  head: () => pageHead("אזור אישי", "האזור האישי ללקוחות ולקבלנים של מלטון."),
  component: AccountPage,
});

const upcoming = [
  { icon: ClipboardList, text: "מעקב אחר הזמנות ומשלוחים" },
  { icon: Repeat, text: "הזמנה חוזרת בלחיצה" },
  { icon: FileText, text: "חשבוניות ותעודות משלוח" },
];

function AccountPage() {
  const s = useSettings();
  return (
    <InfoPage title="אזור אישי">
      <div className="rounded-lg border border-border bg-card p-6 text-center shadow-card sm:p-10">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-muted text-primary">
          <UserRound className="size-7" aria-hidden="true" />
        </span>
        <h2 className="mt-4">ההתחברות לאזור האישי תיפתח בקרוב</h2>
        <p className="mx-auto max-w-md text-muted-foreground">
          בינתיים, לפתיחת חשבון קבלן או לבירור על הזמנה קיימת התקשרו אלינו: <a href={telHref(s.phone)} dir="ltr" className="font-bold text-foreground underline">{s.phone}</a>
        </p>
        <ul className="mx-auto mt-6 grid max-w-md gap-2 text-start [&_li]:ms-0 [&_li]:list-none">
          {upcoming.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 rounded-md bg-muted px-4 py-3">
              <Icon className="size-5 text-primary" aria-hidden="true" /> {text}
            </li>
          ))}
        </ul>
        <Button asChild className="mt-6" size="lg">
          <Link to="/catalog/{-$categorySlug}" params={{}}>לקטלוג</Link>
        </Button>
      </div>
    </InfoPage>
  );
}
