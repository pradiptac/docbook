# Expo mobile

**Status:** Phase 11 + Expo push device registration (post-12 track 2).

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
| Auth | `/(auth)/login`, `/(auth)/register` — email/password, phone OTP, Google OIDC (same backends as web). Patients are always free. |
| Brand | Unique Docbook mark (appointment book + medical plus) in app icon / adaptive icons; mint native splash + animated JS splash (pulse rings → logo spring → wordmark) on launch. |
| Patient | Home, Search, Doctor detail, Book, Visits, Family, Account |
| Doctor | Doctor tab + schedule list (when `DOCTOR` role present) |
| Clinic | Clinic tab OPD day queue + walk-ins (when `CLINIC_OWNER` / `CLINIC_STAFF`) |
| Admin | Lightweight Super Admin home (overview / jobs / tickets) when `SUPER_ADMIN` |
| Payments | Paid bookings: sandbox simulate-capture or open `/pay/:id` Razorpay Checkout via WebBrowser |
| Push | Registers Expo push token via `POST /api/v1/devices` after login (physical device + permission) |

## Push notes

- Tokens stored in `user_device`; confirm/cancel booking emails also trigger Expo push when devices exist.
- Set `PUSH_PROVIDER=console` to log instead of calling Expo’s HTTP API.
- Simulators typically cannot obtain a real Expo push token.

## Packages

- `packages/api-client` — credentialed typed client used by mobile
- Server: `expo()` Better Auth plugin + `docbook://` / Expo origins in `trustedOrigins`
