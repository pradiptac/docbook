# Architecture Decision Record

Format: open → decided. Update this file whenever a decision lands.

## Open

### D-003 — Free plan numeric limits

- Blueprint forbids hard-coding commercial limits without product-owner approval.
- **Phase 6 interim:** Seeded `doctor_free` / `clinic_free` with `isPlaceholder=true` provisional numbers for engineering (branches/doctors/bookings). Services read limits from DB feature rows only — never plan-name branches.
- **Still open:** Product owner must approve final Free/Basic numeric caps before treating seeds as commercial.
- **Status:** Open (placeholders only)

## Decided

### D-000 — Follow blueprint phasing

- **Decision:** Implement Prompt 0 → 12 sequentially; one phase per task.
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

- **Decision:** Injectable `SmsProvider` (console by default; Twilio when `TWILIO_*` env set). Confirm/cancel send SMS when `user.phone` is present. `SMS_CHANNEL=whatsapp` switches to WhatsApp addressing. No India DLT registration automation in-app.
- **Date:** 2026-12-15

