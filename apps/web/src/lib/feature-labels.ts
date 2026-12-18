import { humanizeEnum } from "./status";

const FEATURE_LABELS: Record<string, string> = {
  public_profile: "Public profile",
  online_booking: "Online booking",
  max_locations: "Practice locations",
  max_clinic_associations: "Clinic associations",
  max_monthly_bookings: "Bookings this month",
  advanced_analytics: "Advanced analytics",
  data_export: "Data export",
  priority_support: "Priority support",
  sms_reminders: "SMS reminders",
  telemedicine: "Telemedicine",
  partner_api: "Partner API",
  max_api_requests_monthly: "API requests this month",
  visit_notes: "Visit notes",
  custom_branding: "Custom branding",
  max_branches: "Branches",
  max_doctors: "Doctors",
  max_staff: "Staff seats",
  clinic_sso: "Clinic SSO",
};

/** Human label for a subscription entitlement `featureKey`. */
export function featureLabel(featureKey: string): string {
  return (
    FEATURE_LABELS[featureKey] ?? humanizeEnum(featureKey.replace(/^max_/, ""))
  );
}
