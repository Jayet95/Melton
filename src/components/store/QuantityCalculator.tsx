import { Calculator as CalculatorIcon } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import type { Calculator, Product } from "@/types/catalog";
import { calculatorTitle, coverageUnits, tileBoxes, volumeUnits, wallBlocks } from "@/lib/calculators";
import { formatILS } from "@/lib/format";
import { t } from "@/lib/i18n";

function NumberField({ label, unit, value, onChange }: { label: string; unit: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-muted-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          className="h-11 w-full rounded-md border border-input bg-card pe-12 ps-3 text-base font-semibold tabular-nums focus:border-primary focus:outline-hidden focus:ring-2 focus:ring-ring/30"
        />
        <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}

const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

function compute(calc: Calculator, a: string, b: string, coats: number): { units: number; note?: string } {
  switch (calc.kind) {
    case "tiles": {
      const units = tileBoxes(num(a), calc.sqmPerBox);
      return { units, note: units > 0 ? t("{area} מ״ר, כולל 10% פחת", { area: (units * calc.sqmPerBox).toFixed(2) }) : t("כולל 10% פחת") };
    }
    case "blocks": {
      const area = num(a) * num(b);
      const units = wallBlocks(num(a), num(b), calc.perSqm);
      return area > 0 ? { units, note: t("שטח קיר {area} מ״ר", { area: area.toFixed(2) }) } : { units };
    }
    case "volume":
      return { units: volumeUnits(num(a), calc.unitsPerCbm) };
    case "coverage":
      return { units: coverageUnits(num(a), calc.sqmPerUnit, calc.withCoats ? coats : 1) };
  }
}

export function QuantityCalculator({ product, calculator, onApply }: { product: Product; calculator: Calculator; onApply: (qty: number) => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [coats, setCoats] = useState(2);
  const coatsId = useId();
  const result = compute(calculator, a, b, coats);

  return (
    <section aria-labelledby="calc-title" className="rounded-lg border border-border bg-muted/60 p-4 sm:p-5">
      <h2 id="calc-title" className="mb-3 flex items-center gap-2 text-base font-bold text-foreground">
        <CalculatorIcon className="size-5 text-primary" aria-hidden="true" />
        {calculatorTitle(calculator)}
      </h2>

      <div className="flex flex-wrap gap-3">
        {calculator.kind === "tiles" && <NumberField label={t("שטח לריצוף")} unit={t("מ״ר")} value={a} onChange={setA} />}
        {calculator.kind === "blocks" && (
          <>
            <NumberField label={t("אורך הקיר")} unit={t("מ׳")} value={a} onChange={setA} />
            <NumberField label={t("גובה הקיר")} unit={t("מ׳")} value={b} onChange={setB} />
          </>
        )}
        {calculator.kind === "volume" && <NumberField label={t("נפח נדרש")} unit={t("מ״ק")} value={a} onChange={setA} />}
        {calculator.kind === "coverage" && (
          <>
            <NumberField label={t("שטח לכיסוי")} unit={t("מ״ר")} value={a} onChange={setA} />
            {calculator.withCoats && (
              <div className="min-w-0 flex-1">
                <label htmlFor={coatsId} className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("מספר שכבות")}
                </label>
                <select
                  id={coatsId}
                  value={coats}
                  onChange={(e) => setCoats(Number(e.target.value))}
                  className="h-11 w-full rounded-md border border-input bg-card px-3 text-base font-semibold"
                >
                  <option value={1}>{t("שכבה אחת")}</option>
                  <option value={2}>{t("{n} שכבות", { n: 2 })}</option>
                  <option value={3}>{t("{n} שכבות", { n: 3 })}</option>
                </select>
              </div>
            )}
          </>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-md bg-card p-3 sm:flex-row sm:items-center sm:justify-between" aria-live="polite">
        <div>
          <p className="text-sm text-muted-foreground">{t("כמות מומלצת")}</p>
          <p className="text-lg font-extrabold text-foreground">
            {result.units > 0 ? (
              <>
                <span className="tabular-nums">{result.units}</span> × {t(product.unitLabel)}
              </>
            ) : (
              t("הזינו מידות לחישוב")
            )}
          </p>
          {result.note && <p className="text-xs text-muted-foreground">{result.note}</p>}
          {result.units > 0 && (
            <p className="text-xs text-muted-foreground">
              {t("עלות משוערת:")} <span className="tabular-nums">{formatILS(result.units * product.price)}</span>
            </p>
          )}
        </div>
        <Button variant="secondary" disabled={result.units === 0 || product.stock === "out"} onClick={() => onApply(result.units)} className="font-bold">
          {t("עדכון הכמות ל־{n}", { n: result.units || "…" })}
        </Button>
      </div>
    </section>
  );
}
