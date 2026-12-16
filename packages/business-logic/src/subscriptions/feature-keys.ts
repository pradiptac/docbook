/** Stable feature keys — never check plan names in product code. */

export const DOCTOR_FEATURE_KEYS = [
  "public_profile",
  "online_booking",
  "max_locations",
  "max_clinic_associations",
  "max_monthly_bookings",
  "advanced_analytics",
  "data_export",
  "priority_support",
  "sms_reminders",
  "telemedicine",
  "partner_api",
  "max_api_requests_monthly",
  "visit_notes",
  "custom_branding",
] as const;

export const CLINIC_FEATURE_KEYS = [
  "max_branches",
  "max_doctors",
  "max_staff",
  "max_monthly_bookings",
  "custom_branding",
  "advanced_analytics",
  "data_export",
  "priority_support",
  "sms_reminders",
  "partner_api",
  "max_api_requests_monthly",
  "clinic_sso",
  "visit_notes",
] as const;

export type DoctorFeatureKey = (typeof DOCTOR_FEATURE_KEYS)[number];
export type ClinicFeatureKey = (typeof CLINIC_FEATURE_KEYS)[number];
export type FeatureKey = DoctorFeatureKey | ClinicFeatureKey;

export type SubscriptionOwner =
  | { kind: "doctor"; doctorProfileId: string }
  | { kind: "clinic"; clinicId: string };
