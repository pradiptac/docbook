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
] as const;

export type DoctorFeatureKey = (typeof DOCTOR_FEATURE_KEYS)[number];
export type ClinicFeatureKey = (typeof CLINIC_FEATURE_KEYS)[number];
export type FeatureKey = DoctorFeatureKey | ClinicFeatureKey;

export type SubscriptionOwner =
  | { kind: "doctor"; doctorProfileId: string }
  | { kind: "clinic"; clinicId: string };
