/** Rupees for checkout lines: whole rupees, paise only when there are some. */
export function rupees(paise: number): string {
  const r = paise / 100;
  return `₹${r.toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export const COUPON_ERROR_KEYS = {
  COUPON_NOT_FOUND: "offers.errNotFound",
  COUPON_EXPIRED: "offers.errExpired",
  COUPON_NOT_STARTED: "offers.errNotStarted",
  COUPON_NOT_APPLICABLE: "offers.errNotApplicable",
  COUPON_LIMIT_REACHED: "offers.errLimit",
  COUPON_USER_LIMIT: "offers.errUserLimit",
  COUPON_FIRST_VISIT_ONLY: "offers.errFirstVisit",
  VALIDATION_ERROR: "offers.errNotFound",
} as const;
