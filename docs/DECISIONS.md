# Architecture Decision Record

Format: open → decided. Update this file whenever a decision lands.

## Open (block Phase 1/2 unless noted)

### D-001 — Auth provider

- **Options:** Auth.js (Auth.js/NextAuth) vs Better Auth
- **Need:** Spike for Next.js 16 App Router, Expo token/session story, email+mobile OTP, multi-role users
- **Blocks:** Phase 2 (Database and Authentication)
- **Status:** Open

### D-002 — Discard accidental root Next.js scaffold

- **Context:** An earlier agent turn scaffolded a root-level Next.js 16 + shadcn + raw `pg`/PGlite + Cursor `identity` helper and a toy booking schema. That conflicts with the locked monorepo/Prisma/auth stack.
- **Proposal:** Remove it before/during Phase 1; rebuild as `apps/web` under pnpm+Turbo.
- **Blocks:** Clean Phase 1
- **Status:** Open — **recommend approve**

### D-003 — Free plan numeric limits

- Blueprint forbids hard-coding commercial limits without product-owner approval.
- **Blocks:** Seed data in Phase 6 (interfaces can ship earlier with config-driven limits unset/unlimited for admin-only)
- **Status:** Open

### D-004 — Clinic appointment quota owner

- Default proposal: clinic subscription meters clinic-branch bookings; doctor personal plan not consumed.
- **Blocks:** Phase 6 entitlement wiring for booking usage
- **Status:** Open — **recommend clinic-owned metering**

### D-005 — Production hosting for this repo

- Blueprint: Docker + Nginx.
- Cursor Cloud Agent also supports `publish-app` for previews; that path uses platform Postgres via `cursor-app.json`, not Compose.
- **Proposal:** Keep Docker/Compose as the product deployment story; use Cloud Agent preview only if explicitly requested later, without changing the modular monolith design.
- **Status:** Open — **recommend Docker as SoT**

### D-006 — Package name / product slug

- GitHub repo: `pradiptac/docbook`
- Blueprint folder name: `doctor-booking`
- **Proposal:** Keep repo `docbook`; monorepo package names `@docbook/*`
- **Status:** Open — **recommend `@docbook/*`**

## Decided

### D-000 — Follow blueprint phasing

- **Decision:** Implement Prompt 0 → 12 sequentially; one phase per task; no full-app generation in one pass.
- **Date:** 2026-12-15
