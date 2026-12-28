import { formatDate, formatDateTime } from "@/lib/format-ist";
/** Subset of Badge tones; kept here so lib code doesn't import components. */
export type StatusTone =
  | "neutral"
  | "brand"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "muted";

export type StatusMeta = {
  label: string;
  tone: StatusTone;
};

/**
 * Display metadata for status enums the UI renders. Keys are Prisma / domain
 * enum values; shared names share one entry. Tones follow the Astryx redesign
 * map (brand ≈ teal accent; purple maps to info until a purple badge tone lands).
 */
export const STATUS = {
  // Appointment
  HELD: { label: "Held", tone: "muted" },
  BOOKED: { label: "Booked", tone: "info" },
  PENDING_CONFIRMATION: { label: "Awaiting confirmation", tone: "warning" },
  CONFIRMED: { label: "Confirmed", tone: "info" },
  CHECKED_IN: { label: "Checked in", tone: "brand" },
  IN_CONSULTATION: { label: "In consultation", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  NO_SHOW: { label: "No show", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  EXPIRED: { label: "Expired", tone: "neutral" },

  // Tickets / support
  OPEN: { label: "Open", tone: "warning" },
  IN_PROGRESS: { label: "In progress", tone: "info" },
  RESOLVED: { label: "Resolved", tone: "success" },
  CLOSED: { label: "Closed", tone: "neutral" },
  SUBMITTED: { label: "Submitted", tone: "info" },

  // Payment / refund
  NOT_REQUIRED: { label: "Not required", tone: "muted" },
  CREATED: { label: "Created", tone: "neutral" },
  PENDING: { label: "Pending", tone: "warning" },
  PAID: { label: "Paid", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  REFUND_PENDING: { label: "Refund pending", tone: "warning" },
  PARTIALLY_REFUNDED: { label: "Partially refunded", tone: "info" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
  PROCESSED: { label: "Processed", tone: "success" },

  // Verification
  DRAFT: { label: "Draft", tone: "muted" },
  UNDER_REVIEW: { label: "Under review", tone: "info" },
  APPROVED: { label: "Approved", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
  SUSPENDED: { label: "Suspended", tone: "danger" },

  // Association / invitation
  INVITED: { label: "Invited", tone: "info" },
  REQUESTED: { label: "Requested", tone: "warning" },
  ACTIVE: { label: "Active", tone: "success" },
  INACTIVE: { label: "Inactive", tone: "muted" },
  ACCEPTED: { label: "Accepted", tone: "success" },
  ENDED: { label: "Ended", tone: "muted" },
  REVOKED: { label: "Revoked", tone: "muted" },
  VISITING: { label: "Visiting", tone: "info" },

  // ABDM care contexts / consent
  LINKED: { label: "Linked", tone: "success" },
  GRANTED: { label: "Granted", tone: "success" },
  DENIED: { label: "Denied", tone: "muted" },

  // Roles / clinic membership
  PATIENT: { label: "Patient", tone: "muted" },
  DOCTOR: { label: "Doctor", tone: "brand" },
  CLINIC_OWNER: { label: "Clinic owner", tone: "info" },
  CLINIC_STAFF: { label: "Clinic staff", tone: "info" },
  DOCTOR_ASSISTANT: { label: "Doctor's assistant", tone: "info" },
  TOURISM_COORDINATOR: { label: "Medical tourism coordinator", tone: "info" },
  TOURISM_PARTNER: { label: "Travel partner", tone: "info" },
  SUPER_ADMIN: { label: "Super admin", tone: "danger" },
  OWNER: { label: "Owner", tone: "info" },
  STAFF: { label: "Staff", tone: "muted" },
  SELF: { label: "Self", tone: "muted" },
  PARENT: { label: "Parent", tone: "muted" },
  SPOUSE: { label: "Spouse", tone: "muted" },
  CHILD: { label: "Child", tone: "muted" },
  OTHER: { label: "Other", tone: "muted" },

  // Subscription
  TRIALING: { label: "Trial", tone: "brand" },
  PAST_DUE: { label: "Past due", tone: "danger" },

  // Invoice
  ISSUED: { label: "Issued", tone: "success" },
  VOID: { label: "Void", tone: "muted" },
} as const satisfies Record<string, StatusMeta>;

export type StatusKey = keyof typeof STATUS;

export function isStatusKey(value: string): value is StatusKey {
  return Object.prototype.hasOwnProperty.call(STATUS, value);
}

/** `IN_CONSULTATION` / `max_staff` → "In consultation" / "Max staff". */
export function humanizeEnum(value: string): string {
  return value
    .toLowerCase()
    .replace(/[_.-]+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

/** Falls back to a humanized neutral badge for unknown values. */
export function getStatusMeta(value: string): StatusMeta {
  if (isStatusKey(value)) return STATUS[value];
  return { label: humanizeEnum(value), tone: "neutral" };
}

const IST = "Asia/Kolkata";

type Formatter = { format(d: Date): string };

const dateTimeFmt: Formatter = { format: (d) => formatDateTime(d) };

const dateFmt: Formatter = { format: (d) => formatDate(d) };

const timeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST,
  hour: "numeric",
  minute: "2-digit",
});

type DateInput = Date | string | number | null | undefined;

function format(fmt: Formatter, value: DateInput): string {
  if (value == null) return "—";
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : fmt.format(d);
}

/** e.g. "18/12/2026, 4:30 pm" (IST). */
export function fmtDateTime(value: DateInput): string {
  return format(dateTimeFmt, value);
}

/** e.g. "18/12/2026" (IST). */
export function fmtDate(value: DateInput): string {
  return format(dateFmt, value);
}

/** e.g. "4:30 pm" (IST). */
export function fmtTime(value: DateInput): string {
  return format(timeFmt, value);
}

/** `max_monthly_bookings` → "Monthly bookings" */
export function humanizeMeterKey(key: string): string {
  return key
    .replace(/^max_/i, "")
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}
