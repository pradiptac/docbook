# Docbook installation manual

India-first doctor discovery, appointment booking, and clinic SaaS.

This guide covers **local development**, **production Docker**, **mobile (Expo)**, and **first-time admin / smoke checks**.

Related docs: [DEPLOYMENT.md](./DEPLOYMENT.md) · [MOBILE.md](./MOBILE.md) · [WORKERS.md](./WORKERS.md) · [ADMIN.md](./ADMIN.md)

---

## 1. Requirements

| Tool | Version / notes |
| --- | --- |
| Node.js | **22.x** recommended (matches CI / Cloud Agents) |
| pnpm | **10.33.4** (see root `packageManager`) |
| Docker | Optional locally; **required** for Compose Postgres/Redis and prod stack |
| PostgreSQL 16 | Via Compose or any instance matching `.env.example` |
| Redis 7 | Optional for workers / distributed rate limits |
| Expo Go / device | For `apps/mobile` |

Install pnpm if needed:

```bash
corepack enable
corepack prepare pnpm@10.33.4 --activate
```

---

## 2. Clone and install

```bash
git clone https://github.com/pradiptac/docbook.git
cd docbook
cp .env.example .env
pnpm install
```

Edit `.env` before starting auth-heavy flows:

- Set `BETTER_AUTH_SECRET` to ≥32 random characters.
- Keep `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, and `BETTER_AUTH_URL` aligned with how you run the app (defaults target `localhost:3000` + Compose Postgres).

Also copy env into the web app when you use Next local env files:

```bash
# Optional — Next also reads apps/web/.env.local
cp .env apps/web/.env.local
```

---

## 3. Database (local)

### Option A — Docker Compose (recommended)

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
# Starts Postgres :5432 and Redis :6379
```

Default URL (already in `.env.example`):

```text
postgresql://docbook:docbook@localhost:5432/docbook?schema=public
```

### Option B — Existing Postgres

Point `DATABASE_URL` at your instance and ensure the `docbook` database exists.

### Migrate and seed

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

Seed creates catalogues (specialities, qualifications, states, …), Free/Basic/Pro plans, notification templates, and SEO pages. If `DOCBOOK_SUPER_ADMIN_EMAIL` is set **and** that user already exists, seed grants `SUPER_ADMIN`.

---

## 4. Run the web app (development)

```bash
pnpm --filter @docbook/web dev
# → http://localhost:3000
```

Or from the repo root (Turbo):

```bash
pnpm dev
```

### Useful URLs

| Path | Purpose |
| --- | --- |
| `/` | Patient home + search |
| `/search` | Find care |
| `/login` · `/register` | Auth (patients always free) |
| `/register/doctor` | Doctor onboarding wizard |
| `/register/clinic` | Clinic onboarding wizard |
| `/doctor/[slug]` · `/clinic/[slug]` | Public landings (APPROVED) |
| `/doctor` · `/clinic` | Practitioner dashboards |
| `/admin` | Super Admin (requires role) |
| `/api/v1/health?deep=1` | Health + DB check |

### Health check

```bash
curl -sS "http://localhost:3000/api/v1/health?deep=1"
```

Expect `"status":"ok"` and `"database":"up"`.

---

## 5. Run mobile (Expo)

Requires the web API running (same machine or LAN).

```bash
# Terminal A
pnpm --filter @docbook/web dev

# Terminal B
EXPO_PUBLIC_API_URL=http://localhost:3000 pnpm --filter @docbook/mobile start
```

On a **physical device**, set `EXPO_PUBLIC_API_URL` to your computer’s LAN URL (e.g. `http://192.168.1.20:3000`) and ensure that origin is allowed for Better Auth (`DOCBOOK_CORS_ORIGINS` / trusted origins as needed).

### EAS builds (store / preview)

```bash
cd apps/mobile
npx eas-cli@latest login          # or export EXPO_TOKEN
npx eas-cli@latest init           # writes real extra.eas.projectId into app.json
npx eas-cli@latest build --profile preview
```

Profiles live in `apps/mobile/eas.json` (`development`, `preview`, `production`). Push registration skips the scaffold placeholder projectId until `eas init` replaces it. See [MOBILE.md](./MOBILE.md).

---

## 6. Optional workers

