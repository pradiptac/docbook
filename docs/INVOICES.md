# Invoices & tax PDFs

**Status:** Product extension track 5 (D-026) + IRN handoff (D-050).

## Behaviour

1. Payment capture creates an `invoice` with `invoice_line` rows.
2. Gross amount is tax-inclusive; GST is back-calculated.
3. `GET /api/v1/invoices/:id/pdf` renders a minimal PDF on first request and stores `pdfObjectKey`.
4. `POST /api/v1/invoices/:id/einvoice` requests an IRN via `EinvoiceProvider` (console default; HTTP when `EINVOICE_API_KEY` is set).
5. Patient UI: `/patient/invoices`.

## Config

See `docs/PAYMENTS.md` — `INVOICE_GST_RATE_BPS`, `INVOICE_GST_MODE`.

Seller block on PDF (env):

| Env | Purpose |
| --- | --- |
| `INVOICE_SELLER_NAME` | Legal / trade name |
| `INVOICE_SELLER_GSTIN` | GSTIN |
| `INVOICE_SELLER_ADDRESS` | Address line |
| `INVOICE_SELLER_EMAIL` / `INVOICE_SELLER_PHONE` | Contact |
| `EINVOICE_API_KEY` | Optional live GSP |
| `EINVOICE_API_BASE_URL` | GSP base URL (default placeholder) |

## Out of scope

- Full NIC e-invoice portal / bulk filing UI
- Multi-item carts
- Credit notes (refunds stay on `refund` records)
