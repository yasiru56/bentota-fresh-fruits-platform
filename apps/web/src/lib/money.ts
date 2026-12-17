import type { Rupees } from "@/data/types";

const lkr = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 });

/** "LKR 1,650". Money is always whole rupees (plan v3 §12.3). */
export function formatLKR(amount: Rupees): string {
  if (!Number.isInteger(amount)) {
    throw new Error(`Money must be whole rupees, got ${amount}`);
  }
  return `LKR ${lkr.format(amount)}`;
}
