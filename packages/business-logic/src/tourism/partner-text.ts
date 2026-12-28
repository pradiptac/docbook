import type { MessageKey } from "@docbook/i18n";

/**
 * The words a patient agrees to before a request goes to a travel partner, in
 * the order shown. Changed any of them, in any language? Raise the version, as
 * with the other texts: a test compares them.
 */
export { TOURISM_PARTNER_TEXT_VERSION } from "@docbook/i18n";

export const TOURISM_PARTNER_TEXT_KEYS = [
  "tourism.partner.textTo",
  "tourism.partner.textOnly",
  "tourism.partner.textNot",
  "tourism.partner.textUntil",
  "tourism.partner.textStop",
  "tourism.partner.addNeeds",
  "tourism.partner.agree",
] as const satisfies readonly MessageKey[];

/** The words before a chosen partner gets the patient's phone number. */
export { TOURISM_PHONE_TEXT_VERSION } from "@docbook/i18n";

export const TOURISM_PHONE_TEXT_KEYS = [
  "tourism.partner.phoneTo",
  "tourism.partner.phoneEnds",
  "tourism.partner.phoneStop",
  "tourism.partner.phoneAgree",
] as const satisfies readonly MessageKey[];
