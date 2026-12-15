# Docbook

Multi-tenant doctor discovery, appointment booking, and clinic SaaS (India-first).

## Stack (locked)

- pnpm workspaces + Turborepo
- `apps/web` — Next.js App Router + TypeScript + Tailwind + shadcn/ui
- `apps/mobile` — Expo + Expo Router
- `packages/database` — Prisma 7 + PostgreSQL
- Auth (Phase 2+) — **Better Auth**

## Status

Phases 0–4 complete (monorepo, Better Auth, doctor + clinic onboarding). See [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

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
