# Payments & Razorpay

**Status:** Phase 9 implemented (provider abstraction + sandbox).

## Principles

1. Never store card data.
2. Never trust client-side payment success for activation.
3. Webhook signature verification on the **raw** request body.
4. Unique `(provider, eventId)` on `webhook_event` — retries are idempotent.
5. Appointment status ≠ payment status.
6. If payment captures after a hold expires/cancels → **refund**, do not double-book.

## Provider selection

| Env | Behaviour |
| --- | --- |
| `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` + `RAZORPAY_WEBHOOK_SECRET` | Live/test Razorpay API |
| Missing keys | **Sandbox** provider (local/CI). Webhook HMAC uses `RAZORPAY_WEBHOOK_SECRET` or `PAYMENT_WEBHOOK_SECRET` (default `sandbox_whsec`). |

## Tables

- `payment` — order/payment refs, purpose (`APPOINTMENT` \| `SUBSCRIPTION`), idempotency key
- `invoice` — immutable plan snapshot for subscription invoices
- `refund` — refund attempts + provider refund id
- `webhook_event` — signature result + processing status

## APIs

- `POST /api/v1/payments/appointments/checkout`
- `POST /api/v1/payments/subscriptions/checkout`
- `GET /api/v1/payments/:id`
- `POST /api/v1/payments/:id/refund`
- `POST /api/v1/payments/razorpay/webhook` — header `x-razorpay-signature`
- `POST /api/v1/payments/:id/simulate-capture` — sandbox only

## Production checklist

1. Set Razorpay key id/secret + webhook secret in the secret manager.
2. Point Razorpay dashboard webhook to `/api/v1/payments/razorpay/webhook`.
3. Subscribe to at least `payment.captured` (and optionally `payment.failed`).
4. Disable or protect `simulate-capture` in production (auto-rejected when Razorpay keys are set).
5. Confirm GST/tax invoice fields with finance before going live (MVP stores amount + optional plan snapshot only).
