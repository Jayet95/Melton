import { t } from "@/lib/i18n";
import type { Calculator } from "@/types/catalog";

export const TILE_WASTE = 0.1;

/** Boxes of tiles for an area, including 10% waste. */
export function tileBoxes(areaSqm: number, sqmPerBox: number): number {
  if (areaSqm <= 0 || sqmPerBox <= 0) return 0;
  return Math.ceil(round4((areaSqm * (1 + TILE_WASTE)) / sqmPerBox));
}

/** Blocks for a wall of the given length and height. */
export function wallBlocks(lengthM: number, heightM: number, perSqm: number): number {
  if (lengthM <= 0 || heightM <= 0 || perSqm <= 0) return 0;
  return Math.ceil(round4(lengthM * heightM * perSqm));
}

/** Sale units for a volume in m³. */
export function volumeUnits(volumeCbm: number, unitsPerCbm: number): number {
  if (volumeCbm <= 0 || unitsPerCbm <= 0) return 0;
  return Math.ceil(round4(volumeCbm * unitsPerCbm));
}

/** Sale units to cover an area, optionally with several coats. */
export function coverageUnits(areaSqm: number, sqmPerUnit: number, coats = 1): number {
  if (areaSqm <= 0 || sqmPerUnit <= 0 || coats <= 0) return 0;
  return Math.ceil(round4((areaSqm * coats) / sqmPerUnit));
}

// Avoid float noise such as 12.000000001 rounding up to 13.
function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function calculatorTitle(calc: Calculator): string {
  switch (calc.kind) {
    case "tiles":
      return t("מחשבון ריצוף");
    case "blocks":
      return t("מחשבון בלוקים לקיר");
    case "volume":
      return t("מחשבון כמויות לפי נפח");
    case "coverage":
      return t("מחשבון כיסוי שטח");
  }
}
