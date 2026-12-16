# Architecture Decision Record

Format: open → decided. Update this file whenever a decision lands.

## Open

_(none)_

## Decided

### D-000 — Follow blueprint phasing

- **Decision:** Implement Prompt 0 → 12 sequentially; one phase per task.
- **Date:** 2026-12-15

### D-003 — Free plan numeric limits

- **Decision:** Lock initial Free caps in seed (editable later via admin plan catalogue). Doctor Free: 2 locations, 3 clinic associations, 50 monthly bookings. Clinic Free: 2 branches, 5 doctors, 3 staff, 100 monthly bookings. Services continue to read `plan_feature.limitValue` only — never plan-name branches. Seed rows use `isPlaceholder=false`.
- **Date:** 2026-12-15

### D-001 — Auth provider = Better Auth

- **Decision:** Use **Better Auth** (not Auth.js).
- **Spike summary (2026-12-15):**
  - Better Auth has first-party Expo integration (`@better-auth/expo` + SecureStore cookie/session).
  - Auth.js is under Better Auth maintenance; new features target Better Auth; Auth.js v5 remains beta on npm.
  - Better Auth ships email/password, verification, Prisma adapter, and plugin model (orgs, admin) that map to multi-role SaaS.
  - Pin Prisma **7.x** for the official Prisma adapter (Prisma 8 adapter support not ready per Better Auth docs).
- **Date:** 2026-12-15

### D-002 — Discard accidental root Next.js scaffold

- **Decision:** Removed. Product lives under `apps/web` in the monorepo.
- **Date:** 2026-12-15

### D-004 — Clinic appointment quota owner

- **Decision:** Clinic subscription meters clinic-branch bookings. Doctor personal plan is not consumed for clinic bookings unless product later redefines this.
- **Date:** 2026-12-15

### D-005 — Production hosting SoT

- **Decision:** Docker + Nginx is the production deployment story. Cursor Cloud `publish-app` only if explicitly requested later; do not reshape the modular monolith for it.
- **Date:** 2026-12-15

### D-006 — Package scope

- **Decision:** Monorepo packages use `@docbook/*` (repo remains `docbook`).
- **Date:** 2026-12-15

### D-007 — Password hashing

- **Decision:** Use Better Auth default **scrypt** (Node `crypto.scrypt` via `@better-auth/utils`). Blueprint allows Argon2id *or* provider-supported secure hashing.
- **Date:** 2026-12-15

### D-008 — Appointment overlap locking

- **Decision:** Use PostgreSQL `btree_gist` + `EXCLUDE USING gist` on `(doctorProfileId, during)` for active `HELD` / `PENDING_CONFIRMATION` / `CONFIRMED` rows. Single `appointment` table for holds and bookings; hold TTL 5 minutes; idempotency key required on hold create.
- **Date:** 2026-12-15

### D-009 — Payment provider

- **Decision:** Razorpay behind a `PaymentProvider` interface. Sandbox provider used when Razorpay env keys are absent (local/CI). Paid plan/subscription activation and appointment payment confirmation happen only after signature-verified webhooks. Late capture after expired hold triggers refund, not confirmation.
- **Date:** 2026-12-15

### D-010 — Admin panel scope

- **Decision:** Phase 10 ships SUPER_ADMIN verification, plans/features, specialities, complimentary grants, and audit browser. Notification templates, SEO CMS, and support tickets deferred to Phase 12. Plan catalogue edits never rewrite issued `Invoice.planSnapshot` rows.
- **Date:** 2026-12-15

### D-011 — Expo mobile MVP

- **Decision:** Phase 11 mobile is patient + doctor only against shared `/api/v1`. Clinic owner and Super Admin remain web-first. Auth uses `@better-auth/expo` + SecureStore; API calls reuse `@docbook/api-client` with cookie injection — no duplicated booking rules on device.
- **Date:** 2026-12-15

### D-012 — Phase 12 notifications & SEO scope

