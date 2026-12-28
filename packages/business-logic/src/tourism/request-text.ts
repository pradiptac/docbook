import type { MessageKey } from "@docbook/i18n";

/**
 * The words a patient agrees to before a request goes to a doctor, clinic or
 * lab, in the order shown. Changed any of them, in any language? Raise the
 * version, as with the record sharing text: a test compares them.
 */
export { TOURISM_REQUEST_TEXT_VERSION } from "@docbook/i18n";

export const TOURISM_REQUEST_TEXT_KEYS = [
  "tourism.req.textDoctor",
  "tourism.req.textClinic",
  "tourism.req.textOnly",
  "tourism.req.textNot",
  "tourism.req.textUntil",
  "tourism.req.textStop",
  "tourism.req.agree",
] as const satisfies readonly MessageKey[];
