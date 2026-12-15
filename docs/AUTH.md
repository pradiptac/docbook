# Authentication & Authorisation (Phase 2)

**Partner / HIS auth:** session cookies, `Authorization: Bearer dbk_live_…` API keys (D-043), or OAuth2 access tokens `dbk_at_…` from client_credentials (D-048). Credential management is session-only. Outbound webhooks: D-044 — `docs/INTEGRATIONS.md`.

## Provider

**Better Auth** with Prisma adapter (PostgreSQL). Password hashing uses Better Auth’s provider-supported **scrypt** (Node `crypto.scrypt`). Blueprint allows Argon2id *or* provider-supported hashing — see D-007.

## Endpoints

| Method | Path | Notes |
| --- | --- | --- |
| `*` | `/api/auth/[...all]` | Better Auth handler |
| `POST` | `/api/v1/auth/register` | Zod-validated signup; rejects client `roles`; provisions PATIENT |
| `POST` | `/api/v1/auth/login` | Rate-limited sign-in |
| `POST` | `/api/v1/auth/logout` | Clears session |
| `GET` | `/api/v1/me` | Session + roles + profile ids |
| `GET` | `/api/v1/patients/[userId]` | Ownership check example |

## Provisioning

On user create (`databaseHooks.user.create.after`):

1. Upsert `UserRole` = `PATIENT`
2. Upsert `PatientProfile`
3. Write `AuditLog` `user.provisioned`

## Authorisation rules

- Roles are resolved server-side from `user_role` only.
- Client-supplied `roles` on register → `ROLE_ESCALATION_REJECTED`.
- Resource access: owner or `SUPER_ADMIN` (`requireUserResourceAccess`).
- Rate limits on register/login via `takeRateLimitAsync` (Redis when `REDIS_URL` is set; in-process memory fallback) — D-032.
- General `/api/v1` IP rate limits + per-API-key quotas; partner CORS via `DOCBOOK_CORS_ORIGINS` — D-047.
- OAuth2 client_credentials: `POST /api/v1/oauth/token` → Bearer `dbk_at_…` — D-048.
- Login UI honours same-origin `?next=` redirect after sign-in (open-redirect safe) — D-038.

## UI shells

- `/register`, `/login`, `/patient` (role-aware gate)
