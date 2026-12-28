# DoctorX Integrations Guide

**Audience:** HIS/EMR vendors, clinic software, channel partners, and internal platform teams integrating with DoctorX.  
**API base:** `{APP_ORIGIN}/api/v1`  
**Live contract:** `GET {APP_ORIGIN}/api/v1/openapi` · Interactive UI: `{APP_ORIGIN}/api-docs`  
**Decision:** D-042

This document describes **what you can integrate today**, **how auth and webhooks work**, and the **roadmap** for a full partner API + outbound webhook platform.

---

## 1. Integration model (today)

DoctorX is a modular monolith. All product surfaces share one versioned REST API under `/api/v1`.

| Consumer | How it integrates |
| --- | --- |
| DoctorX Web (Next.js) | Same-origin session cookies (Better Auth) |
| DoctorX Mobile (Expo) | Better Auth Expo + cookie injection into `@docbook/api-client` |
| Payment provider (Razorpay) | **Inbound** signed webhook |
| External HIS / partners | Same `/api/v1` with **session**, **Bearer API key** (`dbk_live_…`, D-043), or **OAuth access token** (`dbk_at_…`, D-048). Outbound signed webhooks (D-044). |

There is **no separate partner gateway**. Partners should treat `/api/v1` + OpenAPI as the contract of record.

---

## 2. Discover the API

### OpenAPI 3.1

```http
GET /api/v1/openapi
Accept: application/json
```

- Generated from Zod request schemas (`packages/validation` → `buildOpenApiDocument()`).
- Interactive explorer: `/api-docs` (Scalar).
- Request bodies/query params track route validators; many responses are still loosely typed objects — prefer this guide + `docs/API_CONTRACT.md` for behaviour.

### Typed client (optional)

Internal package `@docbook/api-client` wraps common paths for the Expo app. Partners may generate their own client from OpenAPI.

---

## 3. Authentication & authorisation

### Session auth

1. Register / login via:
   - `POST /api/v1/auth/register`
   - `POST /api/v1/auth/login`
   - Better Auth handler: `/api/auth/[...all]`
2. Session cookie (`better-auth.session_token`) is set; subsequent `/api/v1/*` calls must include cookies (`credentials: include` on web).
3. Expo / native clients inject the same session via the `Cookie` header (`@docbook/api-client` + Better Auth Expo).
4. Roles are **server-resolved** from `user_role`. Never send roles in the body to escalate.

Logout: `POST /api/v1/auth/logout`.  
Current principal: `GET /api/v1/me`.

### Rate limits (D-047)

| Layer | Default | Scope | Notes |
| --- | --- | --- |
| Login / register | Existing D-032 limits | Per IP + action | Redis when `REDIS_URL` is set |
| `/api/v1/*` IP | `API_RATE_LIMIT=120` / 60s | Client IP (`X-Forwarded-For`) | Middleware; skips `/health`, `/openapi`, Razorpay webhook |
| Partner API key | `API_KEY_RATE_LIMIT=600` / 60s | Per key id | Redis-aware via `takeRateLimitAsync` |

Successful `/api/v1` responses include `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` (unix seconds). Over limit → `429` with `code: RATE_LIMITED` and `Retry-After`.

### Partner API keys (D-043) — **available**

```http
Authorization: Bearer dbk_live_<64 hex chars>
```

| Detail | Behaviour |
| --- | --- |
| Binding | Exactly one of `clinicId` or `doctorProfileId` |
| Storage | SHA-256 `keyHash` only; plaintext secret returned **once** on create |
| Prefix | `keyPrefix` (first 16 chars) shown in list UI |
| Scopes | Default `["*"]`; stored for future fine-grained checks |
| Principal | Acts as the **creating user** (roles from `user_role`) |
| Revocation | Soft `revokedAt`; expired keys rejected |
| Key management | **Session only** — Bearer keys cannot create/list/revoke keys |

**Manage keys**

