import { isEnglish, t } from "./i18n";

const ilsFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Agorot → "‏₪1,250.00". The RLM keeps the shekel sign on the right in RTL text. */
export function formatILS(agorot: number): string {
  // English pages are LTR, so no RLM there.
  return `${isEnglish() ? "" : "\u200F"}₪${ilsFormat.format(agorot / 100)}`;
}

/** Shekels typed by a person (e.g. "32.9") → agorot (3290). */
export function shekelsToAgorot(shekels: number): number {
  return Math.round(shekels * 100);
}

export function agorotToShekels(agorot: number): number {
  return agorot / 100;
}

const weightFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export function formatWeight(kg: number): string {
  if (kg >= 1000) return t("{n} טון", { n: weightFormat.format(kg / 1000) });
  return t("{n} ק״ג", { n: weightFormat.format(Math.round(kg)) });
}
