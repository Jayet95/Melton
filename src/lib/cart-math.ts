export type { FulfilmentMethod } from "@/types/delivery";

/** Orders heavier than this are best unloaded with a crane truck. */
export const CRANE_THRESHOLD_KG = 1000;

export interface CartLineInput {
  price: number;
  weightKg: number;
  qty: number;
}

export function needsCrane(weightKg: number): boolean {
  return weightKg > CRANE_THRESHOLD_KG;
}

/** Cart subtotal in agorot (VAT included), total weight and item count. Delivery is priced at checkout by zone. */
export function cartTotals(lines: CartLineInput[]) {
  let subtotal = 0;
  let weightKg = 0;
  let count = 0;
  for (const line of lines) {
    subtotal += line.price * line.qty;
    weightKg += line.weightKg * line.qty;
    count += line.qty;
  }
  return { subtotal: Math.round(subtotal), weightKg, count };
}