| Who | API | UI |
| --- | --- |
| Clinic OWNER | `GET/POST /api/v1/clinics/me/api-keys`, `POST …/api-keys/:id/revoke` | `/clinic/api-keys` |
| Doctor | `GET/POST /api/v1/doctors/me/api-keys`, `POST …/api-keys/:id/revoke` | `/doctor/api-keys` |
| SUPER_ADMIN | `GET/POST /api/v1/admin/api-keys`, `POST …/api-keys/:id/revoke` | (API) |

### OAuth2 client credentials (D-048)

1. Create a client (session): `POST /api/v1/clinics/me/oauth-clients` or `/doctors/me/oauth-clients` → `client_id` (`dbk_cid_…`) + `client_secret` (`dbk_csec_…`, once).
2. Exchange: `POST /api/v1/oauth/token` with `grant_type=client_credentials`.
3. Call `/api/v1/*` with `Authorization: Bearer dbk_at_…`.

UI: `/clinic/oauth-clients`, `/doctor/oauth-clients`.

### Sandbox tenant (D-051)

Super Admin `/admin/sandbox` creates a disposable clinic + API key + webhook aimed at `POST /api/v1/sandbox/webhook-catcher?tenant={slug}`. Wipe removes the tenant.

### Partner auth status

| Capability | Status |
| --- | --- |
| Session cookie (user-delegated) | **Available** |
| Cookie header injection (mobile pattern) | **Available** |
| Machine API keys (`Authorization: Bearer dbk_live_…`) | **Available** (D-043) |
| OAuth2 client credentials / clinic-scoped tokens | **Available** (D-048) — `POST /api/v1/oauth/token` |
| Partner CORS / `trustedOrigins` for third-party browsers | **Available** — set `DOCBOOK_CORS_ORIGINS` (D-047) |
| Outbound signed webhooks | **Available** (D-044) |
| mTLS | Out of scope for near-term |

---

## 4. Conventions every integrator must follow

### Versioning

- All stable routes live under `/api/v1`.
- Breaking changes will introduce `/api/v2` (not yet scheduled). Additive fields may appear on v1 without a bump.

### Errors

JSON envelope:

```json
{
  "code": "SLOT_UNAVAILABLE",
  "message": "Human-readable explanation."
}
```

Common codes: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `SLOT_UNAVAILABLE`, `HOLD_EXPIRED`, `PLAN_LIMIT_REACHED`, plus domain-specific ABDM/review codes. Entitlement errors may include `feature`, `current`, `limit`, `upgradeUrl`.

### Idempotency

Required on:

| Flow | Field |
| --- | --- |
| Create hold | body `idempotencyKey` (8–120 chars) |
| Walk-in create | body `idempotencyKey` |
| Payment checkout | body `idempotencyKey` |
| Payment / Razorpay webhooks | `(provider, eventId)` uniqueness |

Reuse the same key for safe retries; do not rotate keys on network retry of the same logical action.

### Time & money

- Instants: ISO-8601 UTC in API payloads.
- Calendar days / wall clocks for availability: **Asia/Kolkata (IST)** unless noted.
- Fees: **paise** (integer); display as ₹ = paise / 100.

### Pagination / filtering

List endpoints use query params (varies by resource). Prefer OpenAPI + `API_CONTRACT.md` for each group.

---

## 5. API surface map

Full narrative contract: `docs/API_CONTRACT.md`. Below is the integrator-oriented map.

### Public (no session)

| Area | Examples |
| --- | --- |
| System | `GET /health`, `GET /openapi` |
| Catalog | `GET /specialities`, `GET /plans` |
| Discovery | `GET /doctors`, `GET /clinics`, `GET /doctors/:slug`, `GET /clinics/:slug` |
| Booking context | `GET /doctors/:slug/booking-contexts`, `GET /doctors/:slug/availability` |
| Reviews | `GET /doctors/:slug/reviews`, `GET /clinics/:slug/reviews` |
| Lobby board | `GET /public/lobby/:clinicSlug/:branchSlug` |
| Assistant | `POST /assistant/booking` (suggestions only; does not create holds) |

OpenAPI lists a **subset** of routes (~core booking/care paths). Admin, most `/doctors/me` and `/clinics/me`, waitlist, lobby, and the Razorpay webhook path exist in the app but may be missing from the generated document — use this guide + `API_CONTRACT.md` for the full map.

