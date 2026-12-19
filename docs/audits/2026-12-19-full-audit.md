# Full audit — 19 Dec 2026

Scope: the whole codebase, for **integrity** (security, data, payments),
**functionality** (web and mobile flows) and **design**. Seven reviewers read
the code end to end: security/authz, infra/config/data, business logic, web
UI, mobile/API client, design, and lint. Fixes land in three PRs, one per
phase.

## Phase 1 — integrity and security (web 0.7.1)

### Fixed

| # | Severity | Problem | Fix |
|---|---|---|---|
| S1 | Critical | A partner API key or OAuth token ran with every role of the person who created it, so a key made by an admin could call admin routes (roles, settings, refunds, purge). | Keys and tokens never carry SUPER_ADMIN, and may only call the partner surface below; every other route needs a signed-in session. |
| S2 | High | Key scopes were checked on 1 route of ~120. | Default deny: a route table maps each partner route to its scope (`lib/api-auth.ts`). The proxy stamps the real route on the request, so a client can't choose it. |
| S3 | High | A patient could confirm an online-fee booking without paying (and join its video visit). Unpaid confirmed visits held the slot forever. | Online-fee visits are confirmed only by the payment. Confirm returns 402 `PAYMENT_REQUIRED`; web and mobile now go straight to checkout. Starting checkout keeps the slot for 15 minutes; a late capture is refunded. Video join checks payment. |
| S4 | High | Anyone could type someone else's phone number into their account; that person's later OTP sign-in then landed in the attacker's account. | New `user.phoneVerifiedAt`. OTP sign-in only reaches an account whose number was proven by OTP; an unproven claim is released. Changing the phone in settings clears the mark. OTP user ids are random. |
| S5 | High | Desk staff could attach a walk-in to any existing account by email/phone/id, then read that patient's records and vitals. | A walk-in links to an existing account only if that patient booked this doctor themselves before; otherwise a separate desk record is made. Shared records and vitals open only for visits that went ahead (not held, cancelled or expired). |
| S6 | High | Any clinic owner (even a draft clinic) could order a lab test for any user and push a "lab report" into their health record. | Lab orders need an approved clinic and a visit by that patient at the clinic. |
| S7 | Medium | Partner webhooks could reach internal addresses (cloud metadata, private network) and followed redirects. | Delivery resolves the host and refuses private/reserved addresses; redirects are not followed. |
| S8 / L4 | Medium | Two parallel cancels could each refund (turning a 50% late refund into 100%). | Cancel claims the visit atomically; the loser gets 409. |
| S9 | Medium | OTP attempt limit could be raced. | Attempts are counted atomically before comparing; consuming the code is atomic. |
| S10 | Low | Login/register rate limits keyed on a spoofable `X-Forwarded-For`. | Same client-IP rule as the proxy. |
| S11 | Low | Walk-in idempotency replay returned another doctor's visit. | Replay only after the actor check, and only for the same doctor. |
| S12 | Low | `localhost` and `exp://` origins were trusted with credentials in production. | Only outside production. |
| S14 | Low | ABDM and sandbox-catcher secrets compared with `===`. | Constant-time comparison. |
| L1 | High | A payment webhook that failed mid-way was stored as received; Razorpay's retry then counted as a duplicate, so the payment was never applied. | The ledger reprocesses events that are not PROCESSED/IGNORED, and records FAILED with the error. |
| L10 | Medium | `payment.authorized` was treated as paid. | Only `payment.captured` moves money; any non-pending payment is a duplicate. |
| L6 | Medium | Checkout had no guard for paid visits and used a random key, so retries made new orders. | Paid visits are refused; an open order is reused; web uses a stable key per visit. |
| L7 | Medium | Confirming a hold was not atomic. | Conditional update on `HELD` and not expired. |
| L5 | Medium | Partial-day exceptions (custom hours) were ignored when listing slots. | Slots outside that day's hours are hidden. |
| I1 | Critical | Docker published Postgres (default password) and Redis (no auth) on all interfaces; Docker bypasses the firewall. | Bound to `127.0.0.1`; password from `POSTGRES_PASSWORD`. |
| I2 | High | Deploy started new code before migrations. | `deploy.sh` builds, migrates, starts, then waits for `/api/v1/health`. |
| I3 | High | Without Twilio, production logged OTP codes. | Message bodies and numbers are redacted in production logs. |
| I5 | Medium | Compose passed few env vars (Twilio, Google, S3, CORS never reached the app). | Passed through. |
| I6 | Medium | Email retries never retried, and a push/SMS failure resent the email. | The retry job fails so the queue retries; push/SMS errors are isolated; stale jobs skip. |
| I7 | Medium | Workers had no `error` listener. | Added. |
| I8 | Medium | During a Redis outage, booking requests hung. | Enqueue gives up after 3 s. |
| M1 | Critical | OTP sign-in set an unsigned cookie under the wrong name in production, so mobile and web OTP sessions never worked. | Real Better Auth session, signed cookie, correct name; mobile stores it under that name. |

Also: a cross-clinic patient lookup leak in `engagement/registry.ts`, and all
web lint errors (React 19 rules) are fixed.

### Partner API surface

A partner key or OAuth token may call only these; everything else returns 403
`SESSION_REQUIRED`.

| Scope | Routes |
|---|---|
| `appointments:read` | `GET /appointments/{id}`, `GET /clinics/me/appointments`, `GET /doctors/me/appointments`, `GET /clinics/me/opd-context`, `GET /appointments/{id}/visit-note` |
| `appointments:write` | `POST /appointments/holds`, `POST /appointments/holds/{id}/confirm`, `POST /appointments/{id}/reschedule`, `POST /appointments/{id}/cancel`, `PUT /appointments/{id}/visit-note` |
| `queue:write` | `POST /appointments/{id}/queue`, `POST /appointments/walk-ins` |
| `payments:read` | `GET /payments/{id}`, `GET /invoices`, `GET /invoices/{id}`, `GET /invoices/{id}/pdf` |

### Needs you (not fixable in code)

- Set `POSTGRES_PASSWORD` only on a fresh database volume; on the live server
  the existing password stays `docbook` until you change it inside Postgres.
  The port is now loopback-only either way.
- Set `TWILIO_*` to deliver OTP SMS; until then OTP sign-in can't work in
  production.
- Set `DOCBOOK_DATA_KEY` (separate from `BETTER_AUTH_SECRET`) before storing
  more secrets in Settings.
- Most admin Settings values (Razorpay, Twilio, email) are still read from the
  environment, not the Settings page (I4). Set them in `.env` for now.
- GST on consultation fees (L24) needs your confirmation.

### Known, not changed

- Push tokens move to whoever signs in on the device (intended).
- Seed overwrites admin-edited catalogue rows (I9): don't run `db:seed` on deploy.
- Hard deletes cascade to payments/prescriptions (I11); erasure anonymises instead.
- `pnpm audit` highs come from Prisma CLI tooling and an unused mysql2 peer.
