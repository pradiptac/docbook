# Invoices & tax PDFs

**Status:** Product extension track 5 (D-026).

## Behaviour

1. Payment capture creates an `invoice` with `invoice_line` rows.
2. Gross amount is tax-inclusive; GST is back-calculated.
3. `GET /api/v1/invoices/:id/pdf` renders a minimal PDF on first request and stores `pdfObjectKey`.
4. Patient UI: `/patient/invoices`.

## Config

See `docs/PAYMENTS.md` — `INVOICE_GST_RATE_BPS`, `INVOICE_GST_MODE`.

## Out of scope

- GST e-invoice / IRN
- Multi-item carts
- Credit notes (refunds stay on `refund` records)