- **Decision:** Phase 12 ships email-only notifications behind an injectable provider (console locally; Resend when `RESEND_API_KEY` is set), hooked after appointment confirm/cancel with `audit_log` delivery records. SEO is Next metadata + `robots`/`sitemap` (no CMS tables). SMS/WhatsApp, Expo push, BullMQ retries, and admin template/SEO CMS remain deferred.
- **Date:** 2026-12-15

### D-013 — BullMQ workers

- **Decision:** Optional Redis (`REDIS_URL`) powers `@docbook/queue` producers and `@docbook/workers`. Soft hold expiry on read paths remains; workers add periodic sweep + delayed per-hold expiry and email retry with exponential backoff. Without Redis, behavior matches Phase 12.
- **Date:** 2026-12-15

### D-014 — Expo push

- **Decision:** Store Expo push tokens in `user_device`. Mobile registers after login via `POST /api/v1/devices`. Appointment confirm/cancel send push through an injectable `PushProvider` (Expo HTTP by default; `PUSH_PROVIDER=console` for local/tests). No FCM/APNs native certs in MVP.
- **Date:** 2026-12-15

### D-015 — Admin CMS scope

- **Decision:** Ship lean SUPER_ADMIN CMS for notification templates, SEO path metadata, and support tickets. Email rendering prefers DB templates with code fallbacks. No full headless CMS or marketing page builder.
- **Date:** 2026-12-15

### D-016 — SMS / WhatsApp

- **Decision:** Injectable `SmsProvider` (console by default; Twilio when `TWILIO_*` env set). Confirm/cancel send SMS when `user.phone` is present. `SMS_CHANNEL=whatsapp` switches to WhatsApp addressing. India DLT registration automation deferred (see D-021).
- **Date:** 2026-12-15

### D-017 — Clinic OPD queue

- **Decision:** OPD/walk-in queue reuses `appointment` rows (no parallel queue table). Add `CHECKED_IN` / `IN_CONSULTATION` statuses (still overlap-active), `AppointmentSource` (`SLOT`|`WALK_IN`), per-doctor-per-venue-per-IST-day `tokenNumber`, and desk walk-in create (find-or-create patient by email/phone). Clinic staff/owners use `/clinic/appointments`; doctors use the day board on `/doctor/appointments`. Out of scope: lobby displays, multi-counter routing, EMR, ABDM.
- **Date:** 2026-12-15

### D-018 — ABDM foundation

- **Decision:** Ship ABHA number/address storage on `patient_profile`, optional `abdmFacilityId` on doctor/clinic, injectable `AbdmProvider` (console verify by default; no live ABDM sandbox calls without credentials). Patient UI `/patient/abha`. Care-context linking, consent FHIR exchange, and HIU/HIP registration remain deferred.
- **Date:** 2026-12-15

### D-019 — AI booking assistant

- **Decision:** Ship a heuristic booking assistant (no external LLM required) that parses speciality/city/urgency from natural language, runs existing `searchDoctors`, and returns bookable suggestions via `POST /api/v1/assistant/booking` and `/assistant`. Does not auto-create holds. LLM providers remain optional future.
- **Date:** 2026-12-15

### D-020 — Usage analytics UI

- **Decision:** Ship read-only usage analytics for doctor, clinic, and Super Admin (14-day booking series, status/branch breakdowns, entitlement meters, platform speciality + payment aggregates). CSS bar charts only — no BI vendor. Export/CSV and cohort funnels deferred.
- **Date:** 2026-12-15

### D-021 — India DLT SMS registration

- **Decision:** Add DLT fields on SMS `notification_template` rows and a Super Admin `/admin/dlt` draft→submit workflow with injectable `DltProvider` (console auto-approve by default; `DLT_PROVIDER=manual` for SUBMITTED). Live TRAI/operator portal APIs remain out of scope until credentials exist.
- **Date:** 2026-12-15

### D-022 — Telemedicine scaffolding

