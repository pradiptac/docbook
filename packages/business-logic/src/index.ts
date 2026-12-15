/**
 * Domain services. Phase 2–7: authz through appointments.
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
export * from "./subscriptions/errors";
export * from "./subscriptions/feature-keys";
export * from "./subscriptions/service";
export * from "./appointments/service";
export * from "./appointments/time";