### Patient

Holds → confirm → cancel/reschedule · family · ABHA · ABDM care-contexts/consents · waitlist · prescriptions (read) · reviews · devices (push) · invoices

### Doctor

Profile/onboarding · availability schedules · day queue / OPD actions · associations · entitlements · analytics · video join · prescriptions (write)

### Clinic

Org/branches · associations · OPD queue / walk-ins · entitlements · analytics · lobby links (web UI)

### Payments

Checkout (appointment / subscription) · get payment · refund · invoices/PDF · **webhook** (below)

### Admin (`SUPER_ADMIN`)

Verifications · users/roles · plans · specialities · DLT · reviews moderation · jobs · CMS templates/SEO/tickets · audit

---

## 6. Inbound webhooks (providers → DoctorX)

### Razorpay payment webhook — **live**

```http
POST /api/v1/payments/razorpay/webhook
Content-Type: application/json
x-razorpay-signature: <HMAC hex>
```

| Requirement | Detail |
| --- | --- |
| Raw body | Signature is computed on the **raw** request body (do not re-serialize JSON). |
| Header | `x-razorpay-signature` (sandbox may also accept `x-docbook-signature`). |
| Secret | `RAZORPAY_WEBHOOK_SECRET`, or the one saved in Settings, from the same set as the key id (or `PAYMENT_WEBHOOK_SECRET` / default sandbox secret locally). |
| Idempotency | Rows in `webhook_event` unique on `(provider, eventId)`. Duplicate deliveries return safely. |
| Handled events | `payment.captured` drives capture/activation; `subscription.charged` renews care plans; `refund.processed` and `refund.failed` update a refund; other types are recorded as `IGNORED`. |
| Trust model | Browser/Checkout success is **not** authoritative. Capture/activation follows verified webhook processing. |
| Hardening (D-046) | Signature verified **before** `webhook_event` insert; stable `eventId` required (`payload.id` or `x-razorpay-event-id`); no `anon_*` fallbacks. |

**Configure in Razorpay dashboard**

1. URL: `https://{your-domain}/api/v1/payments/razorpay/webhook`
2. Subscribe at least: `payment.captured`, `refund.processed` and `refund.failed` (and `subscription.charged` for care plans).
3. Set the same webhook secret in DoctorX: on the server with the two keys, or in Admin > Settings > Payments with the two keys.

**Local / CI:** without Razorpay keys, sandbox provider is used; `POST /api/v1/payments/:id/simulate-capture` exists for tests and is rejected when live keys are configured.

See `docs/PAYMENTS.md`.

### Other inbound webhooks

| Source | Status |
| --- | --- |
| Razorpay | **Implemented** |
| ABDM HIU/HIP callbacks | **Available** — `POST /api/v1/abdm/callbacks/{kind}` (D-049) |
| DLT operator callbacks | Not required for current draft/submit flow |
| Twilio status callbacks | Not wired (Access Token join only) |

---

## 7. Outbound webhooks (DoctorX → your software)

**Status: available (D-044).**

Register HTTPS endpoints to receive DoctorX domain events. Signing secret (`whsec_…`) is shown once at create; verify `X-Docbook-Signature` = HMAC-SHA256 hex of the **raw** body.

### Manage endpoints

| Who | API | UI |
| --- | --- |
| Clinic OWNER | `GET/POST /api/v1/clinics/me/webhooks`, `PATCH/DELETE …/webhooks/:id`, `POST …/test`, `GET …/deliveries` | `/clinic/webhooks` |
| Doctor | Same under `/api/v1/doctors/me/webhooks` | `/doctor/webhooks` |
| SUPER_ADMIN | `GET/POST /api/v1/admin/webhooks` | (API) |

### Event catalog (emitted today)

| Event | When |
| --- | --- |
| `appointment.confirmed` | Hold confirmed |
| `appointment.cancelled` | Cancelled |
| `appointment.rescheduled` | Reschedule succeeded (also emits cancel+confirm) |
| `appointment.queue_updated` | Check-in / start / complete / no-show |
| `payment.captured` | Payment marked paid after verified Razorpay webhook |
| `prescription.issued` | Prescription created |
| `review.created` | Doctor or clinic review submitted |
| `webhook.test` | Manual test ping from UI/API |

