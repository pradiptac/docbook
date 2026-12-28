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
    image: string | null;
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
