# OpenAPI

**Status:** Product extension track 4 (D-025) + partner completeness (D-045) + platform finish (D-048–D-051, doc version **1.2.0**).  
**Partner use:** Discover paths via OpenAPI; behavioural recipes and webhook notes live in `docs/INTEGRATIONS.md`.

## Surfaces

| Surface | Path |
| --- | --- |
| OpenAPI 3.1 JSON | `GET /api/v1/openapi` |
| Interactive docs | `/api-docs` (Scalar) |
| Generator | `buildOpenApiDocument()` in `@docbook/validation` |

## Security schemes

`sessionCookie`, `bearerAuth` (`dbk_live_…` / `dbk_at_…`), and `oauth2ClientCredentials` (D-048). Mobile still authenticates by injecting the session **Cookie** header via `@docbook/api-client`. API key / OAuth client / webhook management paths are session-only in the document.

## What 1.2.0 adds (D-048–D-051)

- OAuth token + oauth-client paths; `oauth2ClientCredentials` scheme
- ABDM inbound callback path; invoice e-invoice path; sandbox webhook catcher

## What 1.1.0 adds (D-045)

- **Response component schemas** for partner codegen: `HealthResponse`, `MeResponse`, `AvailabilityResponse`, `ApiKeyCreated`, `WebhookEndpointCreated`, `WebhookDeliverySummary`, `PaymentSummary`, `LobbyResponse`, `PartnerEventPayload`, `ErrorEnvelope`, and related types.
- **Documented paths** expanded to cover auth/`me`, catalog (`specialities`, `plans`), public doctor/clinic slug + booking contexts + clinic reviews, public lobby, waitlist, Razorpay inbound webhook, payment get, ABDM care-contexts/consents, and webhook CRUD/test/deliveries.
- Admin-only CMS/jobs/verification routes stay out of the partner OpenAPI surface (see `API_CONTRACT.md`).

## How it stays in sync

Request bodies and query params are produced from the same Zod schemas route handlers call (`safeParse`). Core partner responses now have Zod-backed component schemas; remaining handlers may still return richer DTOs than the documented summary shapes.

Transforms (e.g. ABHA number normalization) use Zod’s `io: "input"` JSON Schema mode so clients see the wire shape.

## Extending

1. Add or update a Zod schema in `packages/validation`.
2. Register it in `componentSchemas` and a `paths` entry in `openapi.ts`.
3. Prefer `refResponse(...)` for documented response DTOs.
4. Keep `openapi.test.ts` asserting critical paths/components and bump `info.version` on breaking partner contract changes.
