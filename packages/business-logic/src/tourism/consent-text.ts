import type { MessageKey } from "@docbook/i18n";

/**
 * The words a patient agrees to when they share records, in the order shown.
 * Changed any of them, in any language? Raise the version: saved consents name
 * the version the patient saw, and a test compares the words with it.
 */
export { TOURISM_CONSENT_TEXT_VERSION } from "@docbook/i18n";

export const TOURISM_CONSENT_TEXT_KEYS = [
  "tourism.consent.textDoctor",
  "tourism.consent.textClinic",
  "tourism.consent.textRecords",
  "tourism.consent.textPurpose",
  "tourism.consent.textUntil",
  "tourism.consent.textStop",
  "tourism.consent.agree",
] as const satisfies readonly MessageKey[];