- **Decision:** Add `AppointmentModality` (`IN_PERSON`|`TELEMEDICINE`), doctor `offersTelemedicine`, plan feature `telemedicine`, and console `VideoRoomProvider` with join API + mock room page. No live WebRTC. Twilio/Zoom adapters deferred until credentials exist.
- **Date:** 2026-12-15

### D-023 — Lightweight prescriptions

- **Decision:** One prescription per appointment (during `IN_CONSULTATION` or after `COMPLETED`), with line items (medicine, dosage, frequency, duration). Not an EMR — no inventory, interactions, or e-sign. Doctor write UI + patient read UI.
- **Date:** 2026-12-15

### D-024 — Patient reviews

- **Decision:** One review per completed appointment (1–5 stars + optional comment). Shown on public doctor profile with average. No clinic reviews in this slice; no moderation queue beyond audit log.
- **Date:** 2026-12-15

### D-025 — OpenAPI from Zod

- **Decision:** Generate OpenAPI 3.1 with Zod 4 `z.toJSONSchema` (`io: "input"`) in `packages/validation`. Serve JSON at `/api/v1/openapi` and Scalar UI at `/api-docs`. Document core product paths with Zod request schemas; response DTOs stay lightly typed until handlers share response schemas. No separate codegen pipeline in this slice.
- **Date:** 2026-12-15

### D-026 — PDF invoices with GST tax lines

- **Decision:** On payment capture, issue an `invoice` with `invoice_line` rows. Amounts are tax-inclusive; GST is back-calculated via `INVOICE_GST_RATE_BPS` (default 1800) and `INVOICE_GST_MODE` (`cgst_sgst` | `igst` | `none`). PDF is generated on first download (minimal Helvetica PDF, stored via object store `pdfObjectKey`). Not a full e-invoicing / IRN integration.
- **Date:** 2026-12-15

### D-027 — Expo clinic OPD + mobile Razorpay

- **Decision:** Clinic owners/staff get a Clinic tab with day queue + walk-ins via existing OPD APIs (`/clinics/me/opd-context`). Paid mobile bookings call appointment checkout; sandbox uses simulate-capture, live opens `/pay/:id` (Checkout.js) in WebBrowser — no native Razorpay SDK.
- **Date:** 2026-12-15

### D-028 — Analytics CSV + Admin BullMQ UI

- **Decision:** `?format=csv` on doctor/clinic/admin analytics routes. Super Admin `/admin/jobs` lists/retries/cleans `hold-expiry` and `email-retry` when `REDIS_URL` is set.
- **Date:** 2026-12-15

### D-029 — Credential-gated live provider adapters

- **Decision:** Same ports as console: ABDM when `ABDM_CLIENT_ID`+`SECRET`; DLT operator when `DLT_ENTITY_ID`+`DLT_API_KEY`; Twilio video when `TWILIO_ACCOUNT_SID`+API key pair; assistant LLM when `OPENAI_API_KEY` (fallback heuristic). Adapters log/audit and stay shape-compatible; full operator HTTP contracts can deepen without route changes.
- **Date:** 2026-12-15

### D-030 — Web appointment Razorpay checkout

- **Decision:** After hold confirm on `/book`, if `feePaise > 0`, run appointment checkout inline (sandbox → simulate-capture; live → `/pay/:id`). Same payment APIs as mobile — no separate web checkout stack.
- **Date:** 2026-12-15

### D-031 — Expo Super Admin lightweight home

- **Decision:** SUPER_ADMIN gets an Admin tab (`admin-home`) with overview counts, failed BullMQ jobs, and open tickets via existing admin APIs. Full CMS stays on web.
- **Date:** 2026-12-15

### D-032 — Redis-backed auth rate limits

- **Decision:** Login/register use `takeRateLimitAsync` (Redis `INCR`/`PEXPIRE` when `REDIS_URL` is set; in-process memory fallback). Sync `takeRateLimit` kept for tests/non-async callers.
- **Date:** 2026-12-15

### D-033 — Review moderation

