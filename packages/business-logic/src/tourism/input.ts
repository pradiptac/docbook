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
