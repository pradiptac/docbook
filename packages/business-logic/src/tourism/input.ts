import { AuthorizationError } from "../authz/permissions";

export function tourismInvalid(message: string): never {
  throw new AuthorizationError("VALIDATION_ERROR", message, 400);
}

/** Trimmed text, or null when empty. Too long is refused, never cut. */
export function readTourismText(
  value: unknown,
  label: string,
  max: number,
): string | null {
  if (value == null) return null;
  if (typeof value !== "string") return tourismInvalid(`Check ${label}.`);
  const v = value.trim();
  if (v.length > max) {
    return tourismInvalid(`Keep ${label} under ${max} characters.`);
  }
  return v || null;
}

/** International number in E.164, spaces and dashes allowed. Not verified. */
export function readContactPhone(value: unknown): string | null {
  const text = readTourismText(value, "the phone number", 40);
  if (!text) return null;
  const v = text.replace(/[\s().-]/g, "").replace(/^00/, "+");
  if (!/^\+[1-9]\d{6,14}$/.test(v)) {
    return tourismInvalid(
      "Enter the phone number with its country code, for example +971 50 123 4567.",
    );
  }
  return v;
}

/** Not verified. */
export function readContactEmail(value: unknown): string | null {
  const v = readTourismText(value, "the email address", 254);
  if (v && !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v)) {
    return tourismInvalid("Enter a valid email address.");
  }
  return v;
}
