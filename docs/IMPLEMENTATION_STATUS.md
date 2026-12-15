# Implementation Status

**Last updated:** 2026-12-15  
**Current phase:** API rate limits + partner CORS (D-047); OAuth2 / clinic SSO next

## Phase checklist

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Repository discovery & technical plan | Done |
| 1 | Monorepo foundation | Done |
| 2 | Database & authentication | Done |
| 3 | Doctor registration & profile | Done |
| 4 | Clinic registration & branches | Done |
| 5 | Doctor–clinic associations | Done |
| 6 | Subscriptions & entitlements | Done |
| 7 | Availability & appointment engine | Done |
| 8 | Patient discovery & booking web | Done |
| 9 | Payments & Razorpay | Done |
| 10 | Admin panel | Done |
| 11 | Expo mobile | Done |
| 12 | Notifications, SEO, production readiness | Done (MVP) |

## Post–Phase 12 tracks

| Track | Status |
| --- | --- |
| 1 BullMQ hold expiry + email retries | **Done** |
| 2 Expo push | **Done** |
| 3 Admin CMS (templates / SEO / tickets) | **Done** |
| 4 SMS / WhatsApp | **Done** |
| 5 Polish (Playwright, Free plan limits) | **Done** |

## Later releases (PRD)

| Track | Status |
| --- | --- |
| 1 Clinic OPD / walk-in queue | **Done** |
| 2 ABDM foundation (ABHA link) | **Done** |
| 3 AI booking assistant (heuristic) | **Done** |
| 4 Rich usage analytics UI | **Done** |
| 5 India DLT SMS registration foundation | **Done** |

## Product extensions

| Track | Status |
| --- | --- |
| 1 Telemedicine scaffolding | **Done** |
| 2 Prescriptions | **Done** |
| 3 Patient reviews | **Done** |
| 4 OpenAPI | **Done** |
| 5 PDF invoices | **Done** |

## Post-extension polish

| Track | Status |
| --- | --- |
| 1 Expo clinic OPD console | **Done** |
| 2 Mobile Razorpay checkout | **Done** |
| 3 Analytics CSV export | **Done** |
| 4 Admin BullMQ jobs UI | **Done** |
| 5 Invoice seller block on PDF | **Done** |
| 6 Credential-gated ABDM/DLT/LLM/Twilio adapters | **Done** |

## Follow-ons

| Track | Status |
| --- | --- |
| 1 Web appointment Razorpay checkout on `/book` | **Done** |
| 2 Expo Super Admin lightweight home | **Done** |
| 3 Redis-backed auth rate limits | **Done** |
| 4 Review moderation (hide/flag) | **Done** |
| 5 OPD lobby display board | **Done** |
| 6 Waitlist on cancel | **Done** |
| 7 Deeper ABDM / DLT / Twilio adapters | **Done** |
| 8 Live telemedicine join UI (`twilio-video`) | **Done** |
| 9 Waitlist one-tap book deep links | **Done** |
| 10 Lobby auto-refresh (10s poll) | **Done** |
| 11 Clinic reviews + patient report flag | **Done** |
| 12 ABDM care-context + consent stubs | **Done** |
| 13 Partner integrations guide (`INTEGRATIONS.md`) | **Done** |
| 14 Partner API keys (Bearer `dbk_live_…`) | **Done** (D-043) |
| 15 Outbound signed webhooks | **Done** (D-044) |
| 16 OpenAPI completeness (v1.1.0 response DTOs + partner paths) | **Done** (D-045) |
| 17 Inbound Razorpay webhook ledger hardening | **Done** (D-046) |
| 18 API rate limits + partner CORS | **Done** (D-047) |

## Partner platform (next)

| Track | Status |
| --- | --- |
| 1 Partner API keys (Bearer, org-scoped) | **Done** |
| 2 Outbound signed webhooks + retry/replay | **Done** |
| 3 OpenAPI completeness (responses, webhook, partner paths) | **Done** |
| 4 Inbound Razorpay webhook ledger hardening | **Done** |
| 5 API rate limits + partner CORS | **Done** (D-047) |
| 6 OAuth2 / clinic SSO | Planned |
| 7 ABDM HIU/HIP inbound callbacks | Planned |
| 8 GST IRN / e-invoice handoff | Planned |
| 9 Sandbox tenant + webhook tester | Planned |

## Verification

- typecheck / web lint/build
- business-logic / queue / workers unit tests (incl. OPD helpers)
- Playwright: booking flow + support/SEO surfaces
- OPD: migrate `opd_queue_enums` + `opd_queue_exclusion`
- Follow-ons: migrate `reviews_moderation_waitlist`, `clinic_reviews`, `abdm_care_context_consent`
