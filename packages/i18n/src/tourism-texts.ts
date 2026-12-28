/**
 * Versions of the medical tourism words a patient agrees to. They stand beside
 * the words because the web and the app each send the version of the words they
 * show, and the server refuses any other. Changed the words, in any language?
 * Raise the version: the key lists and the tests are in
 * packages/business-logic/src/tourism (consent-text, request-text, partner-text,
 * fee-text).
 */
export const TOURISM_CONSENT_TEXT_VERSION = "1";
export const TOURISM_REQUEST_TEXT_VERSION = "1";
export const TOURISM_PARTNER_TEXT_VERSION = "1";
/** The words before a chosen partner gets the patient's phone number. */
export const TOURISM_PHONE_TEXT_VERSION = "1";
/** The words before a patient pays the coordination fee. */
export const TOURISM_FEE_TEXT_VERSION = "1";
