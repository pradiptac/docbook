import type { MessageKey } from "@docbook/i18n";

/**
 * The words around the price that a patient agrees to before paying the
 * coordination fee, in the order shown. Changed any of them, in any language?
 * Raise the version, as with the other texts: a test compares them. The amounts
 * and shares are saved on the fee itself.
 */
export { TOURISM_FEE_TEXT_VERSION } from "@docbook/i18n";

export const TOURISM_FEE_TEXT_KEYS = [
  "tourism.fee.textWhat",
  "tourism.fee.textChoice",
  "tourism.fee.refundTitle",
  "tourism.fee.stageNew",
  "tourism.fee.stagePlanning",
  "tourism.fee.stageConfirmed",
  "tourism.fee.textTeam",
  "tourism.fee.textClosed",
  "tourism.fee.agree",
] as const satisfies readonly MessageKey[];
