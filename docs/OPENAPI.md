# OpenAPI

**Status:** Product extension track 4 (D-025).  
**Partner use:** Discover paths via OpenAPI; behavioural recipes and webhook notes live in `docs/INTEGRATIONS.md` (D-042).

## Surfaces

| Surface | Path |
| --- | --- |
| OpenAPI 3.1 JSON | `GET /api/v1/openapi` |
| Interactive docs | `/api-docs` (Scalar) |
| Generator | `buildOpenApiDocument()` in `@docbook/validation` |

## Security schemes

`sessionCookie` and `bearerAuth` (`dbk_live_…` partner keys, D-043). Mobile still authenticates by injecting the session **Cookie** header via `@docbook/api-client`. API key create/list/revoke paths are session-only in the document.

The document covers core product + integrations paths; many admin/`me`/webhook routes exist in the app but are not yet listed — see `API_CONTRACT.md` and `INTEGRATIONS.md`.

## How it stays in sync

Request bodies and query params in the document are produced from the same Zod schemas route handlers call (`safeParse`). Response bodies are intentionally generic objects until shared response DTOs exist.

Transforms (e.g. ABHA number normalization) use Zod’s `io: "input"` JSON Schema mode so clients see the wire shape.

## Extending

1. Add or update a Zod schema in `packages/validation`.
2. Register it in `componentSchemas` and a `paths` entry in `openapi.ts`.
3. Keep `openapi.test.ts` asserting critical paths/components.
