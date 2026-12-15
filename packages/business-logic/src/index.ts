/**
 * Domain services. Phase 2–5: authz, doctors, clinics, associations.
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
export { slugifyDoctorName } from "./doctors/slug";
export * from "./clinics/service";
export { slugifyClinicName } from "./clinics/slug";
export * from "./associations/service";
