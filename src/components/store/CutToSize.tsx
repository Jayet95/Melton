import { Scissors } from "lucide-react";
import { useId } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { t } from "@/lib/i18n";

export interface CutRequest {
  wanted: boolean;
  details: string;
}

export const CUT_DETAILS_MAX = 300;

/** The text kept with the order / quote ("" when no cutting was asked for). */
export const cutNote = (c: CutRequest) => (c.wanted && c.details.trim() ? `חיתוך: ${c.details.trim().slice(0, CUT_DETAILS_MAX)}` : "");

/** "Cut to size" request for products like steel mesh: a checkbox plus the sizes needed. */
export function CutToSize({ value, onChange }: { value: CutRequest; onChange: (v: CutRequest) => void }) {
  const id = useId();
  return (
    <div className="mb-4 rounded-md border border-border bg-muted/40 p-3">
      <div className="flex items-start gap-3">
        <Checkbox id={`${id}-cut`} checked={value.wanted} onCheckedChange={(v) => onChange({ ...value, wanted: v === true })} className="mt-0.5 size-5" />
        <label htmlFor={`${id}-cut`} className="flex items-center gap-1.5 text-sm font-semibold">
          <Scissors className="size-4 text-primary" aria-hidden="true" />
          {t("צריך חיתוך לפי מידה")}
        </label>
      </div>
      {value.wanted && (
        <div className="mt-3">
          <label htmlFor={`${id}-details`} className="text-sm font-medium">
            {t("מידות החיתוך")}
          </label>
          <textarea
            id={`${id}-details`}
            rows={2}
            maxLength={CUT_DETAILS_MAX}
            value={value.details}
            onChange={(e) => onChange({ ...value, details: e.target.value })}
            placeholder={t("למשל: 4 רשתות בגודל 1.20×2.90 מ׳")}
            aria-describedby={`${id}-hint`}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">
            {t("נתאם איתך את החיתוך בטלפון. ייתכן תוספת מחיר לחיתוך.")}
          </p>
        </div>
      )}
    </div>
  );
}
