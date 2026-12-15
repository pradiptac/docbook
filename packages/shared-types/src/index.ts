/** Shared domain types. Expand in later phases — keep free of runtime deps. */

export type UserRole =
  | "PATIENT"
  | "DOCTOR"
  | "CLINIC_OWNER"
  | "CLINIC_STAFF"
  | "SUPER_ADMIN";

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
