import { useHydrated } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { useSettings } from "@/hooks/use-settings";
import { isOpenNow } from "@/lib/hours";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** "פתוח עכשיו" / "סגור עכשיו" by Israel time. Rendered after hydration (depends on the clock). */
export function OpenNow({ className }: { className?: string }) {
  const hydrated = useHydrated();
  const settings = useSettings();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  if (!hydrated) return <span className={cn("inline-block w-20", className)} aria-hidden="true" />;
  const open = isOpenNow(settings.hours, now);
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-semibold", className)}>
      <span className={cn("size-2 rounded-full", open ? "bg-success" : "bg-destructive")} aria-hidden="true" />
      {open ? t("פתוח עכשיו") : t("סגור עכשיו")}
    </span>
  );
}
