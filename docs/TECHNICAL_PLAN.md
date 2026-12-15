# Technical Plan (Prompt 0)

**Date:** 2026-12-15  
**Repo:** `github.com/pradiptac/docbook`  
**Branch for this work:** `cursor/doctor-booking-portal-b9eb`

---

## 1. Repository assessment

| Area | Finding |
| --- | --- |
| Git history | Essentially empty (`main` = initial README “docbook”) |
| Product docs | None before this Prompt 0 set under `docs/` |
| Intended stack | Blueprint: pnpm + Turborepo monorepo, Next.js web, Expo mobile, Prisma, PostgreSQL |
| Current tree (pre-cleanup) | Accidental **root** Next.js 16.5 app (`create-next-app`), Tailwind 4, shadcn base-nova, npm `package-lock.json`, Cursor `identity` helper, raw SQL `migrations/` + `pg`/`PGlite` — **not aligned** with Prisma/auth/monorepo |
| Package manager | Environment has **pnpm**; accidental scaffold used **npm** |
| Docker | Not confirmed available in this Cloud Agent image; Compose still required for local Postgres per Phase 1 |
| Tests | None |
| CI | None observed |

**Conclusion:** Greenfield product. Discard incompatible scaffold; start Phase 1 monorepo foundation.

---

## 2. Proposed implementation architecture

See `ARCHITECTURE.md`. Summary:

- Modular monolith in Next.js Route Handlers + `packages/business-logic`
- Shared Zod (`packages/validation`) and types (`packages/shared-types`)
- Prisma in `packages/database`
- Typed client in `packages/api-client` for web + Expo
- Entitlement and appointment engines as first-class services
- Workers (BullMQ) only when holds expiry / notifications need async reliability

---

## 3. Dependency compatibility assessment

| Dependency | Notes |
| --- | --- |
| Next.js 16 + React 19 | Present in accidental scaffold; keep for `apps/web` after monorepo move. Note: `cacheComponents` / PPR defaults require careful dynamic DB usage (`connection()` / Suspense). |
| Tailwind 4 + shadcn | Compatible; re-init under `apps/web`. |
| Prisma + PostgreSQL | Compatible; preferred over raw SQL migrations for product schema. |
| Expo + Expo Router | Not present; add in Phase 1 shell. |
| Auth.js vs Better Auth | Spike required (D-001). Both viable; Expo session story is the risk. |
| TanStack Query / RHF / Zod / Zustand | Standard; no conflict. |
| Razorpay | Phase 9; abstract provider. |
| Redis + BullMQ | Defer until hold expiry / notification retries need it (Phase 7/12). |
| `@electric-sql/pglite` + Cursor identity | Prototype-only; **do not** use as product auth/DB. |

---

## 4. Environment variable inventory (planned)

Placeholders only in `.env.example` (Phase 1). Never commit secrets.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection |
| `DATABASE_URL_UNPOOLED` | Migrations if pooler used |
| Auth secrets / providers | Per D-001 (e.g. `AUTH_SECRET`, OTP provider keys) |
| `R2_*` / S3 credentials | Document uploads |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / webhook secret | Payments (Phase 9) |
| SMS/Email provider keys | Notifications |
| `NEXT_PUBLIC_APP_URL` | Web canonical URL |
| `EXPO_PUBLIC_API_URL` | Mobile API base |
| `REDIS_URL` | When workers introduced |

---

## 5. Risk register

| Risk | Severity | Mitigation |
| --- | --- | --- |
| Double-booking / overlapping appointments | Critical | Phase 7 first-class; exclusion constraints + concurrent tests |
| Cross-clinic doctor identity duplication | Critical | Unique `doctors.user_id`; association model only |
| Tenant isolation / IDOR | Critical | Server ownership checks + tests from Phase 2 |
| Entitlement bypass (frontend-only) | High | Central entitlement service; API rejects over-limit |
| Payment/webhook non-idempotency | High | Unique provider event IDs; no redirect-based activation |
| Auth choice wrong for Expo | High | Spike before Phase 2 lock-in |
| Scope creep (EMR/telemed) | High | Enforce MVP gate in status docs |
| Cloud Agent without Docker | Medium | Document fallback Postgres; still ship Compose for real local/prod path |
| Accidental scaffold confusion | Medium | Remove before Phase 1 (D-002) |

---

## 6. Phase-by-phase plan

| Phase | Prompt | Outcome | Exit criteria |
| --- | --- | --- | --- |
| 0 | Discovery | This plan + docs | Docs committed; blockers listed |
| 1 | Monorepo foundation | pnpm/Turbo, web+mobile shells, Prisma package, Compose, health check | install/dev/lint/typecheck/build evidence |
| 2 | DB + auth | User/roles/profiles/memberships + register/login/session | Auth tests pass |
| 3 | Doctor onboarding | Multi-step registration, verification states | Ownership + audit tests |
| 4 | Clinic + branches | Org onboarding, branches, membership | Cross-tenant tests |
| 5 | Associations | Invite/request lifecycle, branch-scoped | Expiry/replay/duplicate tests |
| 6 | Subscriptions | Plans, entitlements, usage, admin grants | Concurrent limit tests |
| 7 | Appointment engine | Schedules, holds, confirm, concurrency | Concurrent booking proof |
| 8 | Patient web | Discovery + booking UX | Playwright booking flow |
| 9 | Razorpay | Payments + webhooks | Idempotent webhook tests |
| 10 | Admin | Verification, plans, audits | Authz + audit coverage |
| 11 | Expo app | Role-aware mobile | Shared API only |
| 12 | Prod readiness | Notifications, SEO, Docker/Nginx, ops | Critical tests green |

**Rule:** Do not start phase N+1 until N acceptance criteria pass.

---

## 7. Critical questions (blocking)

See chat summary and `DECISIONS.md` D-001–D-006. Highest priority:

1. Approve discarding the accidental root Next.js scaffold?
2. Auth.js or Better Auth (or approve spike in Phase 1 with decision before Phase 2)?
3. Confirm clinic-owned metering for clinic-branch bookings?
4. Provide initial Free plan numeric limits when ready for Phase 6?
5. Confirm Docker+Nginx as production SoT (Cloud `publish-app` only if asked)?
