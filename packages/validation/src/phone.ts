import { z } from "zod";

/**
 * Normalize to the 10-digit Indian mobile local part.
 * Accepts +91 / 91 / 0 prefixes and common separators.
 */
export function indianMobileLocalDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  } else if (digits.length > 10 && digits.startsWith("91")) {
    digits = digits.slice(-10);
  }
  return digits;
}

/** True when `raw` is a valid Indian mobile (10 digits, starts with 6–9). */
export function isValidIndianMobile(raw: string): boolean {
  return /^[6-9]\d{9}$/.test(indianMobileLocalDigits(raw));
}

/** Format as +91XXXXXXXXXX when valid; otherwise null. */
export function toE164IndianMobile(raw: string): string | null {
  const local = indianMobileLocalDigits(raw);
  if (!/^[6-9]\d{9}$/.test(local)) return null;
  return `+91${local}`;
}

/**
 * Clamp user typing to at most 10 national digits (keeps optional leading +91/0
 * out of the stored national field when used with a +91 prefix UI).
 */
export function clampIndianMobileInput(raw: string): string {
  return indianMobileLocalDigits(raw).slice(0, 10);
}

export const INDIAN_MOBILE_MESSAGE =
  "Enter a valid 10-digit Indian mobile number (starts with 6–9).";

/** Required Indian mobile for OTP, register, contact phones, etc. */
export const phoneNumberSchema = z
  .string()
  .trim()
  .refine(isValidIndianMobile, { message: INDIAN_MOBILE_MESSAGE });

/**
 * Optional phone: empty string / null are treated as omitted so optional
 * fields do not fail when left blank.
 */
export const optionalPhoneSchema = z.preprocess(
  (value) => {
    if (value == null) return undefined;
    if (typeof value === "string" && value.trim() === "") return undefined;
    return value;
  },
  phoneNumberSchema.optional(),
);