Without Redis, hold expiry and email still work in a limited in-process / sync mode.

With Redis (Compose already exposes `:6379`):

```bash
# in .env
REDIS_URL=redis://localhost:6379

pnpm workers:dev
```

Details: [WORKERS.md](./WORKERS.md).

---

## 7. Production (Docker + Nginx)

Source of truth: Compose `--profile prod` ([DEPLOYMENT.md](./DEPLOYMENT.md)).

```bash
cp .env.example .env
# Required at minimum:
#   BETTER_AUTH_SECRET
#   NEXT_PUBLIC_APP_URL / BETTER_AUTH_URL  (public HTTPS origin behind Nginx)

docker compose -f infrastructure/docker/docker-compose.yml --profile prod up -d --build
```

Then apply migrations against the Compose Postgres (from host or a one-off job):

```bash
DATABASE_URL=postgresql://docbook:docbook@localhost:5432/docbook?schema=public \
  pnpm db:migrate && pnpm db:seed
```

- Nginx listens on **:80** and proxies to `web:3000`.
- TLS is stubbed in `infrastructure/docker/nginx.conf` (mount certs and enable the 443 block).

```bash
curl -sS "http://localhost/api/v1/health?deep=1"
```

### Production secrets (when going live)

| Variable | When |
| --- | --- |
| `BETTER_AUTH_SECRET` | Always |
| `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` | Always |
| `DATABASE_URL` | Always |
| `DOCBOOK_DATA_KEY` | Recommended (webhook secret encryption) |
| `DOCBOOK_SANDBOX_CATCHER_SECRET` | Prod if sandbox catcher enabled |
| `RAZORPAY_*` + `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Live payments |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google sign-in |
| `RESEND_API_KEY` / `EMAIL_FROM` | Real email (else console) |
| `TWILIO_*` | SMS / WhatsApp / telemedicine video |
| `ABDM_*` | ABDM callbacks |
| `DOCBOOK_CORS_ORIGINS` | Partner browser CORS |
| `REDIS_URL` | Workers / distributed limits |

Local/dev may omit most of these; providers fall back to console/sandbox. Full checklist: [DEPLOYMENT.md](./DEPLOYMENT.md).

---

## 8. First-time setup checklist

1. **Install** deps and start Postgres (`pnpm install`, Compose, migrate, seed).
2. **Web** — open `http://localhost:3000`, search Bengaluru doctors from seed data.
3. **Register a patient** — `/register` (3-step wizard).
4. **Doctor / clinic** — `/register/doctor` or `/register/clinic`, complete onboarding (maps location required).
5. **Super Admin** — set `DOCBOOK_SUPER_ADMIN_EMAIL`, register that email, re-run `pnpm db:seed`, open `/admin` and approve verifications.
6. **Book** — from a public `/doctor/[slug]` page (APPROVED profiles only).
7. **Optional** — Google OIDC, Razorpay, Twilio, Resend when you leave sandbox mode.

---

## 9. Common troubleshooting

| Symptom | Fix |
| --- | --- |
| `database: "down"` on health | Postgres not running or wrong `DATABASE_URL` |
| Auth / session oddities | `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` must match the browser origin |
| Mobile cannot reach API | Use LAN IP in `EXPO_PUBLIC_API_URL`; allow origin for auth |
| Doctor/clinic page 500 on OG | Ensure you are on current `main` (OG `runtime` removed for Next `cacheComponents`) |
| Push never registers | Replace EAS placeholder via `eas init`; use a physical device |
| Prod payments refuse to start | Set full `RAZORPAY_*` — production will not silent-fallback to sandbox |
| No admin access | Seed after the user exists; check `DOCBOOK_SUPER_ADMIN_EMAIL` |

---

## 10. Workspace map

```text
apps/web                 Next.js App Router (API + portals)
apps/mobile              Expo Router client
packages/database        Prisma 7 + migrations + seed
packages/business-logic  Domain services
packages/i18n            en + 9 Indic locales
packages/api-client      Shared typed HTTP client
infrastructure/docker    Compose, Nginx, Dockerfiles
docs/                    Product + ops documentation
```

Verify after install:

```bash
pnpm --filter @docbook/web typecheck
pnpm --filter @docbook/business-logic test
```
