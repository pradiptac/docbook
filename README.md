# DoctorX

Multi-tenant doctor discovery, appointment booking, and clinic SaaS (India-first). `docbook` is the code name used by the repository, packages and settings.

## Stack (locked)

- pnpm workspaces + Turborepo
- `apps/web` — Next.js App Router + TypeScript + Tailwind + shadcn/ui
- `apps/mobile` — Expo + Expo Router
- `packages/database` — Prisma 7 + PostgreSQL
- Auth (Phase 2+) — **Better Auth**

## Status

Phases 0–12 MVP complete (auth → booking → payments → admin → Expo → notifications/SEO/Docker). See [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

## Installation

Full guide (local, Docker prod, mobile/EAS, admin bootstrap, troubleshooting): **[docs/INSTALLATION.md](docs/INSTALLATION.md)**.

Deployment deep-dive: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) · Workers: [docs/WORKERS.md](docs/WORKERS.md) · Mobile: [docs/MOBILE.md](docs/MOBILE.md).

## Quick start

```bash
# Postgres (Docker)
docker compose -f infrastructure/docker/docker-compose.yml up -d

# Or use any local Postgres matching .env.example
cp .env.example .env

pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed

pnpm --filter @docbook/web dev
# http://localhost:3000
# Doctor onboarding: /register/doctor
# Clinic onboarding: /register/clinic
# Public profiles (APPROVED only): /doctor/[slug], /clinic/[slug]

pnpm --filter @docbook/mobile start

# Optional workers (requires REDIS_URL — compose starts redis on :6379)
# REDIS_URL=redis://localhost:6379 pnpm workers:dev
```

## Workspace layout

```text
apps/web
apps/mobile
packages/database
packages/validation
packages/shared-types
packages/api-client
packages/business-logic
packages/config
infrastructure/docker
docs/
```
