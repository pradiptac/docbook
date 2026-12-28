/* Pure, no imports: settings/service.ts checks values with it before saving. */

/** Admin → Settings. All blank at first, and then nobody is asked to pay. */
export const TOURISM_FEE_KEYS = {
  /** Rupees, up to two decimals. */
  amount: "tourism.fee_amount",
  gstRate: "tourism.fee_gst_rate",
  gstIncluded: "tourism.fee_gst_included",
  refundNew: "tourism.fee_refund_new",
  refundPlanning: "tourism.fee_refund_planning",
  refundConfirmed: "tourism.fee_refund_confirmed",
} as const;

export const TOURISM_GST_RATES = ["0", "5", "12", "18", "28", "40"] as const;
export const TOURISM_FEE_MAX_RUPEES = 500_000;

/** A message for the admin, or null. Blank values never get here. */
export function validateTourismFeeSetting(
  key: string,
  v: string,
): string | null {
  if (key === TOURISM_FEE_KEYS.amount) {
    const n = Number(v);
    return /^\d+(\.\d{1,2})?$/.test(v) && n >= 1 && n <= TOURISM_FEE_MAX_RUPEES
      ? null
      : "Enter an amount in rupees from 1 to 5,00,000, like 2500 or 2500.50. Leave it blank to charge nothing.";
  }
  if (key === TOURISM_FEE_KEYS.gstRate) {
    return (TOURISM_GST_RATES as readonly string[]).includes(v)
      ? null
      : "Choose a GST rate from the list.";
  }
  if (key === TOURISM_FEE_KEYS.gstIncluded) {
    return v === "true" || v === "false" ? null : "Choose yes or no.";
  }
  return /^\d{1,3}$/.test(v) && Number(v) <= 100
    ? null
    : "Enter a whole number from 0 to 100 percent.";
}
