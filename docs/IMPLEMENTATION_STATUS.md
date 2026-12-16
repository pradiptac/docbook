# Implementation Status

**Last updated:** 2026-12-15  
**Current phase:** Doctor landing + promo kit D-053; commercial D-052 + partner D-043–D-051 complete

## Phase checklist

| Phase | Name | Status |
| --- | --- | --- |
| 0–12 | Foundation through production readiness | **Done** |

## Partner platform

| Track | Status |
| --- | --- |
| 1–9 Partner keys → sandbox | **Done** (D-043–D-051) |

## Commercial pack (D-052)

| Track | Status |
| --- | --- |
| Paid plan catalogue (Free/Basic/Pro locked) | **Done** |
| Razorpay subscription checkout (existing + Pro plans) | **Done** |
| Staff invitations + membership | **Done** |
| Reminder SMS automation (24h/2h sweep) | **Done** |
| Phone OTP auth | **Done** |
| API scopes + partner_api metering | **Done** |
| Marketplace take-rate (`PLATFORM_FEE_BPS`) | **Done** |
| Custom clinic branding | **Done** |
| Assistant → explicit hold | **Done** |
| SEO city/speciality pages | **Done** |
| Google OIDC hook | **Done** (env-gated) |
| Visit notes (EMR lite) | **Done** |
| Live DLT/IRN/ABDM FHIR | Credential-gated stubs (prior); full portal deferred |

## Doctor & clinic landings / promos (D-053)

| Track | Status |
| --- | --- |
| Booking-first `/doctor/[slug]` landing | **Done** |
| Booking-first `/clinic/[slug]` landing | **Done** |
| Ten social promo PNG templates (`t01`–`t10`) each | **Done** |
| Promo gallery + WhatsApp / share (mobile carousel) | **Done** |
| OG image from template `t10` (doctor + clinic) | **Done** |
| OpenAPI 1.3.0 promo paths | **Done** |

## Verification

- migrate `commercial_pack` / `enhancement_pack` as applicable
- typecheck / unit tests
- audit artifact after ship
