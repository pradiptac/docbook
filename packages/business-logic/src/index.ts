/**
 * Domain services live here (authz helpers, entitlements, booking, …).
 * Phase 1: shell only — no product logic yet.
 */

export const DOMAIN_MODULES = [
  "authentication",
  "patients",
  "doctors",
  "clinics",
  "associations",
  "availability",
  "appointments",
  "payments",
  "subscriptions",
  "notifications",
  "reviews",
  "administration",
  "audit",
] as const;

export type DomainModule = (typeof DOMAIN_MODULES)[number];