- **Decision:** `doctor_review` gains `hidden`/`flagged`/moderation fields. Public profile lists only `hidden: false`. SUPER_ADMIN `/admin/reviews` + APIs to hide/unhide/flag. No ML auto-moderation.
- **Date:** 2026-12-15

### D-034 — OPD lobby display board

- **Decision:** Public `/lobby/:clinicSlug/:branchSlug` (approved clinics only) shows token numbers + doctor names — no patient PII. Clinic OPD page links out. Live updates via polling (see D-039); no websocket.
- **Date:** 2026-12-15

### D-035 — Appointment waitlist

- **Decision:** `appointment_waitlist` rows per patient/doctor/IST day (+ optional venue). Cancel notifies matching waitlist entries once via email/SMS/push (`notifyWaitlistForFreedSlot`). Patient UI `/patient/waitlist`. No auto-hold creation.
- **Date:** 2026-12-15

### D-036 — Deeper ABDM / DLT / Twilio adapters

- **Decision:** ABDM session HTTP when credentials set; DLT operator POST submit; Twilio Video mints HS256 Access Tokens (`accessToken` on video join). Console providers remain default without env keys.
- **Date:** 2026-12-15

### D-037 — Live telemedicine join UI

- **Decision:** `/video/:roomId` re-calls join API for a fresh per-user Access Token, then connects via `twilio-video` when `videoProvider=twilio`. Console stays a mock panel. Identities are `user_<actorId>` so doctor and patient can share one room. Join actions on patient visits and doctor/clinic OPD queues.
- **Date:** 2026-12-15

### D-038 — Waitlist one-tap book

- **Decision:** Waitlist notify emails/SMS/push include a prefilled `/book/:slug?date&startsAt&venue&from=waitlist` deep link. Book UI auto-loads the slot and offers “Book this slot” (hold+confirm). Login honours safe `?next=`. Freed `startsAt` is persisted on the waitlist row at notify time. No server-side hold on notify (avoids email-scanner holds and 5-min TTL races).
- **Date:** 2026-12-15

### D-039 — Lobby auto-refresh

- **Decision:** Public lobby board polls `GET /api/v1/public/lobby/:clinic/:branch` every 10s from a client component; pauses while the tab is hidden; manual refresh control. No websocket/SSE for MVP display boards.
- **Date:** 2026-12-15

### D-040 — Clinic reviews + patient report

- **Decision:** `clinic_review` mirrors doctor reviews for completed branch visits (one per appointment). Public clinic profile shows averages; patients can review doctor and/or clinic. Authenticated `POST /api/v1/reviews/:id/report` flags for Super Admin (`kind=doctor|clinic`). No ML auto-moderation.
- **Date:** 2026-12-15

### D-041 — ABDM care-context + consent stubs

- **Decision:** After verified ABHA, patients can link completed appointments as `abdm_care_context` rows via `AbdmProvider.linkCareContext` (console/sandbox stub). Local `abdm_consent` artefacts support grant/revoke only — no FHIR, HIU callbacks, or gateway webhooks.
- **Date:** 2026-12-15

### D-042 — Partner integrations documentation & platform track

- **Decision:** Publish `docs/INTEGRATIONS.md` as the partner-facing guide for `/api/v1`, OpenAPI discovery, session auth today, and the inbound Razorpay webhook. Outbound Docbook→partner webhooks and machine API keys are **documented as roadmap**, not implemented in this slice. One public REST surface remains the contract; no separate partner gateway until keys + signed outbound delivery ship. OpenAPI advertises only `sessionCookie` (remove unimplemented `bearerAuth` until a real Bearer/API-key guard exists).
- **Date:** 2026-12-15

### D-043 — Partner API keys (Bearer, org-scoped)

