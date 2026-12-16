# API Contract

**Status:** Phases 2–11 surfaces implemented under `/api/v1` (mobile consumes the same contract).  
**Validation:** Zod at boundaries. **Docs:** OpenAPI 3.1 **v1.2.0** from Zod via `buildOpenApiDocument()` — `GET /api/v1/openapi`, UI at `/api-docs` (D-025/D-045/D-048+).  
**Partner / HIS / webhook guide:** `docs/INTEGRATIONS.md` (D-042–D-051). Auth: session, `dbk_live_…`, or OAuth `dbk_at_…`. Rate limits: `X-RateLimit-*` / `429 RATE_LIMITED`.

## Conventions

- Consistent error envelope with machine-readable `code`
- Pagination + filtering on list endpoints
- Auth via session/token from chosen provider; never trust role claims from body
- Idempotency keys on booking create and payment/webhook processing

## Groups (logical)

### Auth

`POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `POST /auth/verify-otp` · `GET /me`

Exact paths may follow the chosen auth library; these remain the product surface.

### Doctors / Clinics / Associations / Availability / Appointments / Subscriptions

Highlights (Phases 7–8):

- Discovery: `GET /api/v1/doctors?q&city&speciality`, `GET /api/v1/clinics?q&city`
- Booking contexts: `GET /api/v1/doctors/:slug/booking-contexts`
- Clinic doctors: `GET /api/v1/clinics/:slug/doctors`
- Availability: `GET /api/v1/doctors/:slug/availability?date=YYYY-MM-DD&locationId=&associationId=`
- Holds: `POST /api/v1/appointments/holds` → `POST /api/v1/appointments/holds/:id/confirm`
- Cancel / reschedule: `POST /api/v1/appointments/:id/cancel`, `…/reschedule`
- Family: `GET|POST /api/v1/patients/me/family`
- ABHA: `GET|PUT|DELETE /api/v1/patients/me/abha`
- ABDM care contexts: `GET|POST /api/v1/patients/me/abdm/care-contexts` (`?linkable=1`)
- ABDM consents: `GET|POST /api/v1/patients/me/abdm/consents`, `POST …/consents/:id/revoke`
- Assistant: `POST /api/v1/assistant/booking` (public; discovery suggestions only)
- Analytics: `GET /api/v1/doctors/me/analytics`, `GET /api/v1/clinics/me/analytics`, `GET /api/v1/admin/analytics`
- Lists: `GET /api/v1/appointments/me`, `GET /api/v1/doctors/me/appointments` (`?date=` day queue)
- OPD queue: `GET /api/v1/clinics/me/appointments?date&branchId`, `POST /api/v1/appointments/walk-ins`, `POST /api/v1/appointments/:id/queue` (`check_in`|`start_consult`|`complete`|`no_show`)
- Telemedicine: hold `modality`; `POST /api/v1/appointments/:id/video/join`
- Prescriptions: `GET|POST /api/v1/prescriptions`
- Reviews: `GET|POST /api/v1/reviews` (`target=doctor|clinic`), `POST /api/v1/reviews/:id/report`, `GET /api/v1/doctors/:slug/reviews`, `GET /api/v1/clinics/:slug/reviews`
- Waitlist: `GET|POST /api/v1/waitlist`, `DELETE /api/v1/waitlist/:id` (notify deep-links `/book/:slug?date&startsAt&…&from=waitlist`)
- Lobby (public): `GET /api/v1/public/lobby/:clinicSlug/:branchSlug?date=` (polled ~10s by display board)
- Entitlements: `GET /api/v1/doctors/me/entitlements`, `GET /api/v1/clinics/me/entitlements`
- Payments: `POST /api/v1/payments/appointments/checkout`, `…/subscriptions/checkout`, `GET /api/v1/payments/:id`, `POST …/refund`, `POST /api/v1/payments/razorpay/webhook`
- Invoices: `GET /api/v1/invoices`, `GET /api/v1/invoices/:id`, `GET /api/v1/invoices/:id/pdf`
- Clinic OPD context: `GET /api/v1/clinics/me/opd-context`
- Analytics CSV: same analytics GETs with `?format=csv`
- Admin jobs: `GET /api/v1/admin/jobs`, `GET|POST /api/v1/admin/jobs/:queue`, `POST …/:queue/:jobId/retry`
- Telemedicine join response may include `accessToken` (Twilio) alongside appointment DTO


### Admin (Phase 10, SUPER_ADMIN only)

- `GET /api/v1/admin/overview`
- Verifications: `GET /api/v1/admin/verifications/doctors|clinics`, `POST …/doctors|clinics/:id` (`approve`/`reject`/`suspend`/`under_review`)
- Users: `GET /api/v1/admin/users`, `POST|DELETE /api/v1/admin/users/:id/roles`
- Specialities: `GET|POST /api/v1/admin/specialities`, `PATCH|DELETE …/:id`
- Plans: `GET|POST /api/v1/admin/plans`, `PATCH …/:id`
- Subscriptions: `GET /api/v1/admin/subscriptions`, `POST …/grant`
- Oversight: `GET /api/v1/admin/appointments`, `…/payments`, `…/audit-logs`
- DLT SMS: `GET|PUT|POST /api/v1/admin/dlt/templates`
- Reviews moderation: `GET /api/v1/admin/reviews?flagged=1`, `PATCH /api/v1/admin/reviews/:id` (`hidden`/`flagged`/`kind`)

### Entitlement errors

```json
{
  "code": "PLAN_LIMIT_REACHED",
  "message": "Your current plan limit has been reached.",
  "feature": "max_branches",
  "current": 1,
  "limit": 1,
  "upgradeUrl": "/clinic/subscription/plans"
}
```

## OpenAPI

- Generator: `buildOpenApiDocument()` in `@docbook/validation` (Zod 4 `z.toJSONSchema`, `io: "input"`)
- Document: `GET /api/v1/openapi`
- Interactive UI: `/api-docs` (Scalar CDN)
- Scope: partner-facing discovery, auth/`me`, appointments/OPD/telemedicine, waitlist, lobby, patient/ABHA/ABDM stubs, payments (+ Razorpay webhook), prescriptions, reviews, devices, API keys, outbound webhooks — request + core response schemas from Zod (D-045)
- Decisions: D-025, D-045
- External integrators: `docs/INTEGRATIONS.md`