### Delivery guarantees

- HTTPS POST JSON (localhost `http://` allowed for local testing).
- Headers: `X-Docbook-Signature`, `X-Docbook-Event`, `X-Docbook-Delivery-Id`, `X-Docbook-Timestamp`.
- At-least-once via BullMQ `webhook-delivery` (5 attempts, exponential backoff). Without `REDIS_URL`, DoctorX attempts inline delivery.
- Consumers must be idempotent on `deliveryId` / business ids.
- Delivery history: `GET …/webhooks/:id/deliveries`.

---

## 8. Common integration recipes

### A. Embed doctor search + book (partner website)

1. `GET /doctors?q=&city=&speciality=`
2. `GET /doctors/{slug}/availability?date=YYYY-MM-DD&associationId=` or `locationId=`
3. Authenticate the patient (DoctorX login or future SSO).
4. `POST /appointments/holds` with `idempotencyKey` + slot + venue XOR.
5. `POST /appointments/holds/{id}/confirm`
6. If `feePaise > 0`: `POST /payments/appointments/checkout` → redirect user to Razorpay / `/pay/{paymentId}`; wait for inbound payment webhook.

Deep links: `/book/{slug}?date&startsAt&associationId|locationId&modality&from=waitlist` (waitlist offers).

### B. Clinic HIS → OPD queue

1. Clinic staff session (or future clinic API key).
2. `GET /clinics/me/appointments?date=&branchId=`
3. `POST /appointments/walk-ins` · `POST /appointments/{id}/queue` (`check_in` \| `start_consult` \| `complete` \| `no_show`)
4. Public lobby display: `GET /public/lobby/{clinicSlug}/{branchSlug}` (poll ~10s).

### C. Telemedicine client

1. Ensure appointment `modality=TELEMEDICINE` and status allows join.
2. `POST /appointments/{id}/video/join` → `{ videoJoinUrl, videoProvider, accessToken }`.
3. If `videoProvider=twilio` and `accessToken` present, connect with Twilio Video SDK using per-user identity tokens.

### D. Payments / finance system

1. Prefer DoctorX invoices: `GET /invoices`, `GET /invoices/{id}/pdf`.
2. Do **not** invent capture state from Checkout redirects; subscribe to Razorpay → DoctorX webhook, then read payment/invoice APIs.
3. GST e-invoice / IRN handoff: `POST /api/v1/invoices/{id}/einvoice` (D-050; console without `EINVOICE_API_KEY`).

---

## 9. Security checklist for partners

- Use HTTPS only; never log session cookies, OTPs, webhook secrets, or ABHA full numbers.
- Verify Razorpay signatures if you proxy webhooks (prefer pointing Razorpay directly at DoctorX).
- Treat DoctorX error `code` as stable; `message` may change.
- Respect plan entitlement errors (`PLAN_LIMIT_REACHED`) instead of retrying blindly.
- Honour `429 RATE_LIMITED` / `Retry-After` and `X-RateLimit-*` (D-047); back off before retrying.
- Public lobby and review endpoints omit or minimise PII — do not scrape for patient identity.
- DPDP / healthcare compliance remains the partner’s responsibility for data they store after export.

See `docs/SECURITY_AND_PRIVACY.md`.

---

## 10. Environments & configuration

| Variable | Role for integrations |
| --- | --- |
| `APP_URL` / `NEXT_PUBLIC_APP_URL` | Absolute links in emails/push; OpenAPI servers |
| `BETTER_AUTH_URL` / secrets | Session auth |
| `DATABASE_URL` | API persistence |
| `REDIS_URL` | Rate limits, BullMQ (hold expiry, email retry) |
| `DOCBOOK_CORS_ORIGINS` | Comma-separated partner browser origins (CORS + Better Auth) |
| `API_RATE_LIMIT` / `API_KEY_RATE_LIMIT` | Optional quota overrides (per-minute windows) |
| `RAZORPAY_*` + `RAZORPAY_WEBHOOK_SECRET` | Live payments + inbound webhook |
| `ABDM_CLIENT_*` / `ABDM_CALLBACK_SECRET` | Optional ABDM adapter + inbound callback verify |
| `EINVOICE_API_KEY` / `EINVOICE_API_BASE_URL` | Optional live GSP e-invoice (else console IRN) |
| `TWILIO_*` | Optional live video tokens |

