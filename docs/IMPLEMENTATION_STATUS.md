# Implementation Status

**Last updated:** 2026-12-15  
**Current phase:** Prompt 5 complete — ready for Phase 6

## Phase checklist

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Repository discovery & technical plan | Done |
| 1 | Monorepo foundation | Done |
| 2 | Database & authentication | Done |
| 3 | Doctor registration & profile | Done |
| 4 | Clinic registration & branches | Done |
| 5 | Doctor–clinic associations | **Done** |
| 6 | Subscriptions & entitlements | Not started |
| 7 | Availability & appointment engine | Not started |
| 8 | Patient discovery & booking web | Not started |
| 9 | Payments & Razorpay | Not started |
| 10 | Admin panel | Not started |
| 11 | Expo mobile | Shell only (Phase 1) |
| 12 | Notifications, SEO, production readiness | Not started |

## Phase 5 deliverables

- Branch-scoped `clinic_doctor_association` with invite/request lifecycle
- Statuses: INVITED → ACTIVE, REQUESTED → ACTIVE, plus REJECTED/CANCELLED/ENDED/EXPIRED/SUSPENDED
- Partial unique index: one open association per doctor + branch
- Invite token hash + expiry; replay blocked after accept
- Cross-tenant guards; association permissions row
- APIs under `/api/v1/clinics/me/associations/*` and `/api/v1/doctors/me/associations/*`
- UI: `/clinic/associations`, `/doctor/associations`
- `clinic_doctor_schedule` shell for Phase 7

## Verification

- `pnpm typecheck` — ok
- `pnpm --filter @docbook/web lint` / `build` — ok
- business-logic tests 9/9; web tests 14/14 (invite/duplicate/expiry/replay/request)

## Next action

**Prompt 6 — Subscriptions & entitlements**
