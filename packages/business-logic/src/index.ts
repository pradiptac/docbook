/**
 * Domain services. Phase 2: authz + user provisioning. Phase 3: doctors.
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

export * from "./authz/permissions";
export * from "./users/provision";
export * from "./users/me";
export * from "./security/rate-limit";
export * from "./storage/object-store";
export * from "./doctors/service";
export * from "./doctors/slug";
