import { STATIC_SIBLINGS } from "@docbook/business-logic/route-exists";

/** Sections whose addresses are public, readable names (profiles, places, articles). */
const LOWERCASE_SECTIONS = new Set([
  "doctor", "clinic", "doctors", "india", "cities", "specialities", "pages", "questions", "health",
  "lab-tests", "test-guide", "health-checkups", "find-by-problem", "search", "book", "for-doctors", "for-clinics", "for-travel-partners",
  "how-it-works", "newsletter", "events",
]);

/**
 * Only public pages are lowercased. Signed-in pages (portals, patient files,
 * payment and video links) carry case-sensitive ids, which must stay as typed.
 */
export function isPublicLowercasePath(pathname: string): boolean {
  const [first, second] = pathname.split("/").filter(Boolean);
  if (!first || !LOWERCASE_SECTIONS.has(first.toLowerCase())) return false;
  // `/doctor/patients/…`, `/clinic/staff/…`, `/book/confirmed/…`: portal or private pages.
  if (second && STATIC_SIBLINGS[first.toLowerCase()]?.includes(second.toLowerCase())) return false;
  return true;
}
