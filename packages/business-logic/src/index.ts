/**
 * Domain services. Phase 2–10: authz through admin panel.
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
  "invoices",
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
export * from "./users/account-identity";
export * from "./users/locale";
export * from "./security/rate-limit";
export * from "./storage/object-store";
export * from "./storage/images";
export * from "./storage/record-store";
export * from "./doctors/service";
export * from "./doctors/places";
export { slugifyDoctorName } from "./doctors/slug";
export * from "./doctors/promo-templates";
export * from "./doctors/promote";
export * from "./clinics/permissions";
export * from "./clinics/inventory";
export * from "./clinics/lab";
export * from "./clinics/opd-counters";
export * from "./clinics/domains";
export * from "./clinics/promo-templates";
export * from "./privacy/service";
export * from "./privacy/admin";
export { ERASURE_BLOCKERS } from "./privacy/blockers";
export * from "./schedules/service";
export * from "./notifications/whatsapp-inbound";
export * from "./webhooks/sla";
export * from "./otel/hooks";
export * from "./clinics/service";
export { slugifyClinicName } from "./clinics/slug";
export * from "./associations/service";
export * from "./associations/candidates";
export * from "./subscriptions/errors";
export * from "./subscriptions/feature-keys";
export * from "./subscriptions/service";
export * from "./appointments/service";
export * from "./appointments/queue";
export * from "./appointments/on-behalf";
export * from "./appointments/time";
export * from "./appointments/changes";
export * from "./appointments/home-visit";
export * from "./appointments/confirmation";
export * from "./discovery/service";
export * from "./discovery/suggest";
export * from "./discovery/nearest-city";
export * from "./discovery/booking-contexts";
export * from "./discovery/home-showcase";
export * from "./discovery/health-concerns";
export * from "./discovery/directory";
export * from "./discovery/trust-counters";
export * from "./discovery/city-speciality";
export * from "./doctors/profile-extras";
export * from "./doctors/home-visits";
export * from "./doctors/assistants";
export * from "./patients/family";
export * from "./payments/provider";
export * from "./payments/service";
export * from "./payments/settlements";
export * from "./administration/service";
export * from "./administration/jobs";
export * from "./administration/search";
export * from "./administration/doctors";
export * from "./administration/clinics";
export * from "./administration/demo-data";
export * from "./administration/job-alerts";
export * from "./administration/backups";
export * from "./administration/errors";
export * from "./administration/site-alerts";
export * from "./analytics/csv";
export * from "./notifications/provider";
export * from "./notifications/push-provider";
export * from "./notifications/push";
export * from "./notifications/sms-provider";
export * from "./notifications/sms";
export * from "./notifications/service";
export * from "./notifications/templates";
export * from "./devices/service";
export * from "./cms/service";
export * from "./landing/service";
export * from "./abdm/provider";
export * from "./abdm/service";
export * from "./abdm/care-context";
export * from "./assistant/parse";
export * from "./assistant/llm";
export * from "./assistant/service";
export * from "./analytics/service";
export * from "./analytics/traffic";
export * from "./analytics/admin-digest";
export * from "./seo/config";
export * from "./seo/health";
export * from "./dlt/provider";
export * from "./dlt/service";
export * from "./telemedicine/provider";
export * from "./telemedicine/service";
export * from "./prescriptions/service";
export * from "./prescriptions/esign";
export * from "./prescriptions/dose-chart";
export * from "./prescriptions/pdf";
export * from "./prescriptions/signature";
export * from "./prescriptions/medicines";
export * from "./prescriptions/intake";
export * from "./prescriptions/safety";
export * from "./prescriptions/fhir";
export * from "./prescriptions/reports";
export * from "./reviews/service";
export * from "./waitlist/service";
export * from "./lobby/service";
export * from "./api-keys/service";
export * from "./oauth/service";
export * from "./webhooks/crypto";
export * from "./webhooks/service";
export * from "./abdm/callbacks";
export * from "./sandbox/service";
export * from "./clinics/staff";
export * from "./auth/phone-otp";
export * from "./clinical/visit-notes";
export * from "./clinical/care-vitals";
export * from "./payments/platform-fee";
export * from "./notifications/reminders";
export * from "./invoices/tax";
export * from "./invoices/pdf";
export * from "./invoices/seller";
export * from "./invoices/service";
export * from "./invoices/einvoice";
export * from "./settings/service";
export * from "./settings/integration-keys";
export * from "./settings/branding";
export * from "./settings/analytics";
export * from "./settings/site-options";
export * from "./settings/join-pages";
export * from "./settings/openai";
export * from "./media/profile-images";
export * from "./cms/images";
export * from "./cms/page-builder-service";
export * from "./cms/page-builder-extras";
export * from "./cms/page-builder-insights";
export * from "./cms/page-builder";
export * from "./profiles/public-slug";
export * from "./engagement";
export * from "./engagement/profile-strength";
export * from "./instant-consult";
export * from "./offers";
export * from "./community";
export * from "./labs";
export * from "./test-guide";
export * from "./reach";
export * from "./embed";
export * from "./wellness";
export * from "./security/field-crypto";
export * from "./insurance/policy";
export * from "./insurance/service";
export * from "./refills/refills";
export * from "./timeline/family-timeline";
export * from "./timeline/share-links";
export * from "./discovery/symptom-check";
export * from "./discovery/symptom-check-service";
export * from "./notifications/whatsapp-assistant";
export { overlappingSlots, clashMessage, assertNoHoursClash, type HoursClash } from "./schedules/clashes";
export * from "./engagement/recall";
export * from "./prescriptions/certificates";
export * from "./engagement/lab-values";
export * from "./engagement/programs";
export * from "./engagement/family-due";
export * from "./engagement/activity";
export * from "./engagement/activity-doctor";
export * from "./engagement/phone-sync";
export * from "./engagement/referrals";
export * from "./engagement/previsit";
export * from "./engagement/weekly";
export * from "./engagement/recall-campaigns";
export * from "./engagement/no-show";
export * from "./engagement/open-slots";
export * from "./engagement/care-points";
export * from "./engagement/year";
export * from "./engagement/report-reader";
export * from "./opinions/service";
export * from "./engagement/family-score";
export * from "./clinics/day-ops";
export * from "./tourism";
