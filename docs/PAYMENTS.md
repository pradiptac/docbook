# Payments & Razorpay

**Status:** Phase 9 implemented (provider abstraction + sandbox).

## Principles

1. Never store card data.
2. Never trust client-side payment success for activation.
3. Webhook signature verification on the **raw** request body (**before** any `webhook_event` insert — D-046).
4. Unique `(provider, eventId)` on `webhook_event` — retries are idempotent. Event id must be stable (`payload.id` or `x-razorpay-event-id`); no `anon_*` fallbacks.
5. Appointment status ≠ payment status.
6. If payment captures after a hold expires/cancels → **refund**, do not double-book.

## Provider selection

| Env | Behaviour |
| --- | --- |
| `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` + `RAZORPAY_WEBHOOK_SECRET` | Live/test Razorpay API |
| Missing keys | **Sandbox** provider (local/CI). Webhook HMAC uses `RAZORPAY_WEBHOOK_SECRET` or `PAYMENT_WEBHOOK_SECRET` (default `sandbox_whsec`). |

## Tables

- `payment` — order/payment refs, purpose (`APPOINTMENT` \| `SUBSCRIPTION`), idempotency key
- `invoice` — amount, tax, optional plan snapshot, `pdfObjectKey`
- `invoice_line` — LINE_ITEM + CGST/SGST or IGST (D-026)
- `refund` — refund attempts + provider refund id
- `webhook_event` — only written after a valid signature; processing status ledger

## APIs

- `POST /api/v1/payments/appointments/checkout`
- `POST /api/v1/payments/subscriptions/checkout`
- `GET /api/v1/payments/:id`
- `POST /api/v1/payments/:id/refund`
- `POST /api/v1/payments/razorpay/webhook` — header `x-razorpay-signature` (partner configure notes: `docs/INTEGRATIONS.md` §6)
- `POST /api/v1/payments/:id/simulate-capture` — sandbox only
- `GET /api/v1/invoices`, `GET /api/v1/invoices/:id`, `GET /api/v1/invoices/:id/pdf`

## Tax / PDF (D-026)

| Env | Default | Meaning |
| --- | --- | --- |
| `INVOICE_GST_RATE_BPS` | `1800` | GST rate in basis points (18%) |
| `INVOICE_GST_MODE` | `cgst_sgst` | `cgst_sgst` · `igst` · `none` |

Gross payment amounts are treated as tax-inclusive. PDF is rendered on first download and cached in the object store.

## Production checklist

1. Set Razorpay key id/secret + webhook secret in the secret manager.
2. Point Razorpay dashboard webhook to `/api/v1/payments/razorpay/webhook`.
3. Subscribe to at least `payment.captured`, `refund.processed` and `refund.failed` (and optionally `payment.failed`). Without the refund events, a refund that fails later at Razorpay is not noticed here.
4. Disable or protect `simulate-capture` in production (auto-rejected when Razorpay keys are set).
5. Confirm GST rate/mode and seller legal details with finance before going live. IRN handoff: `POST /api/v1/invoices/:id/einvoice` (D-050).
