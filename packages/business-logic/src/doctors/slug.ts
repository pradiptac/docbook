/** Portal route segments that must never become a public doctor slug. */
export const RESERVED_DOCTOR_SLUGS = new Set([
  "settings",
  "appointments",
  "recall",
  "slots",
  "year",
  "opinions",
  "programs",
  "referrals",
  "prep",
  "quick-replies",
  "procedures",
  "exercises",
  "diet",
  "events",
  "handouts",
  "tips",
  "challenges",
  "outcomes",
  "thank-you-notes",
  "report-reviews",
  "shared-records",
  "travel-requests",
  "week",
  "analytics",
  "api-keys",
  "oauth-clients",
  "webhooks",
  "subscription",
  "associations",
  "prescriptions",
  "schedule-exceptions",
  "queue",
  "register",
]);

export function slugifyDoctorName(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!base || RESERVED_DOCTOR_SLUGS.has(base)) return "doctor";
  return base;
}

export function withSlugSuffix(base: string, suffix: string): string {
  return `${base}-${suffix}`.slice(0, 80);
}
