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
 * Display metadata for every status enum value the UI renders (appointment,
 * payment, verification, association, subscription, invitation). Keys are the
 * Prisma enum values; enums that share a value share one entry.
 */
export const STATUS = {
  // Appointment
  HELD: { label: "Held", tone: "muted" },
  PENDING_CONFIRMATION: { label: "Awaiting confirmation", tone: "warning" },
  CONFIRMED: { label: "Confirmed", tone: "brand" },
  CHECKED_IN: { label: "Checked in", tone: "info" },
  IN_CONSULTATION: { label: "In consultation", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  NO_SHOW: { label: "No-show", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
  EXPIRED: { label: "Expired", tone: "muted" },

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
  ACCEPTED: { label: "Accepted", tone: "success" },
  ENDED: { label: "Ended", tone: "muted" },
  REVOKED: { label: "Revoked", tone: "muted" },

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

/** Falls back to a humanized neutral badge for unknown values. */
export function getStatusMeta(value: string): StatusMeta {
  if (isStatusKey(value)) return STATUS[value];
  const label = value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
  return { label, tone: "neutral" };
}
