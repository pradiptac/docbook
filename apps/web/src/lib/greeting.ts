import { formatDate } from "@/lib/format-ist";
/** Time-of-day greeting in Asia/Kolkata. */
export function dayGreeting(now = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      hour12: false,
    }).format(now),
  );
  // "en-IN" with hour12:false can render midnight as "24".
  const h = hour % 24;
  if (h < 5) return "Hello";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function todayLongLabel(now = new Date()): string {
  const weekday = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long" }).format(now);
  return `${weekday}, ${formatDate(now)}`;
}

/** Words that mark a placeholder account name ("DoctorX Admin", "Test User"). */
const PLACEHOLDER_NAME_WORDS = new Set([
  "admin",
  "administrator",
  "superadmin",
  "super",
  "root",
  "test",
  "user",
  "demo",
  "staff",
  "doctorx",
  "docbook",
]);

/**
 * First name to greet someone by, or null when the account name is a
 * placeholder (a role word or the platform's own name) rather than a person.
 */
export function greetingName(
  name: string | null | undefined,
  brandNames: Array<string | null | undefined> = [],
): string | null {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const blocked = new Set(PLACEHOLDER_NAME_WORDS);
  for (const brand of brandNames) {
    for (const w of (brand ?? "").toLowerCase().split(/\s+/)) if (w) blocked.add(w);
  }
  if (words.some((w) => blocked.has(w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")))) {
    return null;
  }
  return words[0] ?? null;
}

/** "Good morning, Asha" or just "Good morning" for a placeholder name. */
export function greetingFor(
  name: string | null | undefined,
  brandNames: Array<string | null | undefined> = [],
  now = new Date(),
): string {
  const first = greetingName(name, brandNames);
  return first ? `${dayGreeting(now)}, ${first}` : dayGreeting(now);
}