Local Compose Postgres and seed: `docs/DEPLOYMENT.md`.

---

### Where the keys come from

Razorpay, Resend, Twilio and the DLT operator each need several keys that belong together. `packages/business-logic/src/settings/integration-keys.ts` is the only place that reads them:

1. a complete set on the server (environment) wins;
2. otherwise a complete set saved in Admin > Settings is used;
3. otherwise the service is not set up. A set is never completed with keys from the other place.

| Service | Complete set | Goes with it |
| --- | --- | --- |
| Razorpay | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | |
| Resend | `RESEND_API_KEY` (saved: also the From address) | `EMAIL_FROM` |
| Twilio | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | `TWILIO_WHATSAPP_FROM`, `SMS_CHANNEL` |
| DLT | `DLT_ENTITY_ID`, `DLT_API_KEY` | Saved keys also need `DLT_BASE_URL` on the server |

The web server and the workers read the saved keys at start. A change in Settings reaches every process at once through Redis, or within a minute without it. Until they are read, payments are "not available" and emails and messages fail with an error (retried where there is a queue), never sent to a sandbox. The saved Reply-To address is used with either set.

Settings pages show what is in use. These saved values have no effect, and the page says so: `payments.platform_fee_bps`, `security.api_rate_limit`, `security.api_rate_window_ms`, `security.oauth_access_token_ttl_sec` (set `PLATFORM_FEE_BPS`, `API_RATE_LIMIT`, `API_RATE_WINDOW_MS`, `OAUTH_ACCESS_TOKEN_TTL_SEC` on the server). Storage and OpenAI are different: a saved value wins over the server's, field by field (`docs/STORAGE.md`). Twilio video, ABDM, Google sign-in and push are set on the server only.

## 11. Roadmap — “full API & webhook platform”

Ordered engineering track for partner-grade integration:

1. ~~**Partner API keys**~~ — **Done** (D-043).
2. ~~**Outbound webhooks**~~ — **Done** (D-044).
3. ~~**OpenAPI completeness**~~ — **Done** (D-045, doc v1.1.0).
4. ~~**Inbound webhook hardening**~~ — **Done** (D-046).
5. ~~**API rate limits / CORS**~~ — **Done** (D-047).
6. ~~**OAuth2 client credentials**~~ — **Done** (D-048). Enterprise IdP/SAML still deferred.
7. ~~**ABDM inbound callbacks**~~ — **Done** (D-049).
8. ~~**GST IRN / e-invoice**~~ — **Done** (D-050).
9. ~~**Sandbox tenant**~~ — **Done** (D-051) — `/admin/sandbox` + `/api/v1/sandbox/webhook-catcher`.

Partner platform track **complete** (D-043–D-051). Track status in `docs/IMPLEMENTATION_STATUS.md`.

---

## 12. Related docs

| Doc | Use |
| --- | --- |
| `API_CONTRACT.md` | Endpoint groups and entitlement errors |
| `OPENAPI.md` | How the OpenAPI doc is generated |
| `AUTH.md` / `AUTH_SPIKE.md` | Better Auth details |
| `PAYMENTS.md` | Razorpay + webhook rules |
| `APPOINTMENT_ENGINE.md` | Holds, exclusion, OPD, waitlist |
| `TELEMEDICINE.md` | Video join / Twilio |
| `ABDM.md` | ABHA + care-context stubs |
| `INVOICES.md` | PDF/GST + IRN handoff (D-050) |
| `WORKERS.md` | Async jobs behind Redis |

---

## 13. Support

- Product bugs / contract gaps: open a GitHub issue on the Docbook repo with path, request id/time, and `code` from the error envelope.
- Super Admin audit browser: `/admin` (authenticated) for sensitive action trails.