- **Decision:** Introduce `api_key` rows hashed at rest (SHA-256 of `dbk_live_…` secrets), public `keyPrefix`, `scopes` string[], and org binding as **exactly one of** `clinicId` XOR `doctorProfileId` (same CHECK pattern as `subscription`). Soft-revoke via `revokedAt`; track `lastUsedAt` and `createdByUserId`. `requireAuthedUser` accepts a Better Auth session **or** `Authorization: Bearer dbk_live_…` (Bearer preferred when both present). Key create/list/revoke requires a **session** (`requireSessionUser`) — API keys cannot manage keys. Clinic OWNER and doctors manage keys under `/api/v1/clinics|doctors/me/api-keys` and UI pages; SUPER_ADMIN via `/api/v1/admin/api-keys`. Restore OpenAPI `bearerAuth`. Scopes are stored (`*` default); fine-grained enforcement can tighten later. Outbound webhooks remain the next platform track.
- **Date:** 2026-12-15

### D-044 — Outbound partner webhooks

- **Decision:** Partners register HTTPS `webhook_endpoint` rows (clinic XOR doctor, events[], enabled) with AES-GCM–encrypted signing secrets (`whsec_…`, shown once). Domain events create `webhook_delivery` rows and enqueue BullMQ `webhook-delivery` (5 attempts, exponential backoff); when Redis is off, deliver inline best-effort. POSTs include `X-Docbook-Signature` (HMAC-SHA256 of raw body), `X-Docbook-Event`, `X-Docbook-Delivery-Id`, `X-Docbook-Timestamp`. Emit from appointment confirm/cancel/reschedule/queue, payment captured, prescription issued, review created — never throw. Session-managed CRUD + test ping + deliveries UI under clinic/doctor; manage APIs mirror API keys.
- **Date:** 2026-12-15

### D-045 — OpenAPI completeness (partner surface)

- **Decision:** Bump OpenAPI doc to **1.1.0**. Add Zod-backed **response** component schemas for core partner DTOs (`HealthResponse`, `MeResponse`, `AvailabilityResponse`, `ApiKeyCreated`, `WebhookEndpointCreated`, `WebhookDeliverySummary`, `PaymentSummary`, `LobbyResponse`, `PartnerEventPayload`, `ErrorEnvelope`). Document previously missing partner-facing paths: auth/`me`, specialities/plans, doctor/clinic slug + booking-contexts/reviews, public lobby, waitlist, Razorpay inbound webhook, payments get, ABDM care-contexts/consents, webhook CRUD/test/deliveries. Admin-only CMS/jobs routes remain out of the partner document (use `API_CONTRACT.md`). Full handler DTO sharing can continue incrementally.
- **Date:** 2026-12-15

### D-046 — Inbound Razorpay webhook ledger hardening

- **Decision:** Verify HMAC signature **before** inserting `webhook_event`. Reject missing signatures and missing/unstable event ids (`anon_*` / empty / `unknown`) with no ledger write, so forged requests cannot poison `(provider, eventId)` uniqueness and block a later genuine delivery. Route returns `WEBHOOK_UNSIGNED` / `WEBHOOK_MISSING_EVENT_ID` / `WEBHOOK_REJECTED` as appropriate. Valid signed events continue to be idempotent on `(provider, eventId)`.
- **Date:** 2026-12-15

### D-047 — API rate limits + partner CORS

- **Decision:** Apply IP rate limits to `/api/v1/*` via Next middleware (in-process on Edge; defaults `API_RATE_LIMIT=120` / `API_RATE_WINDOW_MS=60000`) with `X-RateLimit-Limit|Remaining|Reset` and `429 RATE_LIMITED` + `Retry-After`. Skip health, OpenAPI, and Razorpay inbound webhook. Partner API keys get a separate Redis-aware quota (`API_KEY_RATE_LIMIT=600` / window) keyed by `apikey:{id}` in `requireAuthedUser`. Partner browser origins come from `DOCBOOK_CORS_ORIGINS` (alias `DOCBOOK_TRUSTED_ORIGINS`) — middleware CORS for `/api/v1` and Better Auth `trustedOrigins` via `resolveTrustedOrigins()`. Login/register keep their existing tighter limits (D-032).
- **Date:** 2026-12-15

### D-048 — OAuth2 client credentials (clinic / doctor)

