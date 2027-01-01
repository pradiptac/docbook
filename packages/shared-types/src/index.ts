/** Shared domain types. Keep free of runtime deps. */

export type UserRole =
  | "PATIENT"
  | "DOCTOR"
  | "CLINIC_OWNER"
  | "CLINIC_STAFF"
  | "SUPER_ADMIN"
  | "DOCTOR_ASSISTANT"
  | "TOURISM_COORDINATOR"
  | "TOURISM_PARTNER";

export const USER_ROLES = [
  "PATIENT",
  "DOCTOR",
  "CLINIC_OWNER",
  "CLINIC_STAFF",
  "SUPER_ADMIN",
  "DOCTOR_ASSISTANT",
  "TOURISM_COORDINATOR",
  "TOURISM_PARTNER",
] as const satisfies readonly UserRole[];

export type VerificationStatus =
  | "DRAFT"
  | "PENDING"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export type ApiErrorBody = {
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

export type HealthStatus = {
  status: "ok" | "degraded";
  service: "docbook";
  database: "up" | "down" | "unknown";
  timestamp: string;
};

export type MeResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    phone: string | null;
    /** Proven by a code sent to it. */
    phoneVerified: boolean;
    /** True when `email` is a stand-in we made for a mobile sign-in, not a real address. */
    emailIsPlaceholder: boolean;
    /** A doctor's profile photo, else the person's own. May be a path on this site. */
    image: string | null;
    /** The person has a photo of their own on the account. */
    hasOwnPhoto: boolean;
    preferredLocale: string | null;
  };
  roles: UserRole[];
  patientProfileId: string | null;
  doctorProfileId: string | null;
  clinicMemberships: Array<{
    clinicId: string;
    role: "OWNER" | "STAFF";
  }>;
};
export * from "./seasonal-templates";
