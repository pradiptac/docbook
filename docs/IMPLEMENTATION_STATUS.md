# Implementation Status

**Last updated:** 2026-12-15  
**Current phase:** Post-12 track 3 complete — starting SMS/WhatsApp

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
| 12 | Notifications, SEO, production readiness | **Done** (MVP) |

## Phase 12 deliverables

- Email `NotificationPort` (console + optional Resend); confirm/cancel hooks; audit on send/fail
- SEO: root metadata/OG, `robots.ts`, `sitemap.ts`, public doctor/clinic `generateMetadata`
- Docker: `Dockerfile.web` (Next standalone), compose `prod` profile (web + nginx + postgres), `nginx.conf`
- Ops docs: `docs/DEPLOYMENT.md`
- Mobile web app shell (bottom tabs / safe areas) for patient flows

## Post–Phase 12 tracks

| Track | Status |
| --- | --- |
| 1 BullMQ hold expiry + email retries | **Done** |
| 2 Expo push | **Done** |
| 3 Admin CMS (templates / SEO / tickets) | **Done** |
| 4 SMS / WhatsApp | Pending |
| 5 Polish (Playwright, Free plan limits) | Pending |

## Deferred further

- Queue management UI, ABDM, AI booking assistant (PRD later releases)

## Verification

- typecheck / web lint/build
- business-logic notification unit tests + existing suites
