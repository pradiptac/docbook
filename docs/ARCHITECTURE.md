# Architecture

## Style

**Modular monolith** inside Next.js (App Router) for web + API. Domain logic lives in service modules, not React components or thin route handlers.

```text
Route Handler → Auth → Authz → Zod validation → Domain Service → Prisma → PostgreSQL
```

Expo mobile and Next.js web consume the same versioned REST API under `/api/v1`. External HIS/partners use the same surface with session, Bearer API keys (D-043), OAuth client credentials (D-048), outbound webhooks (D-044), rate limits / CORS (D-047), ABDM callbacks (D-049), e-invoice IRN (D-050), and sandbox tenants (D-051) — see `docs/INTEGRATIONS.md`.

## Target monorepo

```text
doctor-booking/
├── apps/web          # Next.js App Router + Tailwind + shadcn/ui
├── apps/mobile       # Expo + Expo Router + TypeScript
├── packages/database # Prisma schema + migrations + client
├── packages/validation
├── packages/shared-types
├── packages/api-client
├── packages/business-logic  # domain services (entitlements, booking, …)
├── packages/config
├── workers/          # BullMQ jobs when async work is required
├── infrastructure/   # Docker, Nginx
└── docs/
```

Package manager: **pnpm workspaces + Turborepo**.

## Domain modules (services)

Authentication/users · Patient profiles · Doctor profiles · Clinics/branches · Doctor–clinic associations · Availability/schedules · Appointments · Payments · Subscriptions/entitlements · Notifications · Reviews · Administration · Audit logs

## Data

- PostgreSQL (single primary DB for MVP)
- Prisma ORM and migrations
- Timestamps in UTC; practice locations store IANA TZ (`Asia/Kolkata` for India)

## Auth

Central `User` with roles: `PATIENT`, `DOCTOR`, `CLINIC_OWNER`, `CLINIC_STAFF`, `SUPER_ADMIN`.  
**Provider: Better Auth** (see `DECISIONS.md` D-001 and `AUTH_SPIKE.md`). Prisma **7.x** pinned for the official adapter.

## Payments & files

- Razorpay behind a provider abstraction; webhooks are source of truth
- S3-compatible storage (Cloudflare R2 preferred) for verification docs / invoices

## Deployment (target)

Docker-based deploy behind Nginx (blueprint). Local: Docker Compose PostgreSQL.

### Cloud Agent note

This repository currently runs in a Cursor Cloud Agent environment without a finished environment build or Docker-in-path guarantee. Phase 1 should still introduce Compose for local Postgres. Production hosting beyond Cloud Agent preview is out of Phase 0 and tracked in `DECISIONS.md`.

## Non-goals for architecture

- Microservices / NestJS split (later only if scale requires)
- Frontend-only feature gating
- Doctor identity duplicated per clinic
