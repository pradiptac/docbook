export const QUEUE_HOLD_EXPIRY = "hold-expiry";
export const QUEUE_EMAIL_RETRY = "email-retry";
export const QUEUE_WEBHOOK_DELIVERY = "webhook-delivery";
/** Periodic reminders, follow-up nudges and digests. */
export const QUEUE_ENGAGEMENT = "engagement-sweep";

export type EngagementJob = { type: "sweep" };

export type HoldExpiryJob =
  | { type: "sweep" }
  | { type: "expire-one"; appointmentId: string };

export type EmailRetryJob = {
  kind: "confirmed" | "cancelled";
  appointmentId: string;
  reason?: string | null;
};

export type WebhookDeliveryJob = {
  deliveryDbId: string;
  /** Set on a manual replay so it gets a fresh job id (a fixed id would be a no-op). */
  replayAt?: number;
};
