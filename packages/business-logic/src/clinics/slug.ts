/** Portal route segments that must never become a public clinic slug. */
export const RESERVED_CLINIC_SLUGS = new Set([
  "settings",
  "tips",
  "travel-requests",
  "challenges",
  "appointments",
  "analytics",
  "api-keys",
  "oauth-clients",
  "webhooks",
  "subscription",
  "staff",
  "associations",
  "inventory",
  "lab-orders",
  "opd-counters",
  "prescriptions",
  "recall",
  "procedures",
  "events",
  "slots",
  "year",
  "attendance",
  "day-close", "home-plans",
  "register",
]);

export function slugifyClinicName(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!base || RESERVED_CLINIC_SLUGS.has(base)) return "clinic";
  return base;
}

export function withSlugSuffix(base: string, suffix: string): string {
  return `${base}-${suffix}`.slice(0, 80);
}
