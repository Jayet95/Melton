import { format } from "date-fns";
import { CalendarIcon, PhoneCall } from "lucide-react";
import { useState } from "react";

import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { isDeliveryDateAllowed } from "@/lib/checkout";
import { dateLocale, dir, isEnglish, t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { NeededWhen } from "@/types/order";

export interface WhenValue {
  when: NeededWhen;
  date: Date | undefined;
}

/**
 * "When do you need it?" at checkout. The store calls after every order to set the arrival
 * time; "today" orders are sent the same day whenever possible.
 */
export function WhenNeeded({
  value,
  onChange,
  method,
  zoneDays,
  error,
  today,
}: {
  value: WhenValue;
  onChange: (v: WhenValue) => void;
  method: "delivery" | "pickup";
  zoneDays?: number[] | undefined;
  error?: string | undefined;
  today: Date;
}) {
  const [open, setOpen] = useState(false);
  const isSaturday = today.getDay() === 6;
  const options: { value: NeededWhen; label: string }[] = [
    ...(isSaturday ? [] : [{ value: "today" as const, label: t("היום – דחוף") }]),
    { value: "tomorrow", label: t("מחר") },
    { value: "date", label: t("בתאריך מסוים") },
    { value: "flexible", label: t("גמיש – נתאם בטלפון") },
  ];
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">{method === "pickup" ? t("מתי תרצו לאסוף?") : t("מתי צריך את הסחורה?")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {options.map((o) => (
            <label
              key={o.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center rounded-md border-2 px-2 py-1 text-center text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                value.when === o.value ? "border-primary bg-primary/5" : "border-border hover:bg-muted",
              )}
            >
              <input type="radio" name={`when-${method}`} className="sr-only" checked={value.when === o.value} onChange={() => onChange({ when: o.value, date: o.value === "date" ? value.date : undefined })} />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>

      {value.when === "date" && (
        <div>
          <label htmlFor="date" className="mb-1 block text-sm font-semibold">
            {t("תאריך מבוקש")}
          </label>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                id="date"
                type="button"
                aria-invalid={!!error}
                aria-describedby={error ? "date-error" : undefined}
                className={cn(
                  "flex h-11 w-full items-center justify-between rounded-md border bg-background px-3 text-start text-sm",
                  error ? "border-destructive" : "border-input",
                  !value.date && "text-muted-foreground",
                )}
              >
                {value.date ? format(value.date, isEnglish() ? "EEEE, MMMM d, yyyy" : "EEEE, d בMMMM yyyy", { locale: dateLocale() }) : t("בחרו תאריך")}
                <CalendarIcon className="size-4 opacity-60" aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                dir={dir()}
                locale={dateLocale()}
                selected={value.date}
                onSelect={(d) => {
                  onChange({ when: "date", date: d });
                  setOpen(false);
                }}
                disabled={(d) => !isDeliveryDateAllowed(d, today, method === "delivery" ? zoneDays : undefined)}
                startMonth={today}
                className="pointer-events-auto p-3"
              />
              <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">{t("אין אספקה בשבתות ובחגים")}</p>
            </PopoverContent>
          </Popover>
          {error && (
            <p id="date-error" className="mt-1 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
        </div>
      )}

      <p className="flex gap-2 rounded-md bg-muted p-3 text-sm">
        <PhoneCall className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          {method === "pickup" ? t("אחרי ההזמנה נתקשר אליכם לתאם מתי ההזמנה מוכנה לאיסוף.") : t("אחרי ההזמנה נתקשר אליכם לתאם את מועד ההגעה.")}{" "}
          {value.when === "today" && <strong>{t("צריכים את זה היום? נעשה את המקסימום כדי לשלוח עוד היום.")}</strong>}
        </span>
      </p>
    </div>
  );
}
