# Expo mobile

**Status:** Phase 11 implemented (basic patient + doctor flows).

## Principles

1. **Shared API only** — no Prisma or business-logic in the app; all calls go to `/api/v1` (+ Better Auth `/api/auth`).
2. **Role-aware** — tabs and screens branch from server `GET /api/v1/me` roles.
3. **Auth** — `@better-auth/expo` + SecureStore (`scheme: docbook`); cookies attached via `authClient.getCookie()` into `@docbook/api-client`.

## Run

```bash
# Terminal A — API
pnpm --filter @docbook/web dev

# Terminal B — Expo
EXPO_PUBLIC_API_URL=http://localhost:3000 pnpm --filter @docbook/mobile start
```

On a physical device, set `EXPO_PUBLIC_API_URL` to your machine’s LAN URL (and ensure Better Auth `trustedOrigins` allows it).

## Screens

| Area | Routes |
| --- | --- |
| Auth | `/(auth)/login`, `/(auth)/register` |
| Patient | Home, Search, Doctor detail, Book, Visits, Family, Account |
| Doctor | Doctor tab + schedule list (when `DOCTOR` role present) |
| Deferred | Clinic console, Super Admin, push, Razorpay Checkout UI |

## Packages

- `packages/api-client` — credentialed typed client used by mobile
- Server: `expo()` Better Auth plugin + `docbook://` / Expo origins in `trustedOrigins`