- **Decision:** Ship clinic/doctor-scoped **OAuth2 client_credentials** (not SAML/OIDC patient SSO). `oauth_client` stores hashed `client_secret`; `POST /api/v1/oauth/token` mints short-lived `dbk_at_…` access tokens in `oauth_access_token`. Bearer `dbk_at_…` authenticates like API keys (acts as creating user + org binding). Client CRUD is session-only at `/clinics|doctors/me/oauth-clients`. OpenAPI adds `oauth2ClientCredentials` + doc **v1.2.0**. Enterprise IdP login remains deferred.
- **Date:** 2026-12-15

### D-049 — ABDM HIU/HIP inbound callbacks

- **Decision:** Accept inbound ABDM callbacks at `POST /api/v1/abdm/callbacks/{consent-request|consent-notify|care-context}`. When `ABDM_CALLBACK_SECRET` (or `ABDM_CLIENT_SECRET`) is set, require `x-abdm-shared-secret` or HMAC `x-abdm-signature` **before** ledger write. Persist idempotent `abdm_callback_event` on `(eventType, externalId)`; apply best-effort updates to `abdm_consent` / `abdm_care_context`. No full FHIR document exchange in this slice.
- **Date:** 2026-12-15

### D-050 — GST e-invoice / IRN handoff

- **Decision:** Add IRN lifecycle fields on `invoice` (`einvoiceStatus`, `irn`, `ackNo`, `ackDate`, `signedQr`, `buyerGstin`). `EinvoiceProvider` defaults to console; HTTP GSP when `EINVOICE_API_KEY` is set. `POST /api/v1/invoices/:id/einvoice` issues/retries IRN for the payer (or SUPER_ADMIN). Not a full NIC filing UI or credit-note flow.
- **Date:** 2026-12-15

### D-051 — Sandbox tenant + webhook tester

- **Decision:** Super Admin can create disposable `clinic.isSandbox` tenants (TTL) with owner user, API key, and webhook pointed at `POST /api/v1/sandbox/webhook-catcher`. Catcher stores recent payloads in `sandbox_catcher_event` for `/admin/sandbox` inspection. Wipe deletes the clinic (cascade) and orphan sandbox owners. Reuses D-044 webhook infra.
- **Date:** 2026-12-15

### D-052 — Commercial pack (plans, staff, OTP, fees, scopes, reminders, notes, SEO, SSO hook)

- **Decision:** Ship the commercial backlog as one pack: lock Free/Basic/Pro catalogue (`isPlaceholder=false`) with `partner_api`, `max_api_requests_monthly`, `visit_notes`, `clinic_sso`, `sms_reminders` keys; staff invites (`clinic_invitation`); phone OTP login/register (`phone_otp_challenge` + session cookie); enforce API scopes + plan metering on Bearer/OAuth; marketplace take-rate via `PLATFORM_FEE_BPS` on appointment checkout; clinic branding fields gated by `custom_branding`; visit notes EMR lite; appointment reminder sweep (24h/2h); assistant explicit hold; SEO city/speciality pages `/doctors/[city]/[speciality]`; Google OIDC when `GOOGLE_CLIENT_*` set. Full SAML and live NIC/DLT operator portals remain deferred behind credential-gated providers already present.
- **Date:** 2026-12-15

### D-053 — Doctor & clinic booking landings + social promo kits

- **Decision:** Rebuild public `/doctor/[slug]` and `/clinic/[slug]` as **mobile-first** booking landings (full-bleed phone hero, sticky Share/Book bar, AppHeader chrome). Doctor CTA goes to `/book/[slug]`; clinic CTA scrolls to bookable doctors then `/book/...`. Each page owns a **promo kit** of ten PNG templates (`t01`–`t10`) via `GET /api/v1/doctors|clinics/{slug}/promo/{templateId}` (`next/og`). On phones the kit is a snap carousel (Stories → square → banner) with WhatsApp / Web Share. Template `t10` doubles as `opengraph-image`. Consoles link to `#promote`. OpenAPI **1.3.0**.
- **Date:** 2026-12-15

