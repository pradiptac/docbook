export const QUEUE_HOLD_EXPIRY = "hold-expiry";
export const QUEUE_EMAIL_RETRY = "email-retry";
export const QUEUE_WEBHOOK_DELIVERY = "webhook-delivery";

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
};
