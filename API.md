# DoctorX API guide

This is the developer guide to the DoctorX HTTP API. The top part is written by hand. The index at the bottom is generated from the route files and is refreshed by `pnpm -s api:catalog`.

Project rule: any change that adds, changes or removes an endpoint runs `pnpm -s api:catalog` in the same PR. Update the hand-written part when authentication or conventions change.

## What the API is

- One JSON API, served by the Next.js web app (`apps/web/src/app/api/**/route.ts`). The web app, the Expo mobile app, the workers and partner systems (clinic HIS, labs) all use it.
- Business rules live in `packages/business-logic`. Route handlers validate input (Zod schemas in `packages/validation`), check access, call a service and return JSON.
- Typed client: `@docbook/api-client` (`packages/api-client`). The web app and the mobile app both call the API through it.

## Base URL and versioning

| Item | Value |
| --- | --- |
| Base path | `/api/v1` on the web app's origin (for example `http://localhost:3000/api/v1` in development) |
| Sign-in handler | `/api/auth/*` (Better Auth; not versioned) |
| OpenAPI 3.1 JSON | `GET /api/v1/openapi` |
| Interactive docs | `/api-docs` (Scalar) |
| Health | `GET /api/v1/health` (checks the database; `?shallow=1` skips that) |

There is one version, `v1`. Changes are additive where possible. A breaking change to a partner endpoint bumps the OpenAPI `info.version` (see `docs/OPENAPI.md`).

## Authentication

| Method | How | Used by |
| --- | --- | --- |
| Session cookie | Sign in through `/api/auth/*` or `POST /api/v1/auth/login`. The browser sends the cookie. The mobile app stores the cookie in SecureStore and `@docbook/api-client` sends it in the `cookie` header (`getCookie` option). | Web app, mobile app |
| API key | `Authorization: Bearer dbk_live_…`. Created by a clinic owner or doctor at `/clinic/api-keys` or `/doctor/api-keys`. The secret is shown once; only a hash is stored. The key acts as the user who created it. | Partner systems |
| OAuth2 client credentials | Create a client at `/clinic/oauth-clients` or `/doctor/oauth-clients`, then `POST /api/v1/oauth/token` with `grant_type=client_credentials`. Call the API with `Authorization: Bearer dbk_at_…`. | Partner systems |
| Provider signature | Inbound webhooks (Razorpay, Twilio, ABDM and the WhatsApp inbound hook) are verified by the provider's signature. | Providers |
| Shared secret | Sandbox and internal worker endpoints need a secret header. | Workers, sandbox |

Only endpoints marked "Session or API key/OAuth" in the index accept bearer tokens. Managing keys, OAuth clients and webhooks needs a session; a bearer token cannot create more credentials.

Signing up takes two calls. `POST /auth/register/code` sends one code to the email and a different one to the mobile number, and `needed` says which ones were sent. `POST /auth/register` then takes them as `emailCode` and `phoneCode`, and the account starts with both verified. A missing code answers `CODE_REQUIRED`. When the server has no mail (or SMS) account set up, that code is not asked for and the address (or number) stays unverified.

`POST /auth/otp/request` sends no SMS to a number without an account (`404 ACCOUNT_NOT_FOUND`) or one that was typed but never verified (`409 PHONE_NOT_VERIFIED`). `/auth/password-reset` sets a new password with a code and ends every session. Email and mobile changes (`/me/email`, `/me/phone`) need a session and are refused while an admin is logged in as the person.

### Roles

Roles come from the `user_role` table on the server. A role sent in a request body is rejected (`ROLE_ESCALATION_REJECTED`).

| Role | Who |
| --- | --- |
| `PATIENT` | Every signed-up user. Also covers family members they manage. |
| `DOCTOR` | Verified doctors. |
| `DOCTOR_ASSISTANT` | A doctor's PA or assistant, invited by the doctor; works for that doctor only. |
| `CLINIC_OWNER` | Owns one or more clinics and branches. |
| `CLINIC_STAFF` | Clinic staff with permissions set by the owner (for example `queue:manage`). |
| `TOURISM_COORDINATOR` | Coordinates medical tourism cases assigned to them. Given by a Super Admin; opens no admin route. |
| `TOURISM_PARTNER` | Owner of an approved travel business. Given on approval and removed on suspension; the approval is checked again on every request, so the role alone opens nothing. |
| `SUPER_ADMIN` | DoctorX operators. Admin routes are not in the public OpenAPI document. |

Some checks go beyond roles. Examples: a doctor sees a patient's health record only after a real visit with that patient; a caregiver sees a parent's data only after the parent agrees; family sharing needs consent.

Travel care sharing (medical tourism): a patient can let one verified doctor, or the verified doctors of one clinic, open the health record files they list, until a date. It opens those files only. Every route under `/api/v1/tourism` answers 404 while the feature is off, except `my-consents`, where people list and stop their own sharing. An admin signed in as someone else gets 403 when sharing or listing records for travel care, and cannot open files through it.

Travel care requests (medical tourism): staff write a request to a doctor, clinic or lab, and `provider-requests` returns it to that provider only after the patient has approved that exact text (`requests/{id}/approval`). Clinic and lab staff need to be the owner or have `queue:manage`. Prices are whole paise. A stale estimate id (`optionId`, `replaces`) answers 409, so a price that just changed is never chosen by accident. Choosing an estimate creates no booking or payment. `lastDay` in the answer of `cases/{id}/requests`, and `lastDays` by request id in `cases/{id}/partner-requests`, give the date to show in the text the patient agrees to; approving sends `textVersion`, `textLanguage` and `confirmed: true`. Withdrawn, expired, closed or never approved requests, and suspended providers, all answer the same 404. The patient and provider routes refuse an admin signed in as someone else with 403.

Coordination fee (medical tourism): `GET cases/{id}/fee` gives the patient and staff the `offer` (price, GST, refund shares) and the fees paid; helpers get `null`. `POST` needs the offer's `key`, so a changed price is a 409 and never a surprise; called again it returns the same payment, which is paid like any other (`/pay/{paymentId}`). Amounts are whole paise. `admin/tourism-fees` is for Super Admins and works while medical tourism is off.

Travel partners and trip plan (medical tourism): `partner` is the caller's own travel business; its documents come back as a download with `nosniff`, for the owner and Super Admins only. `partner/requests` returns a request only after the patient approved that exact text (`partner-requests/{id}/approval`), without the treatment, case, patient name or any provider; `phone` is filled only while the patient shares it. Suspended, withdrawn, expired, closed or never approved all answer the same 404. Trip plan times are sent as `local` (`YYYY-MM-DDTHH:mm`) with an IANA `zone` and stored in UTC; a time the clocks skip answers `TIME_SKIPPED`, one they show twice needs `twice` (`first` or `second`). Changes to an entry carry its `version`; a stale one answers 409.

## Requests and responses

- Request and response bodies are JSON (`content-type: application/json`). File uploads use `multipart/form-data`. Every document and photo is checked by its content, not its name: photos are redrawn, and a PDF that holds scripts, start commands or other files is refused with 400 `UNSAFE_FILE` (`FILE_LOCKED` for a password, `INVALID_FILE` when damaged, `INVALID_FILE_TYPE` for anything else).
- Money is in paise (integers), for example `consultationFeePaise`.
- Private responses send `cache-control: private, no-store`.

### Errors

Errors return a JSON body with a machine-readable code and a matching HTTP status:

```json
{ "code": "VALIDATION_ERROR", "message": "Readable message", "details": { } }
```

| Status | Meaning |
| --- | --- |
| 400 | Validation failed (`details` may list the fields) |
| 401 | Not signed in (`UNAUTHORIZED`) |
| 403 | Signed in but not allowed (wrong role, missing consent, missing scope such as `SCOPE_DENIED`) |
| 404 | Not found, or not visible to this user |
| 409 | Conflict with the current state (for example a slot already taken) |
| 410 | Expired (for example a share link or a hold) |
| 429 | Rate limited (`RATE_LIMITED`) |
| 402 | Plan limit reached (`PLAN_LIMIT_REACHED`, see below) |
| 503 | A provider (payments, SMS, video) is not available |

Plan limits return `402` with extra fields: `{ "code": "PLAN_LIMIT_REACHED", "feature": "max_branches", "current": 1, "limit": 1, "upgradeUrl": "…" }`.

`@docbook/api-client` turns any error into an `ApiClientError` with `status`, `code` and `details`.

### Rate limits

| Layer | Default | Key |
| --- | --- | --- |
| Sign-in, sign-up, OTP | Per action limits | IP and action |
| All `/api/v1/*` | 120 requests per 60 s (`API_RATE_LIMIT`, `API_RATE_WINDOW_MS`) | Client IP |
| API keys | 600 requests per 60 s (`API_KEY_RATE_LIMIT`, `API_KEY_RATE_WINDOW_MS`) | Key |

Some public and write endpoints have their own tighter limits (booking holds, public forms, share links). Responses carry `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset`. Over the limit you get `429` with `Retry-After`. Limits use Redis when `REDIS_URL` is set, otherwise memory.

### Lists and pagination

- Most patient, doctor and clinic lists return a bounded list (newest first) without paging.
- Admin lists (`/api/v1/admin/users`, `/doctors`, `/clinics`, `/appointments`, CMS media) take `?page=` and `?pageSize=` (10, 25, 50 or 100) and return a total.
- Filters are query parameters, for example `GET /api/v1/doctors?q=&city=&speciality=`.
- Analytics endpoints accept `?format=csv` for a CSV download.

### Booking and payments safety

- Booking is two steps: `POST /api/v1/appointments/holds` reserves a slot for a short time, then `POST /api/v1/appointments/holds/{id}/confirm` books it.
- Booking and checkout calls take an `idempotencyKey` so a retried request does not book or charge twice. Payment webhooks are processed once per event.

### Dates, times and time zone

- Timestamps are ISO 8601 strings in UTC (for example `2026-12-27T04:30:00.000Z`).
- Calendar days are IST (Asia/Kolkata) day strings in `YYYY-MM-DD` form, for example `?date=2026-12-27`. A "day" always means the IST day, not the UTC day.
- Where a response includes a ready-made label for people, dates are `dd/mm/yyyy` (for example `dayLabel: "27/12/2026"`). Every date shown in the apps uses `dd/mm/yyyy`.

## Adding or changing an endpoint

1. Add or edit `apps/web/src/app/api/v1/<path>/route.ts`. Export `GET`, `POST`, `PATCH`, `PUT` or `DELETE`.
2. Write a short `/** … */` comment directly above each handler. Its first sentence becomes the one-line summary in the index below; the whole comment goes into `docs/API_REFERENCE.md` and OpenAPI.
3. Check access with the shared helpers (`requireAuthedUser`, `requireSessionUser`, `meRoute`, role lists). The catalogue reads them to fill the access column.
4. Validate input with a Zod schema from `packages/validation`. Put business rules in `packages/business-logic`, with tests.
5. Add a typed method to `@docbook/api-client` if the web or mobile app will call it.
6. Run `pnpm -s api:catalog`. It rewrites `docs/API_REFERENCE.md`, the index block in this file and `packages/validation/src/api-catalog.generated.ts`. Commit all three.
7. Update `FEATURES.md` if users can see the change.

`apps/web/src/lib/api-catalog.test.ts` fails when any of the three generated outputs is out of date. `packages/validation/src/api-catalog.test.ts` fails when a non-admin route is missing from OpenAPI.

## Other documents

| Document | What it covers |
| --- | --- |
| [docs/API_REFERENCE.md](docs/API_REFERENCE.md) | Every endpoint with its full description (generated) |
| [docs/API_CONTRACT.md](docs/API_CONTRACT.md) | Conventions and the main endpoint groups |
| [docs/OPENAPI.md](docs/OPENAPI.md) | How the OpenAPI document is built and extended |
| [docs/AUTH.md](docs/AUTH.md) | Sign-in, sessions, roles |
| [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) | Partner keys, OAuth, outbound webhooks, rate limits |
| [docs/PAYMENTS.md](docs/PAYMENTS.md) | Razorpay checkout, refunds, payouts |
| [docs/APPOINTMENT_ENGINE.md](docs/APPOINTMENT_ENGINE.md) | Slots, holds, queues |
| [docs/TELEMEDICINE.md](docs/TELEMEDICINE.md) | Video visits |
| [docs/ABDM.md](docs/ABDM.md) | ABHA and ABDM flows |
| [docs/MOBILE.md](docs/MOBILE.md) | How the mobile app uses the API |
| [FEATURES.md](FEATURES.md) | What each feature does and where it lives |

## Endpoint index

<!-- api:index:start -->
<!-- Generated by scripts/api-catalog.mjs. Do not edit inside these markers. -->

1020 operations on 752 paths. Full table with longer descriptions: [docs/API_REFERENCE.md](docs/API_REFERENCE.md).

### ABDM / ABHA

- `POST /api/v1/abdm/callbacks/{kind}` · Public · ABDM HIU/HIP inbound callbacks (D-049).

### Admin

- `GET /api/v1/admin/analytics` · Session or API key/OAuth (SUPER_ADMIN) · List or read analytics
- `GET /api/v1/admin/analytics/digest` · Session or API key/OAuth (SUPER_ADMIN) · This week's admin digest (numbers, alerts and the email text) for preview.
- `POST /api/v1/admin/analytics/digest` · Session or API key/OAuth (SUPER_ADMIN) · "Send now to me": emails the current digest to the signed-in Super Admin only.
- `GET /api/v1/admin/analytics/report` · Session or API key/OAuth (SUPER_ADMIN) · Admin → Analytics report for the last days days (7–365).
- `GET /api/v1/admin/api-keys` · Signed-in session (SUPER_ADMIN) · List or read api keys
- `POST /api/v1/admin/api-keys` · Signed-in session (SUPER_ADMIN) · Create api key
- `POST /api/v1/admin/api-keys/{id}/revoke` · Signed-in session (SUPER_ADMIN) · Revoke api key
- `GET /api/v1/admin/appointments` · Session or API key/OAuth (SUPER_ADMIN) · List or read appointments
- `GET /api/v1/admin/articles` · Signed-in session (SUPER_ADMIN) · Super Admin: all health articles by status, with title search q.
- `POST /api/v1/admin/articles` · Signed-in session (SUPER_ADMIN) · Super Admin: write an editorial article (draft).
- `GET /api/v1/admin/articles/{id}` · Signed-in session (SUPER_ADMIN) · Get one article
- `PUT /api/v1/admin/articles/{id}` · Signed-in session (SUPER_ADMIN) · Super Admin: edit any article, including published ones.
- `POST /api/v1/admin/articles/{id}/decision` · Signed-in session (SUPER_ADMIN) · Super Admin: publish, request_changes (with a note), archive or unpublish.
- `GET /api/v1/admin/audit-logs` · Session or API key/OAuth (SUPER_ADMIN) · List or read audit logs
- `GET /api/v1/admin/backups` · Session or API key/OAuth (SUPER_ADMIN) · Super Admin: whether backups are up to date, the last test restore, and the last 500 runs.
- `GET /api/v1/admin/branding/assets` · Signed-in session (SUPER_ADMIN) · List or read assets
- `POST /api/v1/admin/branding/assets` · Signed-in session (SUPER_ADMIN) · Create asset
- `DELETE /api/v1/admin/branding/assets` · Signed-in session (SUPER_ADMIN) · Remove assets
- `GET /api/v1/admin/care-plans` · Signed-in session (SUPER_ADMIN) · Super Admin: patient care plans with live subscriber counts and payout totals.
- `POST /api/v1/admin/care-plans` · Signed-in session (SUPER_ADMIN) · Super Admin: create a care plan.
- `PUT /api/v1/admin/care-plans/{id}` · Signed-in session (SUPER_ADMIN) · Super Admin: edit a care plan (turn it off with isActive: false).
- `GET /api/v1/admin/care-plans/subscribers` · Signed-in session (SUPER_ADMIN) · Super Admin: care plan subscribers, ?planId= for one plan.
- `GET /api/v1/admin/clinics` · Session or API key/OAuth (SUPER_ADMIN) · List or read clinics
- `POST /api/v1/admin/clinics` · Signed-in session (SUPER_ADMIN) · Create clinic
- `GET /api/v1/admin/clinics/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Get one clinic
- `PATCH /api/v1/admin/clinics/{id}` · Signed-in session (SUPER_ADMIN) · Update clinic
- `GET /api/v1/admin/clinics/{id}/logo` · Signed-in session (SUPER_ADMIN) · Super admin: view, replace or remove a clinic's logo.
- `PUT /api/v1/admin/clinics/{id}/logo` · Signed-in session (SUPER_ADMIN) · Save logo for a clinic
- `DELETE /api/v1/admin/clinics/{id}/logo` · Signed-in session (SUPER_ADMIN) · Remove logo for a clinic
- `GET /api/v1/admin/cms/builder` · Session or API key/OAuth (SUPER_ADMIN) · Pages the builder can open.
- `POST /api/v1/admin/cms/builder` · Signed-in session (SUPER_ADMIN) · Create a page from a starter template.
- `GET /api/v1/admin/cms/builder/{slug}` · Session or API key/OAuth (SUPER_ADMIN) · Get one builder
- `POST /api/v1/admin/cms/builder/{slug}` · Signed-in session (SUPER_ADMIN) · Publish, schedule, snapshot, restore, page settings or preview link.
- `PUT /api/v1/admin/cms/builder/{slug}` · Signed-in session (SUPER_ADMIN) · Save the draft (autosave).
- `DELETE /api/v1/admin/cms/builder/{slug}` · Signed-in session (SUPER_ADMIN) · Delete builder
- `GET /api/v1/admin/cms/builder/{slug}/insights` · Session or API key/OAuth (SUPER_ADMIN) · Section views, clicks and A/B results for the builder's Insights panel.
- `GET /api/v1/admin/cms/builder/{slug}/revisions` · Session or API key/OAuth (SUPER_ADMIN) · List or read revisions for a builder
- `GET /api/v1/admin/cms/builder/data-options` · Session or API key/OAuth (SUPER_ADMIN) · Options for builder pickers: ?source=speciality|city|doctor|clinic&q=&values=a,b
- `GET /api/v1/admin/cms/frontpage` · Session or API key/OAuth (SUPER_ADMIN) · List or read frontpage
- `PUT /api/v1/admin/cms/frontpage` · Signed-in session (SUPER_ADMIN) · Save frontpage
- `POST /api/v1/admin/cms/frontpage/publish` · Signed-in session (SUPER_ADMIN) · Publish frontpage
- `POST /api/v1/admin/cms/images` · Signed-in session (SUPER_ADMIN) · Upload an image for CMS pages (rich text editor).
- `GET /api/v1/admin/cms/leads` · Session or API key/OAuth (SUPER_ADMIN) · Enquiries from landing page lead forms.
- `PATCH /api/v1/admin/cms/leads/{id}` · Signed-in session (SUPER_ADMIN) · Move an enquiry to new / contacted / closed.
- `GET /api/v1/admin/cms/media` · Session or API key/OAuth (SUPER_ADMIN) · Media library: images uploaded for CMS pages, newest first.
- `GET /api/v1/admin/cms/media/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Where an image is used.
- `PATCH /api/v1/admin/cms/media/{id}` · Signed-in session (SUPER_ADMIN) · Change alt text or folder.
- `DELETE /api/v1/admin/cms/media/{id}` · Signed-in session (SUPER_ADMIN) · Delete an image that no page uses.
- `GET /api/v1/admin/cms/pages` · Session or API key/OAuth (SUPER_ADMIN) · List or read pages
- `POST /api/v1/admin/cms/pages` · Signed-in session (SUPER_ADMIN) · Create page
- `GET /api/v1/admin/cms/pages/{slug}` · Session or API key/OAuth (SUPER_ADMIN) · Get one page
- `PUT /api/v1/admin/cms/pages/{slug}` · Signed-in session (SUPER_ADMIN) · Replace page
- `POST /api/v1/admin/cms/pages/{slug}/publish` · Signed-in session (SUPER_ADMIN) · Publish page
- `GET /api/v1/admin/cms/shared` · Session or API key/OAuth (SUPER_ADMIN) · Shared blocks: sections reused on many pages; publishing one page updates the block everywhere.
- `POST /api/v1/admin/cms/shared` · Signed-in session (SUPER_ADMIN) · Create shared
- `DELETE /api/v1/admin/cms/shared/{id}` · Signed-in session (SUPER_ADMIN) · Delete a shared block.
- `GET /api/v1/admin/consults` · Signed-in session (SUPER_ADMIN) · Super Admin: instant consults with ?status=&limit=&offset= and counts per status.
- `GET /api/v1/admin/consults/prices` · Signed-in session (SUPER_ADMIN) · Super Admin: instant consult price per speciality and per problem, plus the platform settings.
- `PUT /api/v1/admin/consults/prices` · Signed-in session (SUPER_ADMIN) · Set or clear one price: { kind: "speciality" | "concern", id, feePaise | null }.
- `POST /api/v1/admin/consults/sweep` · Signed-in session (SUPER_ADMIN) · Super Admin: run the accept-timeout sweep now (the worker runs it every minute).
- `GET /api/v1/admin/councils` · Session or API key/OAuth (SUPER_ADMIN) · List or read councils
- `POST /api/v1/admin/councils` · Session or API key/OAuth (SUPER_ADMIN) · Create council
- `PATCH /api/v1/admin/councils/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update council
- `DELETE /api/v1/admin/councils/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Delete council
- `GET /api/v1/admin/coupons` · Signed-in session (SUPER_ADMIN) · Super Admin: coupons with usage stats.
- `POST /api/v1/admin/coupons` · Signed-in session (SUPER_ADMIN) · Super Admin: create a coupon.
- `PUT /api/v1/admin/coupons/{id}` · Signed-in session (SUPER_ADMIN) · Super Admin: edit a coupon's terms.
- `PATCH /api/v1/admin/coupons/{id}` · Signed-in session (SUPER_ADMIN) · Super Admin: turn a coupon on or off, { isActive }.
- `GET /api/v1/admin/coupons/{id}/redemptions` · Signed-in session (SUPER_ADMIN) · Super Admin: recent uses of one coupon.
- `GET /api/v1/admin/demo-data` · Session or API key/OAuth (SUPER_ADMIN) · Demo/QA-flagged doctors and clinics, with what a purge would skip.
- `POST /api/v1/admin/demo-data/flag` · Session or API key/OAuth (SUPER_ADMIN) · Mark or unmark doctors/clinics as demo (hidden from public discovery).
- `POST /api/v1/admin/demo-data/purge` · Session or API key/OAuth (SUPER_ADMIN) · Delete demo-flagged doctors and clinics (and their otherwise unused accounts).
- `GET /api/v1/admin/departments` · Session or API key/OAuth (SUPER_ADMIN) · List or read departments
- `POST /api/v1/admin/departments` · Session or API key/OAuth (SUPER_ADMIN) · Create department
- `PATCH /api/v1/admin/departments/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update department
- `DELETE /api/v1/admin/departments/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Delete department
- `GET /api/v1/admin/dlt/templates` · Session or API key/OAuth (SUPER_ADMIN) · List or read templates
- `POST /api/v1/admin/dlt/templates` · Session or API key/OAuth (SUPER_ADMIN) · Create template
- `PUT /api/v1/admin/dlt/templates` · Session or API key/OAuth (SUPER_ADMIN) · Save templates
- `GET /api/v1/admin/doctors` · Session or API key/OAuth (SUPER_ADMIN) · List or read doctors
- `POST /api/v1/admin/doctors` · Signed-in session (SUPER_ADMIN) · Create doctor
- `GET /api/v1/admin/doctors/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Get one doctor
- `PATCH /api/v1/admin/doctors/{id}` · Signed-in session (SUPER_ADMIN) · Update doctor
- `GET /api/v1/admin/doctors/{id}/availability` · Session or API key/OAuth (SUPER_ADMIN) · List or read availability for a doctor
- `PUT /api/v1/admin/doctors/{id}/availability` · Signed-in session (SUPER_ADMIN) · Save availability for a doctor
- `GET /api/v1/admin/doctors/{id}/clinics` · Session or API key/OAuth (SUPER_ADMIN) · List or read clinics for a doctor
- `POST /api/v1/admin/doctors/{id}/clinics` · Signed-in session (SUPER_ADMIN) · Create clinics for a doctor
- `PATCH /api/v1/admin/doctors/{id}/clinics/{associationId}` · Signed-in session (SUPER_ADMIN) · Update clinic
- `DELETE /api/v1/admin/doctors/{id}/clinics/{associationId}` · Signed-in session (SUPER_ADMIN) · Delete clinic
- `GET /api/v1/admin/doctors/{id}/photo` · Signed-in session (SUPER_ADMIN) · Super admin: view, replace or remove a doctor's photo.
- `PUT /api/v1/admin/doctors/{id}/photo` · Signed-in session (SUPER_ADMIN) · Save photo for a doctor
- `DELETE /api/v1/admin/doctors/{id}/photo` · Signed-in session (SUPER_ADMIN) · Remove photo for a doctor
- `GET /api/v1/admin/doctors/{id}/profile-details` · Session or API key/OAuth (SUPER_ADMIN) · A doctor's public profile details (education, experience, memberships, awards, FAQs).
- `PUT /api/v1/admin/doctors/{id}/profile-details` · Session or API key/OAuth (SUPER_ADMIN) · Replace a doctor's profile details on their behalf (audited).
- `POST /api/v1/admin/doctors/{id}/verification` · Signed-in session (SUPER_ADMIN) · Create verification for a doctor
- `GET /api/v1/admin/engagement` · Session or API key/OAuth (SUPER_ADMIN) · Plan I4: 8 weeks of patient engagement (tips, quiz, challenges, diary, doses, check-ups, weekly summaries) and top challenges and tips.
- `GET /api/v1/admin/errors` · Session or API key/OAuth (SUPER_ADMIN) · Super Admin: whether each part of the site is running, the last 200 alerts, and the 500 newest kinds of error with their counts.
- `PATCH /api/v1/admin/errors/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Super Admin: mark an error fixed (it opens again if it comes back), ignored (no alerts) or open.
- `POST /api/v1/admin/errors/test-alert` · Session or API key/OAuth (SUPER_ADMIN) · Super Admin: send a test alert the way a real one goes out, and say how many were sent.
- `GET /api/v1/admin/health-alerts` · Session or API key/OAuth (SUPER_ADMIN) · Plan I3: seasonal and local health alerts, with how many were sent and closed.
- `POST /api/v1/admin/health-alerts` · Session or API key/OAuth (SUPER_ADMIN) · Add an alert: { title, body, titleHi?, bodyHi?, level: info|watch, topic, cities[], months[], startsOn?, endsOn?
- `PATCH /api/v1/admin/health-alerts/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Plan I3: edit an alert, or send only { active } to switch it on or off.
- `GET /api/v1/admin/health-concerns` · Session or API key/OAuth (SUPER_ADMIN) · Problems and body areas (with keywords and speciality) for the admin list.
- `POST /api/v1/admin/health-concerns` · Session or API key/OAuth (SUPER_ADMIN) · Add a problem or body area mapped to a speciality.
- `PATCH /api/v1/admin/health-concerns/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Edit a problem or body area: names, keywords, speciality, order or active state.
- `DELETE /api/v1/admin/health-concerns/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Remove a problem or body area.
- `GET /api/v1/admin/insurers` · Session or API key/OAuth (SUPER_ADMIN) · Admin list of insurers, TPAs and government schemes (seeds defaults once).
- `POST /api/v1/admin/insurers` · Session or API key/OAuth (SUPER_ADMIN) · Create insurer
- `PATCH /api/v1/admin/insurers/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update insurer
- `DELETE /api/v1/admin/insurers/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Delete insurer
- `GET /api/v1/admin/jobs` · Session or API key/OAuth (SUPER_ADMIN) · List or read jobs
- `GET /api/v1/admin/jobs/{queue}` · Session or API key/OAuth (SUPER_ADMIN) · Get one job
- `POST /api/v1/admin/jobs/{queue}` · Session or API key/OAuth (SUPER_ADMIN) · Act on job
- `POST /api/v1/admin/jobs/{queue}/{jobId}/retry` · Session or API key/OAuth (SUPER_ADMIN) · Retry job
- `GET /api/v1/admin/lab-bookings` · Signed-in session (SUPER_ADMIN) · Super Admin: lab orders across all labs (status filter optional).
- `GET /api/v1/admin/labs` · Signed-in session (SUPER_ADMIN) · Super Admin: clinics with their partner lab flag, test counts and orders.
- `PUT /api/v1/admin/labs/{clinicId}` · Signed-in session (SUPER_ADMIN) · Super Admin: turn a clinic's partner lab flag on or off { isLab }.
- `GET /api/v1/admin/landing-templates` · Session or API key/OAuth (SUPER_ADMIN) · List or read landing templates
- `PATCH /api/v1/admin/landing-templates/{id}` · Signed-in session (SUPER_ADMIN) · Update landing template
- `POST /api/v1/admin/landing-templates/{id}/default` · Signed-in session (SUPER_ADMIN) · Create default for a landing template
- `GET /api/v1/admin/languages` · Session or API key/OAuth (SUPER_ADMIN) · List or read languages
- `POST /api/v1/admin/languages` · Session or API key/OAuth (SUPER_ADMIN) · Create language
- `PATCH /api/v1/admin/languages/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update language
- `DELETE /api/v1/admin/languages/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Delete language
- `GET /api/v1/admin/newsletter` · Signed-in session (SUPER_ADMIN) · Super Admin: subscriber counts by status and audience, and recent sends.
- `GET /api/v1/admin/newsletter/digest` · Signed-in session (SUPER_ADMIN) · Super Admin: preview this month's patient digest (subject, HTML, text, items and audience).
- `POST /api/v1/admin/newsletter/digest` · Signed-in session (SUPER_ADMIN) · Super Admin: queue this month's digest now; the worker sends it in batches.
- `POST /api/v1/admin/newsletter/issues/{id}/cancel` · Signed-in session (SUPER_ADMIN) · Super Admin: cancel a send that hasn't started.
- `POST /api/v1/admin/newsletter/process` · Signed-in session (SUPER_ADMIN) · Super Admin: send the next batch of queued newsletter email now (the worker also does this every few minutes).
- `POST /api/v1/admin/newsletter/updates` · Signed-in session (SUPER_ADMIN) · Super Admin: queue a product update to doctors and clinics who opted in.
- `POST /api/v1/admin/newsletter/updates/preview` · Signed-in session (SUPER_ADMIN) · Super Admin: render a product update without sending it.
- `GET /api/v1/admin/notification-templates` · Session or API key/OAuth (SUPER_ADMIN) · List or read notification templates
- `PUT /api/v1/admin/notification-templates` · Session or API key/OAuth (SUPER_ADMIN) · Save notification templates
- `GET /api/v1/admin/overview` · Session or API key/OAuth (SUPER_ADMIN) · List or read overview
- `GET /api/v1/admin/payments` · Session or API key/OAuth (SUPER_ADMIN) · List or read payments
- `GET /api/v1/admin/payouts` · Signed-in session (SUPER_ADMIN) · Provider payouts, newest first (?status=DRAFT|APPROVED|PAID|ON_HOLD).
- `POST /api/v1/admin/payouts` · Signed-in session (SUPER_ADMIN) · Create draft payouts for every payee with unsettled payments in the period.
- `PATCH /api/v1/admin/payouts/{id}` · Signed-in session (SUPER_ADMIN) · Approve, mark paid (with reference), hold (with note) or move back to draft.
- `DELETE /api/v1/admin/payouts/{id}` · Signed-in session (SUPER_ADMIN) · Remove a draft or held payout; its payments go back into the next run.
- `POST /api/v1/admin/payouts/accounts/verify` · Signed-in session (SUPER_ADMIN) · Mark a doctor's or clinic's payout account as checked.
- `GET /api/v1/admin/payouts/export` · Signed-in session (SUPER_ADMIN) · Bank upload CSV (account number last 4 only).
- `GET /api/v1/admin/payouts/preview` · Signed-in session (SUPER_ADMIN) · What a payout run would contain for ?from=YYYY-MM-DD&to=YYYY-MM-DD (IST, inclusive).
- `GET /api/v1/admin/plans` · Session or API key/OAuth (SUPER_ADMIN) · List or read plans
- `POST /api/v1/admin/plans` · Session or API key/OAuth (SUPER_ADMIN) · Create plan
- `PATCH /api/v1/admin/plans/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update plan
- `GET /api/v1/admin/privacy-requests` · Signed-in session (SUPER_ADMIN) · Super Admin: open requests for a data copy or an erasure, oldest first, and the last closed ones.
- `POST /api/v1/admin/privacy-requests/{id}` · Signed-in session (SUPER_ADMIN) · Super Admin: prepare the data copy, decline with a reason the person can read, or erase the account for good (with confirm: "ERASE").
- `GET /api/v1/admin/qualifications` · Session or API key/OAuth (SUPER_ADMIN) · List or read qualifications
- `POST /api/v1/admin/qualifications` · Session or API key/OAuth (SUPER_ADMIN) · Create qualification
- `PATCH /api/v1/admin/qualifications/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update qualification
- `DELETE /api/v1/admin/qualifications/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Delete qualification
- `GET /api/v1/admin/questions` · Signed-in session (SUPER_ADMIN) · Super Admin: the Q&A moderation queue, by status, with search q.
- `PATCH /api/v1/admin/questions/{id}` · Signed-in session (SUPER_ADMIN) · Super Admin: approve, reject (with a reason) or restore a question, and/or edit its text and speciality.
- `PATCH /api/v1/admin/questions/answers/{id}` · Signed-in session (SUPER_ADMIN) · Super Admin: hide or show a doctor's answer ({ status: "HIDDEN" | "PUBLISHED" }).
- `GET /api/v1/admin/reach-campaigns` · Signed-in session (SUPER_ADMIN) · Super Admin: sponsored listing campaigns with delivery.
- `GET /api/v1/admin/reach-packages` · Signed-in session (SUPER_ADMIN) · Super Admin: sponsored listing view packages.
- `POST /api/v1/admin/reach-packages` · Signed-in session (SUPER_ADMIN) · Super Admin: add a views package { name, views, pricePaise, city?, specialityId?, validityDays }.
- `PUT /api/v1/admin/reach-packages/{id}` · Signed-in session (SUPER_ADMIN) · Super Admin: edit a views package.
- `POST /api/v1/admin/reminders/run` · Signed-in session (SUPER_ADMIN) · Manual / cron trigger for the engagement sweep: reminders + follow-up nudges.
- `GET /api/v1/admin/reviews` · Session or API key/OAuth (SUPER_ADMIN) · List or read reviews
- `PATCH /api/v1/admin/reviews/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update review
- `GET /api/v1/admin/sandbox/catcher` · Signed-in session (SUPER_ADMIN) · List or read catcher
- `GET /api/v1/admin/sandbox/tenants` · Signed-in session (SUPER_ADMIN) · List or read tenants
- `POST /api/v1/admin/sandbox/tenants` · Signed-in session (SUPER_ADMIN) · Create tenant
- `DELETE /api/v1/admin/sandbox/tenants/{clinicId}` · Signed-in session (SUPER_ADMIN) · Delete tenant
- `GET /api/v1/admin/search` · Signed-in session (SUPER_ADMIN) · Super Admin: records matching q, or without q the parts inside admin pages, for the Ctrl+K search.
- `GET /api/v1/admin/seo-pages` · Session or API key/OAuth (SUPER_ADMIN) · List or read seo pages
- `PUT /api/v1/admin/seo-pages` · Session or API key/OAuth (SUPER_ADMIN) · Save seo pages
- `DELETE /api/v1/admin/seo-pages/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Delete seo page
- `GET /api/v1/admin/seo/health` · Session or API key/OAuth (SUPER_ADMIN) · SEO, AEO and GEO checklist for Admin → Settings → SEO.
- `POST /api/v1/admin/seo/indexnow` · Session or API key/OAuth (SUPER_ADMIN) · Sends every sitemap URL to IndexNow (Bing, Yandex, Seznam, Naver).
- `GET /api/v1/admin/settings/{category}` · Session or API key/OAuth (SUPER_ADMIN) · Get one setting
- `PATCH /api/v1/admin/settings/{category}` · Session or API key/OAuth (SUPER_ADMIN) · Update setting
- `POST /api/v1/admin/settings/{category}/test` · Session or API key/OAuth (SUPER_ADMIN) · Test setting
- `GET /api/v1/admin/specialities` · Session or API key/OAuth (SUPER_ADMIN) · List or read specialities
- `POST /api/v1/admin/specialities` · Session or API key/OAuth (SUPER_ADMIN) · Create speciality
- `PATCH /api/v1/admin/specialities/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update speciality
- `DELETE /api/v1/admin/specialities/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Delete speciality
- `GET /api/v1/admin/states` · Session or API key/OAuth (SUPER_ADMIN) · List or read states
- `POST /api/v1/admin/states` · Session or API key/OAuth (SUPER_ADMIN) · Create state
- `PATCH /api/v1/admin/states/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update state
- `DELETE /api/v1/admin/states/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Delete state
- `GET /api/v1/admin/subscriptions` · Session or API key/OAuth (SUPER_ADMIN) · List or read subscriptions
- `POST /api/v1/admin/subscriptions/grant` · Session or API key/OAuth (SUPER_ADMIN) · Create grant
- `GET /api/v1/admin/support-tickets` · Session or API key/OAuth (SUPER_ADMIN) · List or read support tickets
- `PATCH /api/v1/admin/support-tickets/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Update support ticket
- `GET /api/v1/admin/test-guide` · Signed-in session (SUPER_ADMIN) · Super Admin: every test in the guide, hidden ones too.
- `POST /api/v1/admin/test-guide` · Signed-in session (SUPER_ADMIN) · Super Admin: add a test.
- `PUT /api/v1/admin/test-guide/{slug}` · Signed-in session (SUPER_ADMIN) · Super Admin: save the whole text of a test.
- `PATCH /api/v1/admin/test-guide/{slug}` · Signed-in session (SUPER_ADMIN) · Super Admin: show or hide, go back to the built-in text, or record a doctor's review.
- `DELETE /api/v1/admin/test-guide/{slug}` · Signed-in session (SUPER_ADMIN) · Super Admin: delete a test an admin added.
- `GET /api/v1/admin/tips` · Session or API key/OAuth (SUPER_ADMIN) · Plan I1: the tip and quiz library with how often each was shown, marked helpful and answered.
- `POST /api/v1/admin/tips` · Session or API key/OAuth (SUPER_ADMIN) · Add a tip or quiz: { kind, title, body, titleHi?, bodyHi?, answer?, topic, audience[], months[], active?
- `PATCH /api/v1/admin/tips/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Plan I1: edit a library tip or quiz, or send only { active } to switch it on or off.
- `GET /api/v1/admin/tourism-fees` · Signed-in session (SUPER_ADMIN) · Super Admin: medical travel coordination fees collected, refunded and kept, and refunds that need a check.
- `POST /api/v1/admin/tourism-fees/{id}` · Signed-in session (SUPER_ADMIN) · Super Admin: send a failed coordination fee refund again, or record that it did go back.
- `GET /api/v1/admin/tourism-report` · Signed-in session (SUPER_ADMIN) · Super Admin: how medical travel goes (?days=7|30|90|365), trips that need attention and what is ready.
- `GET /api/v1/admin/users` · Session or API key/OAuth (SUPER_ADMIN) · List or read users
- `GET /api/v1/admin/users/{id}/patient-summary` · Signed-in session (SUPER_ADMIN) · Read-only patient summary for admins (visit counts by month, family names, insurance and ABHA yes/no, last and next visit).
- `POST /api/v1/admin/users/{id}/roles` · Session or API key/OAuth (SUPER_ADMIN) · Create roles for an user
- `DELETE /api/v1/admin/users/{id}/roles` · Session or API key/OAuth (SUPER_ADMIN) · Remove roles for an user
- `GET /api/v1/admin/verifications/clinics` · Session or API key/OAuth (SUPER_ADMIN) · List or read clinics
- `POST /api/v1/admin/verifications/clinics/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Act on clinic
- `GET /api/v1/admin/verifications/doctors` · Session or API key/OAuth (SUPER_ADMIN) · List or read doctors
- `POST /api/v1/admin/verifications/doctors/{id}` · Session or API key/OAuth (SUPER_ADMIN) · Act on doctor
- `GET /api/v1/admin/webhooks` · Signed-in session (SUPER_ADMIN) · List or read webhooks
- `POST /api/v1/admin/webhooks` · Signed-in session (SUPER_ADMIN) · Create webhook

### App link

- `POST /api/v1/app-link/sms` · Public · "Send me the app": texts the Android download link to { phone }.

### Appointments & visits

- `GET /api/v1/appointments/{id}` · Session or API key/OAuth · Get one appointment
- `POST /api/v1/appointments/{id}/cancel` · Session or API key/OAuth · Cancel appointment
- `GET /api/v1/appointments/{id}/change-info` · Signed-in session · What the patient may change on their visit and what a cancel would refund.
- `GET /api/v1/appointments/{id}/change-slots` · Signed-in session · ?date=YYYY-MM-DD: free slots to move this visit to.
- `POST /api/v1/appointments/{id}/move` · Signed-in session · { startsAt, reason?
- `POST /api/v1/appointments/{id}/queue` · Session or API key/OAuth · Create queue for an appointment
- `POST /api/v1/appointments/{id}/reschedule` · Session or API key/OAuth · Reschedule appointment
- `POST /api/v1/appointments/{id}/video/join` · Session or API key/OAuth · Join video
- `GET /api/v1/appointments/{id}/visit-note` · Session or API key/OAuth · List or read visit note for an appointment
- `PUT /api/v1/appointments/{id}/visit-note` · Session or API key/OAuth (DOCTOR, CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · Save visit note for an appointment
- `POST /api/v1/appointments/book-for-patient` · Signed-in session · Book a visit on a patient's behalf: the doctor, the doctor's assistant (booking permission), or the owner or staff of the clinic it is at.
- `POST /api/v1/appointments/holds` · Session or API key/OAuth · Create hold
- `POST /api/v1/appointments/holds/{id}/confirm` · Session or API key/OAuth · Confirm hold
- `GET /api/v1/appointments/me` · Session or API key/OAuth · List or read my appointments
- `POST /api/v1/appointments/walk-ins` · Session or API key/OAuth · Create walk in

### Articles

- `GET /api/v1/articles` · Public · Public: published health articles.
- `GET /api/v1/articles/{slug}` · Public · Public: one published article with its author and medical reviewer.
- `POST /api/v1/articles/images` · Signed-in session (DOCTOR, SUPER_ADMIN) · Doctors and editors: upload an article image (cover or inline).
- `GET /api/v1/articles/options` · Public · Public: specialities and problems (topic tags) for article forms and filters.
- `POST /api/v1/articles/proposals` · Public (signed-in session optional) · Public "Write for us" form: creates a support ticket tagged content.

### Assistant

- `POST /api/v1/assistant/booking` · Public · Public booking assistant — no auth required (discovery only).
- `POST /api/v1/assistant/booking/hold` · Session or API key/OAuth (PATIENT, SUPER_ADMIN) · Explicit assistant → hold (D-052).

### Assistant invitations

- `POST /api/v1/assistant-invitations/accept` · Signed-in session · The invited person, signed in with the invited email, accepts.

### Auth

- `POST /api/v1/auth/login` · Public · Login auth
- `POST /api/v1/auth/logout` · Public · Logout auth
- `POST /api/v1/auth/otp/request` · Public · Request otp
- `POST /api/v1/auth/password-reset` · Public · Forgotten password: sends a code to login, an email or a verified mobile number.
- `PUT /api/v1/auth/password-reset` · Public · Saves the new password with the code, and signs every device out.
- `POST /api/v1/auth/register` · Public · Register auth
- `POST /api/v1/auth/register/code` · Public · Before signing up: sends one code to the email and another to the mobile number.
- `POST /api/v1/auth/verify-otp` · Public · Phone OTP verify → Better Auth-compatible session cookie (D-052).
- `POST /api/v1/auth/web-handoff` · Signed-in session · Signed-in app → one-time link that opens next in the in-app browser with an HttpOnly session cookie set by the server (so no script ever…
- `GET /api/v1/auth/web-handoff/redeem` · Public · Uses a one-time app handoff code: sets the HttpOnly session cookie and redirects.

### Authentication

- `GET /api/auth/{all*}` · Better Auth · Get one auth
- `POST /api/auth/{all*}` · Better Auth · Act on auth

### Branding

- `GET /api/v1/branding` · Public · Public platform branding (name + asset URLs) for client chrome.
- `GET /api/v1/branding/{kind}` · Public · Public branding assets with long-lived cache + ?v= busting.

### Care plans

- `GET /api/v1/care-plans` · Public · Patient care plans on sale (enabled: false and no plans while the feature is off).

### Certificates

- `GET /api/v1/certificates/{id}/pdf` · Session or API key/OAuth · Medical certificate as a PDF on the visit's letterhead.

### Client errors

- `POST /api/v1/client-errors` · Public · Website only: a fault in the browser, counted in Admin → Errors.

### Clinics

- `GET /api/v1/clinics` · Public · List or read clinics
- `GET /api/v1/clinics/{slug}` · Public · Get one clinic
- `GET /api/v1/clinics/{slug}/doctors` · Public · List or read doctors for a clinic
- `GET /api/v1/clinics/{slug}/logo` · Public · Public approved clinic logo.
- `GET /api/v1/clinics/{slug}/promo/{templateId}` · Public · Get one promo
- `GET /api/v1/clinics/{slug}/reviews` · Public · List or read reviews for a clinic
- `POST /api/v1/clinics/invitations/accept` · Signed-in session · Accept invitation
- `GET /api/v1/clinics/me` · Session or API key/OAuth · List or read my clinics
- `POST /api/v1/clinics/me` · Session or API key/OAuth · Start or resume clinic onboarding (idempotent; one owned clinic for MVP).
- `GET /api/v1/clinics/me/accepted-insurers` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF) · Insurers accepted by the signed-in user's clinic.
- `PUT /api/v1/clinics/me/accepted-insurers` · Signed-in session (CLINIC_OWNER) · Save my accepted insurers
- `GET /api/v1/clinics/me/analytics` · Session or API key/OAuth (CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · List or read my analytics
- `GET /api/v1/clinics/me/api-keys` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · List or read my api keys
- `POST /api/v1/clinics/me/api-keys` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Create my api key
- `POST /api/v1/clinics/me/api-keys/{id}/revoke` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Revoke my api key
- `GET /api/v1/clinics/me/appointments` · Session or API key/OAuth (CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · List or read my appointments
- `GET /api/v1/clinics/me/associations` · Session or API key/OAuth · List or read my associations
- `POST /api/v1/clinics/me/associations/{id}/accept` · Session or API key/OAuth · Accept my association
- `POST /api/v1/clinics/me/associations/{id}/cancel` · Session or API key/OAuth · Cancel my association
- `POST /api/v1/clinics/me/associations/{id}/end` · Session or API key/OAuth · End my association
- `PATCH /api/v1/clinics/me/associations/{id}/permissions` · Session or API key/OAuth · Update my permissions for an association
- `POST /api/v1/clinics/me/associations/{id}/reject` · Session or API key/OAuth · Reject my association
- `GET /api/v1/clinics/me/associations/{id}/schedule` · Signed-in session (CLINIC_OWNER, DOCTOR, SUPER_ADMIN) · List or read my schedule for an association
- `POST /api/v1/clinics/me/associations/{id}/schedule` · Signed-in session (CLINIC_OWNER, DOCTOR, SUPER_ADMIN) · Create my schedule for an association
- `PUT /api/v1/clinics/me/associations/{id}/schedule` · Signed-in session (CLINIC_OWNER, DOCTOR, SUPER_ADMIN) · Save my schedule for an association
- `GET /api/v1/clinics/me/associations/doctor-options` · Session or API key/OAuth · List or read my doctor options
- `POST /api/v1/clinics/me/associations/invite` · Session or API key/OAuth · Create my invite
- `GET /api/v1/clinics/me/attendance` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF) · Owner: everyone's roster shifts against check-ins for one day.
- `GET /api/v1/clinics/me/attendance/me` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF) · Your own check-in for today and your shifts.
- `POST /api/v1/clinics/me/attendance/me` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF) · Check in or out for today.
- `PUT /api/v1/clinics/me/branches` · Session or API key/OAuth · Save my branches
- `GET /api/v1/clinics/me/branding` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · List or read my branding
- `PUT /api/v1/clinics/me/branding` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Save my branding
- `GET /api/v1/clinics/me/breathing` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan O2: patients with a breathing plan across the owner's clinic doctors: control, red days and reviews per doctor, calls this month by…
- `GET /api/v1/clinics/me/day-close` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF) · The day's money: visits, desk entries (cash, UPI, card), online payments and the close.
- `POST /api/v1/clinics/me/day-close` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF) · Close the day.
- `POST /api/v1/clinics/me/day-close/reopen` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF) · Owner only: reopen a closed day so entries can be corrected.
- `POST /api/v1/clinics/me/desk-payments` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF) · Record money taken at the desk today.
- `DELETE /api/v1/clinics/me/desk-payments/{id}` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF) · Remove an entry made by mistake (kept on record as voided).
- `POST /api/v1/clinics/me/documents` · Session or API key/OAuth · Create my document
- `GET /api/v1/clinics/me/entitlements` · Session or API key/OAuth · List or read my entitlements
- `GET /api/v1/clinics/me/events` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K1: your clinic's health camps, talks and class series (upcoming and the last 60 days), with the form's choices.
- `POST /api/v1/clinics/me/events` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Create an event as a draft: { kind, topic, title, summary, details, audience?, language?, venue, city, mapUrl?, clinicBranchId?, sessions…
- `PATCH /api/v1/clinics/me/events/{id}` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K1: edit an event (same body as create).
- `GET /api/v1/clinics/me/events/{id}/call-back` · Session or API key/OAuth (CLINIC_OWNER, SUPER_ADMIN) · Plan K3: download the call-back list (people with readings outside the usual range) as a CSV file.
- `PUT /api/v1/clinics/me/events/{id}/call-back/{signupId}` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K3: mark how a call-back went { status: "to_call" | "called" | "no_answer" | "booked" | "not_needed", note?
- `POST /api/v1/clinics/me/events/{id}/check-in` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K2: check someone in for today's session: { code } (typed or scanned) or { signupId }.
- `GET /api/v1/clinics/me/events/{id}/desk` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K2: the camp desk: everyone booked, who has come today, and their readings.
- `PUT /api/v1/clinics/me/events/{id}/readings/{signupId}` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K2: save or correct a person's camp readings { systolic, diastolic, sugar, sugarContext, heightCm, weightKg, note, consent }.
- `GET /api/v1/clinics/me/events/{id}/results` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K3: how the event went: attendance, readings, feedback, the call-back list and the thank-you.
- `GET /api/v1/clinics/me/events/{id}/signups` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K1: who has booked: places in booking order, then the waitlist, then cancellations.
- `POST /api/v1/clinics/me/events/{id}/status` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K1: { action: "publish" } shows a draft to patients; { action: "cancel", note?
- `POST /api/v1/clinics/me/events/{id}/thank-you` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K3: send a thank-you { note, leaflets: ["builtin:<key>" | "custom:<id>"] } to everyone who came.
- `POST /api/v1/clinics/me/events/{id}/walk-ins` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan K2: add someone who came without booking { name, phone?, age?
- `GET /api/v1/clinics/me/front-desk` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · Live front-desk board (polled every ~20 s).
- `POST /api/v1/clinics/me/front-desk/call` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · Call the next token for a doctor: { doctorProfileId }.
- `GET /api/v1/clinics/me/home-plans` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan L3: home exercise and diet plans set by the owner's clinic doctors: totals, a per-doctor split and each plan's days logged (quiet pl…
- `GET /api/v1/clinics/me/inventory` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · List or read my inventory
- `POST /api/v1/clinics/me/inventory` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Create my inventory
- `PATCH /api/v1/clinics/me/inventory/{id}` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Update my inventory
- `POST /api/v1/clinics/me/inventory/{id}/order` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Note a reorder you placed: { qty }.
- `GET /api/v1/clinics/me/inventory/reorder` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Items to reorder now: stock, use per day over 30 days, days left and a suggested quantity.
- `GET /api/v1/clinics/me/joints` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan R2: Easy joints across the owner's clinic doctors: average pain, warning signs, pain going up, reviews due and exercise days per doc…
- `GET /api/v1/clinics/me/lab` · Signed-in session · Lab staff: the lab's tests, collection windows and settings.
- `GET /api/v1/clinics/me/lab-orders` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · List or read my lab orders
- `POST /api/v1/clinics/me/lab-orders` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Create my lab order
- `PATCH /api/v1/clinics/me/lab-orders/{id}` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Update my lab order
- `POST /api/v1/clinics/me/lab-orders/{id}/result` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Upload the result file: saved to the patient's health record, order marked ready.
- `GET /api/v1/clinics/me/lab-orders/patients` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Patients seen at the clinic recently, for the lab-order patient picker.
- `GET /api/v1/clinics/me/lab/bookings` · Signed-in session · Lab staff: the lab's orders (status filter optional).
- `POST /api/v1/clinics/me/lab/bookings/{id}/cancel` · Signed-in session · Lab staff: cancel an order { reason?
- `POST /api/v1/clinics/me/lab/bookings/{id}/report` · Signed-in session · Lab staff: upload the report PDF (multipart file); it goes to the patient's health record.
- `POST /api/v1/clinics/me/lab/bookings/{id}/status` · Signed-in session · Lab staff: move an order on { status: SAMPLE_COLLECTED | PROCESSING | COMPLETED }.
- `PUT /api/v1/clinics/me/lab/settings` · Signed-in session · Lab staff: home collection pincodes, collection fee (paise) and booking notice hours.
- `POST /api/v1/clinics/me/lab/tests` · Signed-in session · Lab staff: add a test or package.
- `PUT /api/v1/clinics/me/lab/tests/{id}` · Signed-in session · Lab staff: edit a test (turn it off with isActive: false).
- `PUT /api/v1/clinics/me/lab/windows` · Signed-in session · Lab staff: replace the weekly home collection and lab visit windows { windows }.
- `GET /api/v1/clinics/me/letterhead` · Signed-in session (CLINIC_OWNER) · Text printed on prescriptions written at the clinic.
- `PUT /api/v1/clinics/me/letterhead` · Signed-in session (CLINIC_OWNER) · Save my letterhead
- `GET /api/v1/clinics/me/letterhead/sample` · Signed-in session (CLINIC_OWNER) · A sample prescription PDF on the clinic's letterhead.
- `GET /api/v1/clinics/me/logo` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Owner logo preview.
- `PUT /api/v1/clinics/me/logo` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Replace the owned clinic's logo (multipart file).
- `DELETE /api/v1/clinics/me/logo` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Remove the owned clinic's logo.
- `GET /api/v1/clinics/me/mind` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan P2: Calm mind across the owner's clinic doctors, from patients who share with their doctors: check scores, low days and sleep per do…
- `GET /api/v1/clinics/me/no-show` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Visits in the next 48 hours with their no-show risk and the reasons.
- `POST /api/v1/clinics/me/no-show` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Ask one patient to confirm (once per visit).
- `GET /api/v1/clinics/me/oauth-clients` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · List or read my oauth clients
- `POST /api/v1/clinics/me/oauth-clients` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Create my oauth client
- `POST /api/v1/clinics/me/oauth-clients/{id}/revoke` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Revoke my oauth client
- `GET /api/v1/clinics/me/older-patients` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan M3: older patients across the owner's clinic doctors: totals, falls this month, calls by outcome, a per-doctor split and who may nee…
- `GET /api/v1/clinics/me/opd-context` · Session or API key/OAuth (CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · List or read my opd context
- `GET /api/v1/clinics/me/opd-counters` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · List or read my opd counters
- `POST /api/v1/clinics/me/opd-counters` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Create my opd counter
- `PATCH /api/v1/clinics/me/opd-counters/{id}` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Update my opd counter
- `GET /api/v1/clinics/me/open-slots` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Free slots over the next 3 days per doctor, with waitlisted patients and recall counts.
- `POST /api/v1/clinics/me/open-slots` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Offer a free slot to a waitlisted patient.
- `PUT /api/v1/clinics/me/organization` · Session or API key/OAuth · Save my organization
- `GET /api/v1/clinics/me/patients/{key}/vitals` · Signed-in session · Blood pressure, pulse and weight readings for one patient, by sitting.
- `POST /api/v1/clinics/me/patients/{key}/vitals` · Signed-in session · Record a reading with its date and time.
- `GET /api/v1/clinics/me/payout-account` · Public · The signed-in clinic owner's payout account (account number: last 4 only).
- `PUT /api/v1/clinics/me/payout-account` · Public · Save my payout account
- `GET /api/v1/clinics/me/payouts` · Public · The signed-in clinic owner's payouts, payout account and payout schedule.
- `GET /api/v1/clinics/me/payouts/statement` · Public · The signed-in clinic owner's payout statement as CSV.
- `GET /api/v1/clinics/me/prescriptions` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Prescriptions written at the owner's clinic, read-only, with a report.
- `GET /api/v1/clinics/me/procedures` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan J3: procedures planned from the owner's clinic visits: upcoming, in recovery (summaries only, no photos or notes), outcomes and a pe…
- `GET /api/v1/clinics/me/quit-support` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan N2: people trying to quit tobacco across the owner's clinic doctors: quit rates at 30 and 90 days per doctor, calls this month by ou…
- `GET /api/v1/clinics/me/recall` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Patients of the owner's clinic who should come back.
- `POST /api/v1/clinics/me/recall` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Send one patient a "time to come back" message.
- `GET /api/v1/clinics/me/recall/campaigns` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Past recall campaigns with how many patients booked afterwards.
- `POST /api/v1/clinics/me/recall/campaigns` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Send the recall message to everyone matching.
- `GET /api/v1/clinics/me/registry` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · List or read my registry
- `POST /api/v1/clinics/me/registry/link` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Treat aliasKey as the same person as primaryKey.
- `DELETE /api/v1/clinics/me/registry/link` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · { aliasKey }: undo a merge.
- `GET /api/v1/clinics/me/roster` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · List or read my roster
- `POST /api/v1/clinics/me/roster` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Create or update a shift: { id?, staffUserId, date, startMin, endMin, branchId?, counterId?, note?
- `DELETE /api/v1/clinics/me/roster/{id}` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Delete my roster
- `POST /api/v1/clinics/me/roster/copy` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · { weekStart }: copy the week before into this one.
- `PUT /api/v1/clinics/me/running-late` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · Plan G1: the front desk says one of its doctors is running late.
- `GET /api/v1/clinics/me/staff` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · List or read my staff
- `POST /api/v1/clinics/me/staff/invitations/{id}/revoke` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Revoke my invitation
- `POST /api/v1/clinics/me/staff/invite` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Create my invite
- `POST /api/v1/clinics/me/submit` · Session or API key/OAuth · Create my submit
- `GET /api/v1/clinics/me/subscription` · Session or API key/OAuth · List or read my subscription
- `GET /api/v1/clinics/me/sugar` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Plan Q2: Steady sugar across the owner's clinic doctors: sugar and BP control, lows and overdue HbA1c per doctor, calls this month by out…
- `GET /api/v1/clinics/me/visit-policy` · Signed-in session (CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · List or read my visit policy
- `PUT /api/v1/clinics/me/visit-policy` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Save my visit policy
- `GET /api/v1/clinics/me/webhooks` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · List or read my webhooks
- `POST /api/v1/clinics/me/webhooks` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Create my webhook
- `PATCH /api/v1/clinics/me/webhooks/{id}` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Update my webhook
- `DELETE /api/v1/clinics/me/webhooks/{id}` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Delete my webhook
- `GET /api/v1/clinics/me/webhooks/{id}/deliveries` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · List or read my deliveries for a webhook
- `POST /api/v1/clinics/me/webhooks/{id}/test` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · Test my webhook
- `GET /api/v1/clinics/me/year` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · The owner's clinic year: visits, no-shows, recall bookings, feedback, stock.
- `GET /api/v1/clinics/me/year/card` · Signed-in session (CLINIC_OWNER, SUPER_ADMIN) · PNG share card of the owner's clinic year.

### CMS

- `POST /api/v1/cms/events` · Public · Public beacon: section views and clicks from page-builder pages (counts only).
- `GET /api/v1/cms/images/{name}` · Public · Public CMS images.
- `POST /api/v1/cms/leads` · Public · Public: a visitor's call-back request from a landing page lead form.

### Consults

- `GET /api/v1/consults` · Signed-in session · The signed-in patient's instant consults, newest first.
- `POST /api/v1/consults` · Signed-in session · Start an instant consult for a concern or speciality.
- `GET /api/v1/consults/{id}` · Signed-in session · Consult room state and messages (patient, assigned doctor or Super Admin).
- `POST /api/v1/consults/{id}/accept` · Signed-in session (DOCTOR) · Doctor accepts a waiting consult.
- `POST /api/v1/consults/{id}/attachments` · Signed-in session · Multipart file: a photo (JPG, PNG, WebP) or PDF up to 10 MB, checked by its bytes.
- `GET /api/v1/consults/{id}/attachments/{messageId}` · Signed-in session · The attachment file, for the consult's patient, its doctor or a Super Admin.
- `POST /api/v1/consults/{id}/call` · Signed-in session (DOCTOR) · Doctor upgrades the chat to an audio or video call: body { mode: "audio" | "video" }.
- `POST /api/v1/consults/{id}/cancel` · Signed-in session · Patient cancels before a doctor joins; a paid consult is refunded in full.
- `POST /api/v1/consults/{id}/end` · Signed-in session (DOCTOR) · Doctor ends the consult: { summary, advice?, items?
- `POST /api/v1/consults/{id}/messages` · Signed-in session · Send a text message in the consult (while active, or in the free follow-up window).
- `GET /api/v1/consults/options` · Public · Public: concerns and specialities with their instant consult price and doctors online now.

### Departments

- `GET /api/v1/departments` · Public · List or read departments

### Devices

- `POST /api/v1/devices` · Session or API key/OAuth · Create device
- `DELETE /api/v1/devices` · Session or API key/OAuth · Remove devices

### Doctors

- `GET /api/v1/doctors` · Public · List or read doctors
- `GET /api/v1/doctors/{slug}` · Public · Public profile — APPROVED doctors only; no private documents.
- `GET /api/v1/doctors/{slug}/availability` · Public · List or read availability for a doctor
- `GET /api/v1/doctors/{slug}/booking-contexts` · Public · List or read booking contexts for a doctor
- `GET /api/v1/doctors/{slug}/photo` · Public · Public approved doctor profile photo.
- `GET /api/v1/doctors/{slug}/promo/{templateId}` · Public · Get one promo
- `GET /api/v1/doctors/{slug}/reviews` · Public · List or read reviews for a doctor
- `GET /api/v1/doctors/me` · Session or API key/OAuth · List or read my doctors
- `POST /api/v1/doctors/me` · Session or API key/OAuth · Start or resume doctor onboarding (idempotent).
- `GET /api/v1/doctors/me/analytics` · Session or API key/OAuth (DOCTOR, SUPER_ADMIN) · List or read my analytics
- `GET /api/v1/doctors/me/api-keys` · Signed-in session (DOCTOR, SUPER_ADMIN) · List or read my api keys
- `POST /api/v1/doctors/me/api-keys` · Signed-in session (DOCTOR, SUPER_ADMIN) · Create my api key
- `POST /api/v1/doctors/me/api-keys/{id}/revoke` · Signed-in session (DOCTOR, SUPER_ADMIN) · Revoke my api key
- `GET /api/v1/doctors/me/appointments` · Session or API key/OAuth · List or read my appointments
- `GET /api/v1/doctors/me/articles` · Signed-in session (DOCTOR) · The doctor's own articles in every state.
- `POST /api/v1/doctors/me/articles` · Signed-in session (DOCTOR) · Start a new article draft.
- `GET /api/v1/doctors/me/articles/{id}` · Signed-in session (DOCTOR) · Get one my article
- `PUT /api/v1/doctors/me/articles/{id}` · Signed-in session (DOCTOR) · Save a draft (only while it is a draft or was sent back).
- `DELETE /api/v1/doctors/me/articles/{id}` · Signed-in session (DOCTOR) · Delete a draft.
- `POST /api/v1/doctors/me/articles/{id}/submit` · Signed-in session (DOCTOR) · Send the draft to the editors for review (verified doctors only).
- `POST /api/v1/doctors/me/articles/{id}/withdraw` · Signed-in session (DOCTOR) · Take a submitted article back to keep editing.
- `GET /api/v1/doctors/me/assistants` · Signed-in session (DOCTOR) · The doctor's assistants and the invitations still waiting.
- `POST /api/v1/doctors/me/assistants` · Signed-in session (DOCTOR) · Invite a PA or assistant by email.
- `PATCH /api/v1/doctors/me/assistants/{id}` · Signed-in session (DOCTOR) · Change what an assistant can do.
- `DELETE /api/v1/doctors/me/assistants/{id}` · Signed-in session (DOCTOR) · Remove an assistant.
- `POST /api/v1/doctors/me/assistants/invitations/{id}/revoke` · Signed-in session (DOCTOR) · Cancel an assistant invitation that has not been accepted yet.
- `GET /api/v1/doctors/me/associations` · Session or API key/OAuth · List or read my associations
- `POST /api/v1/doctors/me/associations/{id}/accept` · Session or API key/OAuth · Accept my association
- `POST /api/v1/doctors/me/associations/{id}/cancel` · Session or API key/OAuth · Cancel my association
- `POST /api/v1/doctors/me/associations/{id}/reject` · Session or API key/OAuth · Reject my association
- `GET /api/v1/doctors/me/associations/clinic-options` · Session or API key/OAuth · List or read my clinic options
- `POST /api/v1/doctors/me/associations/request` · Session or API key/OAuth · Request my association
- `PUT /api/v1/doctors/me/availability` · Session or API key/OAuth · Save my availability
- `GET /api/v1/doctors/me/branding` · Signed-in session (DOCTOR, SUPER_ADMIN) · List or read my branding
- `PUT /api/v1/doctors/me/branding` · Signed-in session (DOCTOR, SUPER_ADMIN) · Save my branding
- `GET /api/v1/doctors/me/breathing` · Signed-in session (DOCTOR) · Plan O2: your patients with a breathing plan (asthma, COPD): who may need a call, recent patients you can make a plan with, and the form…
- `POST /api/v1/doctors/me/breathing` · Signed-in session (DOCTOR) · Plan O2: { action: "start", patientUserId, condition, reliever, inhalers, preventer?, preventerDose?, bestPeakFlow?, triggers?, amberNote…
- `GET /api/v1/doctors/me/certificates` · Signed-in session (DOCTOR) · Certificates issued for one visit (?appointmentId=), or all you have issued, newest first, with the patient and visit.
- `POST /api/v1/doctors/me/certificates` · Signed-in session (DOCTOR) · Issue a sick-leave or fitness certificate for a visit.
- `DELETE /api/v1/doctors/me/certificates/{id}` · Signed-in session (DOCTOR) · Withdraw a certificate.
- `PUT /api/v1/doctors/me/consultation` · Session or API key/OAuth · Save my consultation
- `GET /api/v1/doctors/me/diet` · Signed-in session (DOCTOR) · Plan L2: your diet plans (active ones and those ended in the last 30 days) with how well they are followed, plus meal times, food tips an…
- `POST /api/v1/doctors/me/diet` · Signed-in session (DOCTOR) · Set a diet plan from a visit: { appointmentId, templateKey, title, titleHi?, foodType, startsOn, weeks, waterGlasses, meals[{ slot, time,…
- `PUT /api/v1/doctors/me/diet/{id}` · Signed-in session (DOCTOR) · Plan L2: edit an active diet plan (same body as creating it).
- `POST /api/v1/doctors/me/diet/{id}/status` · Signed-in session (DOCTOR) · Plan L2: end a diet plan { status: "done" | "stopped" }.
- `POST /api/v1/doctors/me/documents` · Session or API key/OAuth · Create my document
- `GET /api/v1/doctors/me/documents/{documentId}` · Session or API key/OAuth · Owner-only private document download.
- `GET /api/v1/doctors/me/entitlements` · Session or API key/OAuth · List or read my entitlements
- `GET /api/v1/doctors/me/events` · Signed-in session (DOCTOR) · Plan K1: your health camps, talks and class series (upcoming and the last 60 days), with the form's choices.
- `POST /api/v1/doctors/me/events` · Signed-in session (DOCTOR) · Create an event as a draft: { kind, topic, title, summary, details, audience?, language?, venue, city, mapUrl?, clinicBranchId?, sessions…
- `PATCH /api/v1/doctors/me/events/{id}` · Signed-in session (DOCTOR) · Plan K1: edit an event (same body as create).
- `GET /api/v1/doctors/me/events/{id}/call-back` · Session or API key/OAuth (DOCTOR) · Plan K3: download the call-back list (people with readings outside the usual range) as a CSV file.
- `PUT /api/v1/doctors/me/events/{id}/call-back/{signupId}` · Signed-in session (DOCTOR) · Plan K3: mark how a call-back went { status: "to_call" | "called" | "no_answer" | "booked" | "not_needed", note?
- `POST /api/v1/doctors/me/events/{id}/check-in` · Signed-in session (DOCTOR) · Plan K2: check someone in for today's session: { code } (typed or scanned) or { signupId }.
- `GET /api/v1/doctors/me/events/{id}/desk` · Signed-in session (DOCTOR) · Plan K2: the camp desk: everyone booked, who has come today, and their readings.
- `PUT /api/v1/doctors/me/events/{id}/readings/{signupId}` · Signed-in session (DOCTOR) · Plan K2: save or correct a person's camp readings { systolic, diastolic, sugar, sugarContext, heightCm, weightKg, note, consent }.
- `GET /api/v1/doctors/me/events/{id}/results` · Signed-in session (DOCTOR) · Plan K3: how the event went: attendance, readings, feedback, the call-back list and the thank-you.
- `GET /api/v1/doctors/me/events/{id}/signups` · Signed-in session (DOCTOR) · Plan K1: who has booked: places in booking order, then the waitlist, then cancellations.
- `POST /api/v1/doctors/me/events/{id}/status` · Signed-in session (DOCTOR) · Plan K1: { action: "publish" } shows a draft to patients; { action: "cancel", note?
- `POST /api/v1/doctors/me/events/{id}/thank-you` · Signed-in session (DOCTOR) · Plan K3: send a thank-you { note, leaflets: ["builtin:<key>" | "custom:<id>"] } to everyone who came.
- `POST /api/v1/doctors/me/events/{id}/walk-ins` · Signed-in session (DOCTOR) · Plan K2: add someone who came without booking { name, phone?, age?
- `GET /api/v1/doctors/me/exercises` · Signed-in session (DOCTOR) · Plan L1: your home exercise plans (active ones and those ended in the last 30 days) with progress and pain alerts, plus the exercise libr…
- `POST /api/v1/doctors/me/exercises` · Signed-in session (DOCTOR) · Set home exercises from a visit: { appointmentId, templateKey, title, titleHi?, startsOn, weeks, daysPerWeek, items[{ key, reps, sets, ho…
- `PUT /api/v1/doctors/me/exercises/{id}` · Signed-in session (DOCTOR) · Plan L1: edit an active exercise plan (same body as creating it).
- `POST /api/v1/doctors/me/exercises/{id}/status` · Signed-in session (DOCTOR) · Plan L1: end an exercise plan { status: "done" | "stopped" }.
- `GET /api/v1/doctors/me/handouts` · Signed-in session (DOCTOR) · Built-in leaflets (English and Hindi) and the ones you wrote.
- `POST /api/v1/doctors/me/handouts` · Signed-in session (DOCTOR) · Write a leaflet.
- `PATCH /api/v1/doctors/me/handouts/{id}` · Signed-in session (DOCTOR) · Replace a leaflet you wrote (same body as POST).
- `DELETE /api/v1/doctors/me/handouts/{id}` · Signed-in session (DOCTOR) · Delete my handout
- `GET /api/v1/doctors/me/instant-consults` · Signed-in session (DOCTOR) · Doctor: instant consult settings, waiting requests they can take, active chats and open follow-ups.
- `GET /api/v1/doctors/me/instant-consults/settings` · Signed-in session (DOCTOR) · Doctor: opt-in, online state, hours, minimum price and free follow-up days.
- `PUT /api/v1/doctors/me/instant-consults/settings` · Signed-in session (DOCTOR) · Change any of enabled, onlineHours (0 = offline), startMin, endMin, minFeePaise, followUpFreeDays.
- `GET /api/v1/doctors/me/intake` · Public · Today's open visits with the vitals and reason for visit recorded so far.
- `PUT /api/v1/doctors/me/intake/{appointmentId}` · Public · Record the reason for the visit and vitals before the doctor sees the patient.
- `GET /api/v1/doctors/me/joints` · Signed-in session (DOCTOR) · Plan R2: your patients using Easy joints: warning signs, pain going up, few exercise days and quiet patients first, with weekly pain, exe…
- `POST /api/v1/doctors/me/joints` · Signed-in session (DOCTOR) · Plan R2: { action: "start", patientUserId, areas: ("knee" \| "back" \| "neck" \| "shoulder" \| "hip" \| "ankle")[], worseWith?, reviewDay…
- `GET /api/v1/doctors/me/mind` · Signed-in session (DOCTOR) · Plan P2: your patients using Calm mind who share with their doctors (moods, sleep and check scores, never notes): who may need a call, th…
- `POST /api/v1/doctors/me/mind` · Signed-in session (DOCTOR) · Plan P2: { action: "start", patientUserId } or { action: "call", patientUserId, outcome: "well" \| "support" \| "visit" \| "referred" \|…
- `GET /api/v1/doctors/me/morning-brief` · Signed-in session (DOCTOR) · Today at a glance: visits, who needs a look first, and what is waiting.
- `PATCH /api/v1/doctors/me/morning-brief` · Signed-in session (DOCTOR) · Turn the 7 am notice on or off: { enabled: boolean }.
- `GET /api/v1/doctors/me/no-show` · Signed-in session (DOCTOR) · Visits in the next 48 hours with their no-show risk and the reasons.
- `POST /api/v1/doctors/me/no-show` · Signed-in session (DOCTOR) · Ask one patient to confirm (once per visit).
- `GET /api/v1/doctors/me/note-templates` · Signed-in session (DOCTOR) · Your visit-note templates (most used first) and ready-made ones you have not added.
- `POST /api/v1/doctors/me/note-templates` · Signed-in session (DOCTOR) · { title, chiefComplaint?, examination?, assessment?, plan?
- `DELETE /api/v1/doctors/me/note-templates/{id}` · Signed-in session (DOCTOR) · Delete my note template
- `POST /api/v1/doctors/me/note-templates/{id}/use` · Signed-in session (DOCTOR) · Count a use, so your most used templates come first.
- `GET /api/v1/doctors/me/oauth-clients` · Signed-in session (DOCTOR, SUPER_ADMIN) · List or read my oauth clients
- `POST /api/v1/doctors/me/oauth-clients` · Signed-in session (DOCTOR, SUPER_ADMIN) · Create my oauth client
- `POST /api/v1/doctors/me/oauth-clients/{id}/revoke` · Signed-in session (DOCTOR, SUPER_ADMIN) · Revoke my oauth client
- `GET /api/v1/doctors/me/older-patients` · Signed-in session (DOCTOR) · Plan M3: your older patients (daily check-in or falls tools) who may need a call, with the reasons, the last call and this month's call o…
- `POST /api/v1/doctors/me/older-patients` · Signed-in session (DOCTOR) · Plan M3: note how a call went: { patientUserId, outcome: "fine" | "needs_visit" | "booked" | "no_answer" | "message", note?
- `GET /api/v1/doctors/me/open-slots` · Signed-in session (DOCTOR) · Free slots over the next 3 days per doctor, with waitlisted patients and recall counts.
- `POST /api/v1/doctors/me/open-slots` · Signed-in session (DOCTOR) · Offer a free slot to a waitlisted patient.
- `GET /api/v1/doctors/me/opinions` · Signed-in session (DOCTOR) · Second-opinion requests sent to you: open ones first (soonest due), then the rest.
- `GET /api/v1/doctors/me/opinions/{id}` · Signed-in session (DOCTOR) · One request: the question and the reports the patient shared.
- `POST /api/v1/doctors/me/opinions/{id}/answer` · Signed-in session (DOCTOR) · Send your written answer.
- `POST /api/v1/doctors/me/opinions/{id}/decline` · Signed-in session (DOCTOR) · Decline with a short reason; the patient is refunded in full.
- `GET /api/v1/doctors/me/opinions/settings` · Signed-in session (DOCTOR) · Your written second-opinion price (null = not offered) and the platform's terms.
- `PUT /api/v1/doctors/me/opinions/settings` · Signed-in session (DOCTOR) · Body: feePaise (₹100 to ₹20,000 in paise), or null to stop offering it.
- `GET /api/v1/doctors/me/outcomes` · Signed-in session (DOCTOR) · How patients felt three days after your visits (?days=30|90|180).
- `PATCH /api/v1/doctors/me/outcomes/{id}` · Signed-in session (DOCTOR) · Mark a "not feeling better" answer as handled: { seen: boolean }.
- `GET /api/v1/doctors/me/patient-tracking` · Signed-in session (DOCTOR) · For the consult screen: medicine adherence, health programmes and lab trends of the visit's patient.
- `GET /api/v1/doctors/me/patients` · Signed-in session (DOCTOR) · Your patients: visits, next visit, follow-ups due and your tags.
- `GET /api/v1/doctors/me/patients/{key}` · Signed-in session (DOCTOR) · One patient's file: contact, allergies, follow-ups, and every visit with you, with your notes.
- `GET /api/v1/doctors/me/patients/{key}/activity` · Signed-in session · Your patient's last 7 days of activity when they share it, and the target you set.
- `PUT /api/v1/doctors/me/patients/{key}/activity` · Signed-in session · Set an activity target for your patient: { steps?, active?, note?
- `GET /api/v1/doctors/me/patients/{key}/book` · Signed-in session (DOCTOR) · Your private tags and note for this patient.
- `PUT /api/v1/doctors/me/patients/{key}/book` · Signed-in session (DOCTOR) · { tags?: string[], note?: string } (send only what changed).
- `GET /api/v1/doctors/me/patients/{key}/growth` · Signed-in session (DOCTOR) · { child }: a child patient's growth chart, milestones and vaccines, or null for adults.
- `POST /api/v1/doctors/me/patients/{key}/growth` · Signed-in session (DOCTOR) · Record a measurement taken at the visit.
- `DELETE /api/v1/doctors/me/patients/{key}/growth/{mid}` · Signed-in session (DOCTOR) · Removes a reading you recorded.
- `GET /api/v1/doctors/me/patients/{key}/life-stage` · Signed-in session (DOCTOR) · { pregnancy, cycle } for a patient you have seen: the active pregnancy the family follows, and her cycle summary only if she chose to sha…
- `GET /api/v1/doctors/me/patients/{key}/progress` · Signed-in session (DOCTOR) · How one of your patients is doing over time: readings, medicines, feeling, diary.
- `GET /api/v1/doctors/me/patients/{key}/vitals` · Signed-in session · Blood pressure, pulse and weight readings for one patient, by sitting.
- `POST /api/v1/doctors/me/patients/{key}/vitals` · Signed-in session · Record a reading with its date and time.
- `GET /api/v1/doctors/me/photo` · Session or API key/OAuth · Owner photo preview.
- `PUT /api/v1/doctors/me/photo` · Signed-in session (DOCTOR, SUPER_ADMIN) · Replace the signed-in doctor's profile photo (multipart file).
- `DELETE /api/v1/doctors/me/photo` · Signed-in session (DOCTOR, SUPER_ADMIN) · Remove the signed-in doctor's profile photo.
- `PUT /api/v1/doctors/me/practice` · Session or API key/OAuth · Save my practice
- `GET /api/v1/doctors/me/prep` · Signed-in session (DOCTOR) · Pre-visit briefs for every visit today or tomorrow (?day=today|tomorrow).
- `GET /api/v1/doctors/me/prescription-report` · Signed-in session (DOCTOR, SUPER_ADMIN) · The doctor's own prescription report.
- `GET /api/v1/doctors/me/procedures` · Signed-in session (DOCTOR) · Plan J1: your planned procedures (upcoming and the last 30 days) and the starting library.
- `POST /api/v1/doctors/me/procedures` · Signed-in session (DOCTOR) · Plan a procedure from a visit: { appointmentId, templateKey, title, titleHi?, scheduledAt, place?, costMin?, costMax?, steps[], infoEn, i…
- `PUT /api/v1/doctors/me/procedures/{id}` · Signed-in session (DOCTOR) · Plan J1: edit a planned procedure (same body as creating it).
- `POST /api/v1/doctors/me/procedures/{id}/status` · Signed-in session (DOCTOR) · Plan J1: mark a procedure { status: "done" | "cancelled" }.
- `GET /api/v1/doctors/me/procedures/board` · Signed-in session (DOCTOR) · Plan J3: upcoming procedures for the calendar (today onwards, 60 days) and outcome numbers for the last 90 days.
- `PUT /api/v1/doctors/me/professional` · Session or API key/OAuth · Save my professional
- `GET /api/v1/doctors/me/programs` · Signed-in session (DOCTOR) · Patients on your health programmes, those off target or not logging first.
- `POST /api/v1/doctors/me/programs` · Signed-in session (DOCTOR) · Start a programme (or update its targets) for the patient of a visit.
- `DELETE /api/v1/doctors/me/programs/{id}` · Signed-in session (DOCTOR) · End a programme.
- `GET /api/v1/doctors/me/questions` · Signed-in session (DOCTOR) · Doctor's open questions in their specialities (tab=open) or the ones they answered (tab=answered).
- `PUT /api/v1/doctors/me/questions/{id}/answer` · Signed-in session (DOCTOR) · Answer a question (or edit your answer).
- `GET /api/v1/doctors/me/quick-replies` · Signed-in session (DOCTOR) · Your saved replies, most used first, plus starters you have not added.
- `POST /api/v1/doctors/me/quick-replies` · Signed-in session (DOCTOR) · Save a reply: { title, body }.
- `PUT /api/v1/doctors/me/quick-replies/{id}` · Signed-in session (DOCTOR) · Edit a saved reply: { title, body }.
- `DELETE /api/v1/doctors/me/quick-replies/{id}` · Signed-in session (DOCTOR) · Delete my quick reply
- `POST /api/v1/doctors/me/quick-replies/{id}/use` · Signed-in session (DOCTOR) · Count a use, so your most used replies come first.
- `GET /api/v1/doctors/me/quit-support` · Signed-in session (DOCTOR) · Plan N2: your patients who are trying to quit tobacco, who may need a call, recent patients you can start a plan with, and the dependence…
- `POST /api/v1/doctors/me/quit-support` · Signed-in session (DOCTOR) · Plan N2: { action: "start", patientUserId, products, perDay, costPerDay, quitDate, reasons, answers?
- `GET /api/v1/doctors/me/recall` · Signed-in session (DOCTOR) · Patients who should come back: overdue follow-ups, not feeling better, medicines running out.
- `POST /api/v1/doctors/me/recall` · Signed-in session (DOCTOR) · Send one patient a "time to come back" message with a booking link.
- `GET /api/v1/doctors/me/recall/campaigns` · Signed-in session (DOCTOR) · Past recall campaigns with how many patients booked afterwards.
- `POST /api/v1/doctors/me/recall/campaigns` · Signed-in session (DOCTOR) · Send the recall message to everyone matching.
- `GET /api/v1/doctors/me/referral-doctors` · Signed-in session (DOCTOR) · Doctors you can refer to, by name or speciality (?q=, at least 2 letters).
- `GET /api/v1/doctors/me/referrals` · Signed-in session (DOCTOR) · Referrals you received (open first) and sent.
- `POST /api/v1/doctors/me/referrals` · Signed-in session (DOCTOR) · Refer the patient of one of your visits to another doctor.
- `POST /api/v1/doctors/me/referrals/{id}` · Signed-in session (DOCTOR) · Reply to a referral you received: { action: "accept" | "decline", note?
- `DELETE /api/v1/doctors/me/referrals/{id}` · Signed-in session (DOCTOR) · Withdraw a referral you sent that hasn't been booked.
- `GET /api/v1/doctors/me/refills` · Signed-in session (DOCTOR) · Refill requests addressed to the signed-in doctor, open ones first.
- `POST /api/v1/doctors/me/refills/{id}` · Signed-in session (DOCTOR) · { decision: "APPROVED" | "DECLINED", note?
- `GET /api/v1/doctors/me/report-reviews` · Signed-in session (DOCTOR) · Reports patients sent for a look: waiting (oldest first), then recently answered.
- `POST /api/v1/doctors/me/report-reviews/{id}` · Signed-in session (DOCTOR) · Answer: { verdict: normal | discuss | change_medicine | repeat_test, reply?
- `GET /api/v1/doctors/me/rx-sample` · Signed-in session (DOCTOR) · A sample prescription PDF on the doctor's own letterhead, with their signature.
- `GET /api/v1/doctors/me/schedule-exceptions` · Public · List or read my schedule exceptions
- `POST /api/v1/doctors/me/schedule-exceptions` · Public · Create my schedule exception
- `DELETE /api/v1/doctors/me/schedule-exceptions/{id}` · Public · Delete my schedule exception
- `GET /api/v1/doctors/me/signature` · Signed-in session (DOCTOR) · The signed-in doctor's signature image, as printed on prescriptions.
- `POST /api/v1/doctors/me/signature` · Signed-in session (DOCTOR) · Create my signature
- `PUT /api/v1/doctors/me/signature` · Signed-in session (DOCTOR) · Upload or replace the signature (multipart file, PNG or JPG).
- `DELETE /api/v1/doctors/me/signature` · Signed-in session (DOCTOR) · Remove my signature
- `POST /api/v1/doctors/me/submit` · Session or API key/OAuth · Create my submit
- `GET /api/v1/doctors/me/subscription` · Session or API key/OAuth · List or read my subscription
- `GET /api/v1/doctors/me/sugar` · Signed-in session (DOCTOR) · Plan Q2: your patients using Steady sugar: lows, very high readings, readings out of range and quiet patients first, with targets, HbA1c…
- `POST /api/v1/doctors/me/sugar` · Signed-in session (DOCTOR) · Plan Q2: { action: "start", patientUserId, conditions: ("diabetes" \| "bp")[], lowRisk?, targets?
- `GET /api/v1/doctors/me/thank-you-notes` · Signed-in session (DOCTOR) · Notes patients sent you.
- `PATCH /api/v1/doctors/me/thank-you-notes` · Signed-in session (DOCTOR) · Show notes on your public profile: { enabled: boolean }.
- `PATCH /api/v1/doctors/me/thank-you-notes/{id}` · Signed-in session (DOCTOR) · Take one note off your public profile, or put it back: { hidden: boolean }.
- `GET /api/v1/doctors/me/visit-brief` · Signed-in session (DOCTOR) · Pre-visit brief for one of your visits (?appointmentId=).
- `GET /api/v1/doctors/me/visit-handouts` · Signed-in session (DOCTOR) · Leaflets given at one visit, all you can give, and suggestions.
- `POST /api/v1/doctors/me/visit-handouts` · Signed-in session (DOCTOR) · Give a leaflet.
- `DELETE /api/v1/doctors/me/visit-handouts/{id}` · Signed-in session (DOCTOR) · Take back a leaflet given by mistake.
- `GET /api/v1/doctors/me/visit-voice` · Signed-in session (DOCTOR) · Plan G3: the voice message for the patient on this visit (?appointmentId=).
- `POST /api/v1/doctors/me/visit-voice` · Signed-in session (DOCTOR) · Record or replace it: multipart file (webm, ogg, m4a, mp3 or wav, up to 5 MB and 2 minutes) and durationSec.
- `DELETE /api/v1/doctors/me/visit-voice` · Signed-in session (DOCTOR) · Take the voice message back.
- `GET /api/v1/doctors/me/webhooks` · Signed-in session (DOCTOR, SUPER_ADMIN) · List or read my webhooks
- `POST /api/v1/doctors/me/webhooks` · Signed-in session (DOCTOR, SUPER_ADMIN) · Create my webhook
- `PATCH /api/v1/doctors/me/webhooks/{id}` · Signed-in session (DOCTOR, SUPER_ADMIN) · Update my webhook
- `DELETE /api/v1/doctors/me/webhooks/{id}` · Signed-in session (DOCTOR, SUPER_ADMIN) · Delete my webhook
- `GET /api/v1/doctors/me/webhooks/{id}/deliveries` · Signed-in session (DOCTOR, SUPER_ADMIN) · List or read my deliveries for a webhook
- `POST /api/v1/doctors/me/webhooks/{id}/test` · Signed-in session (DOCTOR, SUPER_ADMIN) · Test my webhook
- `GET /api/v1/doctors/me/week` · Signed-in session (DOCTOR) · Your last 7 days against the 7 before, what needs you, and what's booked ahead.
- `GET /api/v1/doctors/me/year` · Signed-in session (DOCTOR) · The signed-in doctor's year in practice.
- `GET /api/v1/doctors/me/year/card` · Signed-in session (DOCTOR) · PNG share card of the signed-in doctor's year in practice.

### Embed

- `GET /api/v1/embed/{slug}` · Public · Booking widget data: the doctor or clinic (kind=clinic) and the next open times.

### Events

- `GET /api/v1/events` · Public · Public (Plan K1): upcoming health camps, talks and classes, soonest first.
- `GET /api/v1/events/{slug}` · Public · Public (Plan K1): one event.
- `GET /api/v1/events/{slug}/calendar` · Public · Public (Plan K1): "Add to calendar" for an event, one entry per session.
- `POST /api/v1/events/{slug}/feedback` · Signed-in session (PATIENT) · Plan K3: rate an event you came to { rating: 1-5, recommend?, comment?
- `POST /api/v1/events/{slug}/signup` · Signed-in session (PATIENT) · Plan K1: book a place { who: "self" | familyMemberId }.

### Health

- `GET /api/v1/health` · Public · List or read health

### Health concerns

- `GET /api/v1/health-concerns` · Public · Public list of problems and body areas, each mapped to a speciality (for the problem finder).

### Insurers

- `GET /api/v1/insurers` · Public · Public: active insurers, TPAs and government schemes (for filters and forms).

### Invoices

- `GET /api/v1/invoices` · Session or API key/OAuth · List or read invoices
- `GET /api/v1/invoices/{id}` · Session or API key/OAuth · Get one invoice
- `POST /api/v1/invoices/{id}/einvoice` · Session or API key/OAuth · Create einvoice for an invoice
- `GET /api/v1/invoices/{id}/pdf` · Session or API key/OAuth · List or read pdf for an invoice

### Lab tests

- `GET /api/v1/lab-tests` · Public · Lab tests and packages from partner labs: q, concern, city, lab, kind, limit, offset.
- `GET /api/v1/lab-tests/{slug}` · Public · One lab test or package with its lab and more tests from the same lab.
- `GET /api/v1/lab-tests/by-ids` · Public · Cart lookup: ids is a comma-separated list of test ids (up to 30).
- `GET /api/v1/lab-tests/filters` · Public · Browse filters: concerns that have tests and the cities partner labs are in.
- `GET /api/v1/lab-tests/pincode` · Public · Does the lab collect samples at home in this pincode?
- `GET /api/v1/lab-tests/slots` · Public · Open collection or visit times at a lab: clinicSlug, mode (HOME or LAB_VISIT), date (YYYY-MM-DD).

### Languages

- `GET /api/v1/languages` · Public · List or read languages

### Me (signed-in user)

- `GET /api/v1/me` · Signed-in session · List or read my resource
- `GET /api/v1/me/accepted-insurers` · Signed-in session (DOCTOR) · The signed-in doctor's accepted insurers (InsuranceProvider ids).
- `PUT /api/v1/me/accepted-insurers` · Signed-in session (DOCTOR) · Save my accepted insurers
- `GET /api/v1/me/activity` · Signed-in session · Steps, workouts and readings for ?days=7|30|90, for the account holder or ?member=.
- `PUT /api/v1/me/activity` · Signed-in session · Save a day's totals: { date, steps?, distanceKm?, calories?, member?
- `DELETE /api/v1/me/activity` · Signed-in session · Remove a day's totals: ?date=&member=.
- `GET /api/v1/me/activity/doctors` · Signed-in session · Doctors you have seen: whether each sees your weekly activity summary, and the target each set.
- `PUT /api/v1/me/activity/doctors` · Signed-in session · Share the weekly activity summary with a doctor, or stop: { doctorId, share }.
- `DELETE /api/v1/me/activity/doctors` · Signed-in session · Remove a doctor's activity target from your page (?doctor=).
- `GET /api/v1/me/activity/phone` · Signed-in session · Phone sync: whether it is on, the connected phone, and whether synced data is kept.
- `PUT /api/v1/me/activity/phone` · Signed-in session · Connect this phone or change what it may read: { platform: "health_connect"|"apple_health", deviceId, kinds }.
- `DELETE /api/v1/me/activity/phone` · Signed-in session · Disconnect the phone.
- `POST /api/v1/me/activity/sessions` · Signed-in session (PATIENT) · Add a workout: { date, kind, minutes, effort: 1|2|3, member?
- `DELETE /api/v1/me/activity/sessions/{id}` · Signed-in session (PATIENT) · Remove a workout.
- `POST /api/v1/me/activity/sync` · Signed-in session (PATIENT) · Whole days from the connected phone: { deviceId, days: [{ date, steps?, distanceKm?, calories?, sleepMinutes?, restingPulse?, heart?, wor…
- `GET /api/v1/me/affected-visits` · Signed-in session (DOCTOR, SUPER_ADMIN) · Upcoming visits (14 days) that fall in time the signed-in doctor blocked or a running break.
- `POST /api/v1/me/affected-visits` · Signed-in session (DOCTOR, CLINIC_OWNER, CLINIC_STAFF, SUPER_ADMIN) · Bulk change: { action: "move_next" | "cancel", ids: string[], note?
- `GET /api/v1/me/announcements` · Signed-in session (DOCTOR, CLINIC_OWNER, SUPER_ADMIN) · List or read my announcements
- `POST /api/v1/me/announcements` · Signed-in session (DOCTOR, CLINIC_OWNER, SUPER_ADMIN) · { scope, title, body, href?, audience: all|recent|branch|tag, months?, branchId?, tag?
- `GET /api/v1/me/break` · Signed-in session · Current short break for the signed-in doctor, or ?doctorProfileId= for a clinic's doctor.
- `POST /api/v1/me/break` · Signed-in session · Start a short break: { minutes: 10 | 15 | 30 | 45 | 60 | null, reason?: "emergency" | "ward" | "personal" | "lunch", doctorProfileId?
- `DELETE /api/v1/me/break` · Signed-in session · End the break now ("I'm back").
- `GET /api/v1/me/breathe` · Signed-in session (PATIENT) · Plan O1: the breathing plan (asthma or COPD action plan), today's check, the last 7 and 14 days, inhaler technique and the monthly contro…
- `POST /api/v1/me/breathe` · Signed-in session (PATIENT) · Plan O1: { action: "setup", condition, reliever, preventer?, preventerDose?, inhalers, bestPeakFlow?, triggers?, amberNote?, redNote?, do…
- `GET /api/v1/me/care-plan` · Signed-in session · My care plan: the live plan, allowance used this month and today, covered family.
- `POST /api/v1/me/care-plan/cancel` · Signed-in session · Stop renewing my care plan; it stays usable until the paid period ends.
- `POST /api/v1/me/care-plan/checkout` · Signed-in session · Buy a care plan { planCode, idempotencyKey }: a recurring gateway subscription; pay it at /pay/{paymentId}.
- `PUT /api/v1/me/care-plan/members` · Signed-in session · Choose which family members my care plan covers: { memberIds }.
- `GET /api/v1/me/caregivers` · Signed-in session (PATIENT) · People who help with my care, and people I help.
- `POST /api/v1/me/caregivers` · Signed-in session (PATIENT) · Ask to help someone: { phone, relation }.
- `PUT /api/v1/me/caregivers/{id}` · Signed-in session (PATIENT) · The person being helped answers a request: { approve: boolean }.
- `PATCH /api/v1/me/caregivers/{id}` · Signed-in session (PATIENT) · The helper turns missed-dose alerts on or off: { doseAlerts: boolean }.
- `DELETE /api/v1/me/caregivers/{id}` · Signed-in session (PATIENT) · Either side stops sharing.
- `POST /api/v1/me/caregivers/confirm` · Signed-in session (PATIENT) · Enter the code the person read out: { phone, code }.
- `GET /api/v1/me/caring/{id}` · Signed-in session (PATIENT) · What a caregiver sees for the person they help: visits, doses, medicines, reports.
- `POST /api/v1/me/caring/{id}/book` · Signed-in session (PATIENT) · Book a visit for the person you help.
- `GET /api/v1/me/caring/{id}/check-in` · Signed-in session (PATIENT) · Plan M1: a caregiver sees the daily check-in of the person they help.
- `POST /api/v1/me/caring/{id}/check-in` · Signed-in session (PATIENT) · Plan M1: a caregiver who is with the person checks in for them: { status, feelings?, note?
- `PUT /api/v1/me/caring/{id}/check-in` · Signed-in session (PATIENT) · Plan M1: a caregiver turns the daily check-in on or off, or moves its time: { active?, dueMinute?
- `GET /api/v1/me/caring/{id}/falls` · Signed-in session (PATIENT) · Plan M2: a caregiver sees the falls, home safety checklist and fall-risk check of the person they help.
- `POST /api/v1/me/caring/{id}/falls` · Signed-in session (PATIENT) · Plan M2: a caregiver notes a fall, fills in the home safety checklist or takes the fall-risk check with the person.
- `PUT /api/v1/me/caring/{id}/simple-mode` · Signed-in session (PATIENT) · Plan H1: a caregiver switches Simple mode for the person they help.
- `GET /api/v1/me/challenges` · Signed-in session (PATIENT) · Plan I2: your challenges, clinic ones you can join, challenge types and badges (?lang=hi for Hindi names).
- `POST /api/v1/me/challenges` · Signed-in session (PATIENT) · Start a family challenge: { templateKey, days: 7 | 21, startDate?
- `POST /api/v1/me/challenges/{id}/checkin` · Signed-in session (PATIENT) · Plan I2: tick off today (or { day: "yesterday" }); { undo: true } takes it back.
- `POST /api/v1/me/challenges/{id}/cheer` · Signed-in session (PATIENT) · Plan I2: cheer another member on, once a day: { toUserId }.
- `POST /api/v1/me/challenges/{id}/leave` · Signed-in session (PATIENT) · Plan I2: leave a challenge.
- `POST /api/v1/me/challenges/join` · Signed-in session (PATIENT) · Plan I2: join a family challenge with { code }, or a doctor's or clinic's with { challengeId }.
- `GET /api/v1/me/check-in` · Signed-in session (PATIENT) · Plan M1: the daily "I'm okay" check-in: today's state, the last 30 days, the streak and who is told.
- `POST /api/v1/me/check-in` · Signed-in session (PATIENT) · Plan M1: check in for today: { status: "ok" | "unwell", feelings?, note?
- `PUT /api/v1/me/check-in` · Signed-in session (PATIENT) · Plan M1: turn the daily check-in on or off, or move its time: { active?, dueMinute?
- `GET /api/v1/me/check-in/{id}` · Signed-in session · Get one my check in
- `PUT /api/v1/me/check-in/{id}` · Signed-in session · Pre-visit form: symptoms, sinceWhen, allergies, currentMedicines, notes.
- `GET /api/v1/me/checkups` · Signed-in session (PATIENT) · Plan I3: yearly check-ups for everyone in the account, by age and sex (?lang=hi).
- `POST /api/v1/me/checkups` · Signed-in session (PATIENT) · Tick a check-up done this year: { subjectKey, itemKey, done?
- `GET /api/v1/me/children` · Signed-in session · Your children (under 18 with a date of birth) and who still needs one.
- `GET /api/v1/me/children/{id}` · Signed-in session · Growth chart, milestones and vaccines for one child.
- `PATCH /api/v1/me/children/{id}` · Signed-in session · { sex: "female" | "male" }, which picks the WHO growth curves.
- `POST /api/v1/me/children/{id}/growth` · Signed-in session · { measuredOn?: "yyyy-mm-dd", weightKg?, heightCm?, headCm?, note?
- `DELETE /api/v1/me/children/{id}/growth/{mid}` · Signed-in session · Removes a reading you added at home.
- `PUT /api/v1/me/children/{id}/milestones` · Signed-in session · { milestoneKey, checked: boolean }
- `GET /api/v1/me/color-theme` · Session or API key/OAuth · GET /api/v1/me/color-theme → { colorTheme, options }.
- `POST /api/v1/me/color-theme` · Session or API key/OAuth · POST { colorTheme } → { colorTheme }.
- `PATCH /api/v1/me/color-theme` · Session or API key/OAuth · PATCH { colorTheme } → { colorTheme }.
- `GET /api/v1/me/consult/{id}` · Signed-in session · Get one my consult
- `PUT /api/v1/me/consult/{id}` · Signed-in session · Save the visit's prescription: { items: RxLine[], notes?
- `PUT /api/v1/me/consult/{id}/health-profile` · Signed-in session (DOCTOR, SUPER_ADMIN) · The doctor updates the patient's allergies, sex, date of birth or pregnancy.
- `POST /api/v1/me/consult/{id}/safety` · Signed-in session (DOCTOR, SUPER_ADMIN) · Safety checks for the draft prescription: allergies, the same medicine twice, two of one class, daily maximums, children's doses, pregnan…
- `GET /api/v1/me/cycle` · Signed-in session · Your periods, averages and predictions.
- `PATCH /api/v1/me/cycle` · Signed-in session · { shareWithDoctors: boolean }
- `POST /api/v1/me/cycle/periods` · Signed-in session · { startOn, endOn?, flow?, symptoms?: string[], note?
- `PATCH /api/v1/me/cycle/periods/{id}` · Signed-in session · Send only what changed (for example { endOn } when the period ends).
- `DELETE /api/v1/me/cycle/periods/{id}` · Signed-in session · Delete my period
- `GET /api/v1/me/daily-tip` · Signed-in session (PATIENT) · Plan I1: today's health tip and this week's quiz (?lang=hi for Hindi where written).
- `POST /api/v1/me/daily-tip/helpful` · Signed-in session (PATIENT) · Plan I1: "Was this helpful?" on a tip you were shown.
- `POST /api/v1/me/daily-tip/quiz` · Signed-in session (PATIENT) · Plan I1: answer this week's quiz.
- `GET /api/v1/me/diary` · Signed-in session (PATIENT) · The health diary: today, streak, this week's summary and the last 30 entries.
- `PUT /api/v1/me/diary` · Signed-in session (PATIENT) · Save today's or yesterday's entry: { date?, mood, energy?, sleepHours?, pain?, symptoms?, note?
- `PUT /api/v1/me/diary/settings` · Signed-in session (PATIENT) · Share a summary of the diary with doctors you visit: { shared }.
- `GET /api/v1/me/diet` · Signed-in session (PATIENT) · Plan L2: diet plans your doctor has set for you or your family, with today's meals, the plate check, water and this week.
- `POST /api/v1/me/diet/{id}/log` · Signed-in session (PATIENT) · Plan L2: today's diet log: tick a meal { mealId, done }, and/or { plate: ["veg", "protein", "grain", "curd", "fruit"], water: 0-30, avoid…
- `PUT /api/v1/me/digest` · Signed-in session · Turn the weekly / daily summary email on or off: { on: boolean }.
- `GET /api/v1/me/doctor-day` · Signed-in session (DOCTOR, SUPER_ADMIN) · Doctor's current "running late" notice: { runningLate: { minutes, until } }.
- `POST /api/v1/me/doctor-day` · Signed-in session (DOCTOR, SUPER_ADMIN) · Doctor's day controls.
- `GET /api/v1/me/earnings/export` · Signed-in session (DOCTOR, SUPER_ADMIN) · Payments in the chosen period (range, or from/to) as CSV for the doctor's accountant.
- `POST /api/v1/me/email` · Public · Email a code to verify the account address.
- `PUT /api/v1/me/email` · Public · Mark the address verified with its code.
- `GET /api/v1/me/embed` · Signed-in session · Booking widget: the embed snippet and the sites allowed to show it (kind=doctor|clinic).
- `PUT /api/v1/me/embed` · Signed-in session · Set the sites allowed to show the booking widget { domains }.
- `GET /api/v1/me/emergency-cards` · Signed-in session (PATIENT) · Emergency cards for you and each family member.
- `PUT /api/v1/me/emergency-cards` · Signed-in session (PATIENT) · Save one card: { familyMemberId?, bloodGroup?, conditions?, contacts?, notes?, enabled?
- `POST /api/v1/me/emergency-cards/rotate` · Signed-in session (PATIENT) · Make a new QR link; the old one stops working: { familyMemberId?
- `GET /api/v1/me/events` · Signed-in session (PATIENT) · Plan K1: your places at health camps and classes, and waitlist places with your number in line.
- `POST /api/v1/me/events/signups/{id}/cancel` · Signed-in session (PATIENT) · Plan K1: give up a place or leave the waitlist.
- `GET /api/v1/me/events/signups/{id}/certificate` · Signed-in session (PATIENT) · Plan K3: the certificate for a class series attended well (three quarters of the sessions).
- `GET /api/v1/me/exercises` · Signed-in session (PATIENT) · Plan L1: home exercises your doctor has set for you or your family, with today's list, this week and how to do each one.
- `POST /api/v1/me/exercises/{id}/log` · Signed-in session (PATIENT) · Plan L1: today's exercise log: tick an exercise { itemId, done }, and/or { pain: 0-10, hurt, hurtItem, note }.
- `GET /api/v1/me/falls` · Signed-in session (PATIENT) · Plan M2: falls noted in the last two years, the home safety checklist, the yearly fall-risk check and the balance exercise suggestion.
- `POST /api/v1/me/falls` · Signed-in session (PATIENT) · Plan M2: { action: "fall", fall: { day?, minute?, place, hurt?, gotUp?, note?
- `GET /api/v1/me/family-due` · Signed-in session · What's due for each person in the family: readings, vaccines, low medicines, today's doses.
- `GET /api/v1/me/family-score` · Signed-in session · Family health score: per person, a 0 to 100 score for how up to date their care is, with the checks behind it.
- `PATCH /api/v1/me/feedback-inbox/{id}` · Signed-in session (DOCTOR, CLINIC_OWNER, SUPER_ADMIN) · Owner or doctor marks low feedback as handled: { scope: "clinic" | "doctor", note?
- `GET /api/v1/me/feedback/{id}` · Signed-in session · Get one my feedback
- `PUT /api/v1/me/feedback/{id}` · Signed-in session · { score: 0–10, comment?
- `GET /api/v1/me/follow-ups` · Signed-in session · The patient's open follow-ups.
- `POST /api/v1/me/follow-ups` · Signed-in session (DOCTOR, SUPER_ADMIN) · Doctor sets a follow-up: { appointmentId, inDays | dueDate, note }.
- `DELETE /api/v1/me/follow-ups/{id}` · Signed-in session · Patient (or the doctor) dismisses a follow-up.
- `GET /api/v1/me/goals` · Signed-in session (PATIENT) · Health goals with this week's progress and streak.
- `POST /api/v1/me/goals` · Signed-in session (PATIENT) · Set a goal: { kind: weight|bp|sugar|diary|steps|active, target, target2?, current?
- `DELETE /api/v1/me/goals/{id}` · Signed-in session (PATIENT) · End a goal (it stays in the list for a while as ended).
- `GET /api/v1/me/handouts` · Signed-in session · Leaflets your doctors gave you and your family, newest first.
- `GET /api/v1/me/handouts/{id}` · Signed-in session · One leaflet as blocks (en, and hi when there is a Hindi version).
- `GET /api/v1/me/health-checks` · Signed-in session (PATIENT) · Plan G2: diabetes risk, mood and worry checks (questions, latest results, history) and the BP and weight check.
- `POST /api/v1/me/health-checks` · Signed-in session (PATIENT) · Save a finished check: { kind: "idrs" | "phq9" | "gad7", answers: number[], share?: boolean, lang?
- `POST /api/v1/me/health-checks/{id}/share` · Signed-in session (PATIENT) · Plan G2: share a check result with your doctors (shown in their pre-visit brief), or stop: { shared: boolean }.
- `PUT /api/v1/me/health-checks/height` · Signed-in session (PATIENT) · Plan G2: your height for the weight check: { heightCm: number | null }.
- `GET /api/v1/me/health-profile` · Signed-in session (PATIENT) · Allergies, sex, date of birth and pregnancy for you and each family member.
- `PUT /api/v1/me/health-profile` · Signed-in session (PATIENT) · Save one person's facts: { familyMemberId?, allergies?, sex?, dateOfBirth?, pregnancy?
- `GET /api/v1/me/health-records` · Signed-in session · Records, timeline and vitals for the health record page.
- `POST /api/v1/me/health-records` · Signed-in session · Multipart upload: file, title, kind, recordDate, familyMemberId.
- `GET /api/v1/me/health-records/{id}` · Signed-in session · The file itself, for the owner or a doctor the record is shared with.
- `PATCH /api/v1/me/health-records/{id}` · Signed-in session · Update my health record
- `DELETE /api/v1/me/health-records/{id}` · Signed-in session · Delete my health record
- `GET /api/v1/me/health-records/{id}/values` · Signed-in session · Values read from one of your PDF lab reports, for you to check.
- `POST /api/v1/me/health-records/{id}/values` · Signed-in session · Save the values you checked.
- `GET /api/v1/me/home-visits` · Signed-in session (DOCTOR, SUPER_ADMIN) · The signed-in doctor's home visit settings.
- `PUT /api/v1/me/home-visits` · Signed-in session (DOCTOR, SUPER_ADMIN) · Save my home visits
- `GET /api/v1/me/insurance` · Signed-in session · The signed-in patient's policies.
- `POST /api/v1/me/insurance` · Signed-in session · Create my insurance
- `PATCH /api/v1/me/insurance/{id}` · Signed-in session · Owner only: the policy must belong to the signed-in patient.
- `DELETE /api/v1/me/insurance/{id}` · Signed-in session · Delete my insurance
- `GET /api/v1/me/joints` · Signed-in session (PATIENT) · Plan R1: Easy joints: the chosen joints, today's pain note, the daily home exercises, the last 7, 14 and 30 days, warning signs, the flar…
- `POST /api/v1/me/joints` · Signed-in session (PATIENT) · Plan R1: { action: "setup", areas: ("knee" \| "back" \| "neck" \| "shoulder" \| "hip" \| "ankle")[], worseWith?: ("stairs" \| "sitting" \…
- `GET /api/v1/me/lab-bookings` · Signed-in session · The signed-in patient's lab test orders, newest first.
- `POST /api/v1/me/lab-bookings` · Signed-in session · Order lab tests from one lab (pay first): { testIds, mode, slotStart, idempotencyKey, addressLine?, pincode?, couponCode?, useCredit?
- `GET /api/v1/me/lab-bookings/{id}` · Signed-in session · One of the patient's lab orders with its status history and refund options.
- `POST /api/v1/me/lab-bookings/{id}/cancel` · Signed-in session · Cancel a lab order before the sample is taken; the refund follows the visit refund policy.
- `GET /api/v1/me/lab-suggestions` · Signed-in session (DOCTOR) · Doctor: lab tests suggested to patients, newest first.
- `POST /api/v1/me/lab-suggestions` · Signed-in session (DOCTOR) · Doctor: suggest tests from one partner lab after a visit { appointmentId, testIds, note?
- `GET /api/v1/me/lab-suggestions/{token}` · Signed-in session · Patient: a doctor's suggested tests behind a one-tap booking link.
- `GET /api/v1/me/lab-suggestions/labs` · Signed-in session (DOCTOR) · Doctor: partner labs and their tests to suggest from.
- `GET /api/v1/me/lab-values` · Signed-in session · Lab result trends for the patient, or a family member with ?member=.
- `POST /api/v1/me/lab-values` · Signed-in session · Add a result: { test, value, takenOn (YYYY-MM-DD), familyMemberId?, note?
- `DELETE /api/v1/me/lab-values/{id}` · Signed-in session · Remove one of your lab results.
- `PATCH /api/v1/me/locale` · Session or API key/OAuth · Update my locale
- `GET /api/v1/me/medicine-cabinet` · Signed-in session · Medicines kept at home, expired and expiring first.
- `POST /api/v1/me/medicine-cabinet` · Signed-in session · { name, strength?, form?, quantity?, expiresOn?: "yyyy-mm" | "yyyy-mm-dd", note?
- `PATCH /api/v1/me/medicine-cabinet/{id}` · Signed-in session · Send only the fields that changed.
- `DELETE /api/v1/me/medicine-cabinet/{id}` · Signed-in session · Delete my medicine cabinet
- `DELETE /api/v1/me/medicine-cabinet/expired` · Signed-in session · Remove every expired medicine at once, after throwing them out.
- `GET /api/v1/me/medicine-search` · Signed-in session (DOCTOR, SUPER_ADMIN) · Medicine suggestions for the prescription writer (three letters or more): the doctor's usual medicines first, then the starter list.
- `GET /api/v1/me/medicines` · Signed-in session · Reminders, today's doses and the 7-day adherence.
- `POST /api/v1/me/medicines` · Signed-in session · { prescriptionId } to add every line of a prescription, or { medicineName, dosage, times, days, pillsLeft?, refillAtPills?
- `PATCH /api/v1/me/medicines/{id}` · Signed-in session · Update my medicine
- `DELETE /api/v1/me/medicines/{id}` · Signed-in session · Delete my medicine
- `POST /api/v1/me/medicines/dose` · Signed-in session · { reminderId, slot: "08:00", status: "taken" | "skipped" | "undo", at?
- `GET /api/v1/me/messages` · Signed-in session (DOCTOR, SUPER_ADMIN) · Doctor: visit threads with unread counts.
- `GET /api/v1/me/messages/{id}` · Signed-in session · Patient or doctor of the visit.
- `POST /api/v1/me/messages/{id}` · Signed-in session · { body }
- `POST /api/v1/me/messages/{id}/photos` · Signed-in session · Multipart file (JPG, PNG or WebP up to 10 MB) and optional caption.
- `GET /api/v1/me/messages/{id}/photos/{messageId}` · Signed-in session · The photo, for the visit's patient or doctor only.
- `GET /api/v1/me/messages/settings` · Signed-in session (DOCTOR, SUPER_ADMIN) · List or read my settings
- `PUT /api/v1/me/messages/settings` · Signed-in session (DOCTOR, SUPER_ADMIN) · { enabled?, windowDays?, hours?
- `GET /api/v1/me/mind` · Signed-in session (PATIENT) · Plan P1: Calm mind: today's mood and sleep, the last 7 and 30 days, the two-week check, calm tools and settings.
- `POST /api/v1/me/mind` · Signed-in session (PATIENT) · Plan P1: { action: "day", day?, mood: 1-5, tags?, note?, bedtime?: "HH:MM", wakeTime?: "HH:MM", rested?: "tired" \| "okay" \| "fresh" },…
- `GET /api/v1/me/moments` · Signed-in session (PATIENT) · Plan I3: birthday, "one year with Dr X", seasonal and local alerts and check-ups due, for Home (?lang=hi).
- `POST /api/v1/me/moments/dismiss` · Signed-in session (PATIENT) · Plan I3: close a Home moment: { key }.
- `GET /api/v1/me/notification-preferences` · Signed-in session · List or read my notification preferences
- `PUT /api/v1/me/notification-preferences` · Signed-in session · Save my notification preferences
- `GET /api/v1/me/notifications` · Signed-in session · Inbox.
- `PATCH /api/v1/me/notifications` · Signed-in session · Mark read: { ids: [...] } or {} for all.
- `GET /api/v1/me/opinions` · Signed-in session · Your written second-opinion questions, newest first.
- `POST /api/v1/me/opinions` · Signed-in session · Ask a doctor for a written second opinion.
- `GET /api/v1/me/opinions/{id}` · Signed-in session · One of your second-opinion questions, with the doctor's answer when ready.
- `POST /api/v1/me/opinions/{id}/cancel` · Signed-in session · Withdraw a question that hasn't been answered yet; a paid one is refunded in full.
- `GET /api/v1/me/opinions/doctors` · Signed-in session · Doctors who give written second opinions, cheapest first.
- `POST /api/v1/me/patients/recall` · Signed-in session (DOCTOR, SUPER_ADMIN) · Doctor sends a "time for a check-up" nudge: { patientUserId, familyMemberId?, message?
- `GET /api/v1/me/payout-account` · Public · The signed-in doctor's payout account (account number: last 4 only).
- `PUT /api/v1/me/payout-account` · Public · Save my payout account
- `GET /api/v1/me/payouts` · Public · The signed-in doctor's payouts, payout account and payout schedule.
- `GET /api/v1/me/payouts/statement` · Public · The signed-in doctor's payout statement as CSV.
- `POST /api/v1/me/phone` · Public · Send a code to a mobile number (phone) to put on the signed-in account.
- `PUT /api/v1/me/phone` · Public · Save the number with its code; it is then marked verified.
- `GET /api/v1/me/photo` · Signed-in session · The signed-in person's own photo.
- `PUT /api/v1/me/photo` · Signed-in session · Replace it (multipart file; JPG, PNG or WebP up to 10 MB, redrawn before it is kept).
- `DELETE /api/v1/me/photo` · Signed-in session · Remove it; the account shows initials again.
- `GET /api/v1/me/plan-certificate/{id}` · Signed-in session (PATIENT) · Plan L3: the certificate for a finished home exercise or diet plan (404 until it is finished with at least half its days logged).
- `GET /api/v1/me/points` · Signed-in session · Your care points: balance, how to earn, history and reward codes.
- `POST /api/v1/me/points/redeem` · Signed-in session · Turn points into a personal one-time discount code (valid 90 days).
- `GET /api/v1/me/pregnancy` · Signed-in session · Pregnancies you follow, and who you can start one for.
- `POST /api/v1/me/pregnancy` · Signed-in session · { member?: "self" | familyMemberId, lmpDate?: "yyyy-mm-dd", dueDate?: "yyyy-mm-dd" } (one of the dates).
- `PATCH /api/v1/me/pregnancy/{id}` · Signed-in session · { dueDate } when a scan moves it, or { outcome: "born" | "ended" } to close it.
- `PUT /api/v1/me/pregnancy/{id}/items` · Signed-in session · { itemKey, done: boolean } for a check-up, scan, test or vaccine.
- `POST /api/v1/me/pregnancy/{id}/kicks` · Signed-in session · One kick-count session: { kicks, minutes }.
- `GET /api/v1/me/procedures` · Signed-in session (PATIENT) · Plan J1: procedures your doctor has planned for you or your family, with the preparation list and information sheet.
- `POST /api/v1/me/procedures/{id}/acknowledge` · Signed-in session (PATIENT) · Plan J1: "I have read and understood" the procedure's information sheet.
- `POST /api/v1/me/procedures/{id}/check` · Signed-in session (PATIENT) · Plan J1: tick off a preparation step, or untick it: { stepId, done }.
- `POST /api/v1/me/procedures/{id}/checkin` · Signed-in session (PATIENT) · Plan J2: today's recovery check-in, or a change to it: { pain: 0-10, fever: boolean, bleeding: "none" | "some" | "heavy", swelling: "none…
- `POST /api/v1/me/procedures/{id}/photo` · Signed-in session (PATIENT) · Plan J2: a wound photo for today's check-in: multipart file (JPG, PNG or WebP up to 5 MB).
- `GET /api/v1/me/profile-details` · Signed-in session (DOCTOR, SUPER_ADMIN) · The signed-in doctor's profile details: education, experience, memberships, awards and FAQs.
- `PUT /api/v1/me/profile-details` · Signed-in session (DOCTOR, SUPER_ADMIN) · Replace the doctor's profile details (every list is replaced; up to 5 FAQs).
- `GET /api/v1/me/programs` · Signed-in session · Health programmes your doctors set for you and your family, with progress.
- `GET /api/v1/me/public-address` · Session or API key/OAuth · Current address, when it can next change, and (with ?slug=) whether a new one is free.
- `PUT /api/v1/me/public-address` · Signed-in session · Change the public address.
- `GET /api/v1/me/queue` · Signed-in session · Plan G1: the account's visits today (self and family), each with its live place in the doctor's queue.
- `GET /api/v1/me/quit` · Signed-in session (PATIENT) · Plan N1: the quit-tobacco plan, today's tick, tobacco-free days, money saved, the last 14 days and the recovery timeline.
- `POST /api/v1/me/quit` · Signed-in session (PATIENT) · Plan N1: { action: "setup", products, perDay, costPerDay, quitDate, reasons }, { action: "day", day?, status: "free" | "slip" | "used", c…
- `GET /api/v1/me/quit/card` · Signed-in session (PATIENT) · PNG share card of the person's quit progress (counts only, no name).
- `GET /api/v1/me/reach` · Signed-in session (DOCTOR) · Doctor: sponsored listing packages, campaigns and 30-day views and clicks.
- `POST /api/v1/me/reach/checkout` · Signed-in session (DOCTOR) · Doctor: buy a sponsored views package { packageId, idempotencyKey }; pay at /pay/{payment.id}.
- `GET /api/v1/me/referral` · Signed-in session · Refer and earn: my invite code, credit wallet and ledger, and friends invited.
- `POST /api/v1/me/referral/claim` · Signed-in session · A new patient enters a friend's invite code: { code }.
- `GET /api/v1/me/referrals` · Signed-in session · Referrals your doctors made for you and your family, with booking status.
- `POST /api/v1/me/refills` · Signed-in session · { reminderId, note?
- `DELETE /api/v1/me/refills/{id}` · Signed-in session · Withdraw an open refill request (own requests only).
- `GET /api/v1/me/report-reviews` · Signed-in session · Patient: reports sent to doctors, and the doctors you can ask.
- `POST /api/v1/me/report-reviews` · Signed-in session · Send a report to a doctor you have seen: { recordId, doctorProfileId, question?
- `DELETE /api/v1/me/report-reviews/{id}` · Signed-in session · Take back a request the doctor has not answered yet.
- `POST /api/v1/me/report-reviews/seen` · Signed-in session · Mark the doctors' answers as read.
- `GET /api/v1/me/reviews` · Signed-in session · Reviews of my doctor profile (?kind=doctor) or my clinic (?kind=clinic).
- `PUT /api/v1/me/reviews/{id}` · Signed-in session · Post or edit a public reply: { kind, text }.
- `GET /api/v1/me/run-challenges` · Signed-in session · Plan I2: challenges a doctor (?scope=doctor) or clinic (?scope=clinic) runs, with members and a ranking by days taken part.
- `POST /api/v1/me/run-challenges` · Signed-in session · { scope, templateKey, days: 7 | 21, startDate?
- `DELETE /api/v1/me/run-challenges/{id}` · Signed-in session (DOCTOR, CLINIC_OWNER, SUPER_ADMIN) · Plan I2: stop a challenge you run (?scope=clinic for a clinic one).
- `GET /api/v1/me/rx-templates` · Signed-in session · List or read my rx templates
- `POST /api/v1/me/rx-templates` · Signed-in session · { id?, name, items, notes?
- `DELETE /api/v1/me/rx-templates/{id}` · Signed-in session (DOCTOR, SUPER_ADMIN) · Delete my rx template
- `GET /api/v1/me/saved-doctors` · Signed-in session · Saved doctors first, then recently seen ones.
- `GET /api/v1/me/saved-doctors/{slug}` · Signed-in session · Signed-out visitors get { saved: false, signedIn: false } (not a 401), so public pages stay quiet.
- `PUT /api/v1/me/saved-doctors/{slug}` · Signed-in session · Replace my saved doctor
- `DELETE /api/v1/me/saved-doctors/{slug}` · Signed-in session · Delete my saved doctor
- `GET /api/v1/me/share-links` · Signed-in session · The signed-in user's health share links.
- `POST /api/v1/me/share-links` · Signed-in session · { member: "self" | <familyMemberId>, expiry: "24h" | "3d" | "7d" | "30d", label?, kind?: "health" | "medicines" }.
- `DELETE /api/v1/me/share-links/{id}` · Signed-in session · Revoke one of the user's own share links.
- `GET /api/v1/me/simple-home` · Signed-in session (PATIENT) · Plan H4: what the four big buttons on the Simple mode home show (next visit, clinic to call, today's doses).
- `GET /api/v1/me/simple-mode` · Signed-in session · Plan H1: Simple mode for this account (bigger text, four big buttons on Home).
- `PUT /api/v1/me/simple-mode` · Signed-in session · { on: boolean }
- `GET /api/v1/me/sugar` · Signed-in session (PATIENT) · Plan Q1: Steady sugar: today's readings, the last 7 and 30 days against personal targets, HbA1c, foot and eye checks and settings.
- `POST /api/v1/me/sugar` · Signed-in session (PATIENT) · Plan Q1: { action: "setup", conditions: ("diabetes" \| "bp")[], lowRisk?
- `GET /api/v1/me/timeline` · Signed-in session · One person's health timeline.
- `GET /api/v1/me/tips` · Signed-in session · Plan I1: tips a doctor (?scope=doctor) or clinic (?scope=clinic) pinned for patients who have visited, with how often they were shown.
- `POST /api/v1/me/tips` · Signed-in session · { scope, title, body, titleHi?, bodyHi?, topic?, pinFrom?, pinUntil?
- `PATCH /api/v1/me/tips/{id}` · Signed-in session · Plan I1: edit a pinned tip, or send only { scope, active } to switch it on or off.
- `DELETE /api/v1/me/tips/{id}` · Signed-in session · Remove a pinned tip (?scope=clinic for a clinic tip).
- `GET /api/v1/me/vaccines` · Signed-in session · List or read my vaccines
- `PUT /api/v1/me/vaccines` · Signed-in session · { subjectKey, vaccineKey, givenOn: "YYYY-MM-DD" | null, note?
- `GET /api/v1/me/visit-policy` · Signed-in session (DOCTOR, SUPER_ADMIN) · List or read my visit policy
- `PUT /api/v1/me/visit-policy` · Signed-in session (DOCTOR, SUPER_ADMIN) · Save my visit policy
- `PATCH /api/v1/me/visit-questions/{id}` · Signed-in session (PATIENT) · Tick a question off (or back on): { done: boolean }.
- `DELETE /api/v1/me/visit-questions/{id}` · Signed-in session (PATIENT) · Delete my visit question
- `GET /api/v1/me/visit-voice/{id}` · Signed-in session (PATIENT) · Plan G3: the doctor's voice message on this visit (voice: null when there is none); the audio is at /api/v1/visits/{id}/voice.
- `POST /api/v1/me/visit-voice/{id}/heard` · Signed-in session (PATIENT) · Plan G3: the patient played the doctor's voice message (the doctor sees "heard").
- `GET /api/v1/me/visits/{id}` · Signed-in session · Visit summary; ?queue=1 returns only the live queue position for today.
- `POST /api/v1/me/visits/{id}` · Signed-in session · After-visit check-in: { feeling: "better" | "same" | "worse" }.
- `GET /api/v1/me/visits/{id}/calendar` · Signed-in session · "Add to calendar": an .ics file for an upcoming visit (opens in the phone's calendar).
- `GET /api/v1/me/visits/{id}/questions` · Signed-in session (PATIENT) · Questions for the next visit with this visit's doctor.
- `POST /api/v1/me/visits/{id}/questions` · Signed-in session (PATIENT) · Add a question: { text }.
- `GET /api/v1/me/visits/{id}/thanks` · Signed-in session (PATIENT) · Your thank-you note for this visit, if you sent one.
- `POST /api/v1/me/visits/{id}/thanks` · Signed-in session (PATIENT) · Thank the doctor once for a completed visit: { body, publicOk?, showName?
- `GET /api/v1/me/vitals` · Signed-in session · List or read my vitals
- `POST /api/v1/me/vitals` · Signed-in session · { type, value, value2?, context?, note?, takenAt?, familyMemberId?
- `DELETE /api/v1/me/vitals/{id}` · Signed-in session · Delete my vital
- `GET /api/v1/me/week` · Signed-in session (PATIENT) · Plan I4: "Your week" (?which=this|last; by default this week on Sunday, else last week), with a win and one thing to try next.
- `POST /api/v1/me/week/close` · Signed-in session (PATIENT) · Plan I4: close the "Your week" card on Home: { start } (the Monday, yyyy-mm-dd).
- `PUT /api/v1/me/weekly-hours` · Session or API key/OAuth (DOCTOR) · Replace the signed-in doctor's weekly hours at their own chamber.
- `GET /api/v1/me/wellness` · Signed-in session · Water, movement and checkup reminders with quiet hours.
- `PUT /api/v1/me/wellness` · Signed-in session · Save wellness reminder settings (all off by default).
- `GET /api/v1/me/year` · Signed-in session · Your year in health: visits, readings, vaccines, points and a next step.
- `GET /api/v1/me/year/card` · Signed-in session · PNG share card of your year in health (counts only).

### Newsletter

- `POST /api/v1/newsletter/confirm` · Public · Public: confirm a subscription with the token from the confirmation email.
- `POST /api/v1/newsletter/subscribe` · Public · Public newsletter sign-up (double opt-in): emails a signed confirmation link.
- `GET /api/v1/newsletter/unsubscribe` · Public · Public: who an unsubscribe link belongs to (masked email) and their current choices.
- `POST /api/v1/newsletter/unsubscribe` · Public · One-click unsubscribe (RFC 8058).

### Notifications

- `POST /api/v1/notifications/whatsapp/inbound` · Provider signature · Twilio WhatsApp inbound webhook.

### OAuth

- `POST /api/v1/oauth/token` · Public · OAuth2 client_credentials token endpoint (D-048).

### Offers

- `POST /api/v1/offers/quote` · Signed-in session · Checkout preview: what a coupon code and referral credit take off an appointment or instant consult, with GST on the amount paid.

### Openapi

- `GET /api/v1/openapi` · Public · List or read openapi

### Patients

- `GET /api/v1/patients/{userId}` · Signed-in session · Example protected resource: patient profile ownership check.
- `GET /api/v1/patients/me/abdm/care-contexts` · Session or API key/OAuth · List or read my care contexts
- `POST /api/v1/patients/me/abdm/care-contexts` · Session or API key/OAuth · Create my care context
- `GET /api/v1/patients/me/abdm/consents` · Session or API key/OAuth · List or read my consents
- `POST /api/v1/patients/me/abdm/consents` · Session or API key/OAuth · Create my consent
- `POST /api/v1/patients/me/abdm/consents/{id}/revoke` · Session or API key/OAuth · Revoke my consent
- `GET /api/v1/patients/me/abha` · Session or API key/OAuth · List or read my abha
- `PUT /api/v1/patients/me/abha` · Session or API key/OAuth · Save my abha
- `DELETE /api/v1/patients/me/abha` · Session or API key/OAuth · Remove my abha
- `GET /api/v1/patients/me/family` · Session or API key/OAuth · List or read my family
- `POST /api/v1/patients/me/family` · Session or API key/OAuth · Create my family

### Payments

- `GET /api/v1/payments/{id}` · Session or API key/OAuth · Get one payment
- `POST /api/v1/payments/{id}/refund` · Session or API key/OAuth · Refund payment
- `POST /api/v1/payments/{id}/simulate-capture` · Session or API key/OAuth · Local/CI helper — rejected when RAZORPAY credentials are configured.
- `POST /api/v1/payments/appointments/checkout` · Session or API key/OAuth · Create checkout
- `POST /api/v1/payments/razorpay/webhook` · Provider signature · Razorpay (or sandbox) webhook.
- `GET /api/v1/payments/status` · Public · List or read status
- `POST /api/v1/payments/subscriptions/checkout` · Session or API key/OAuth · Create checkout

### Plans

- `GET /api/v1/plans` · Public · List or read plans

### Prescriptions

- `GET /api/v1/prescriptions` · Session or API key/OAuth · List or read prescriptions
- `POST /api/v1/prescriptions` · Session or API key/OAuth (DOCTOR, SUPER_ADMIN) · Create prescription
- `GET /api/v1/prescriptions/{id}/dose-chart` · Session or API key/OAuth · Plan H4: the picture dose chart's data for the app.
- `GET /api/v1/prescriptions/{id}/fhir` · Session or API key/OAuth · The signed prescription as a FHIR R4 PrescriptionRecord bundle (ABDM / ABHA format), with the PDF inside.
- `GET /api/v1/prescriptions/{id}/pdf` · Session or API key/OAuth · Signed prescription as a PDF on the clinic's or doctor's letterhead.

### Privacy

- `POST /api/v1/privacy/erasure` · Signed-in session · Ask to erase my data.
- `POST /api/v1/privacy/export` · Signed-in session · Ask for a copy of my data.
- `GET /api/v1/privacy/requests` · Signed-in session · List or read requests
- `GET /api/v1/privacy/requests/{id}/download` · Signed-in session · Download my prepared data copy (JSON file).

### Procedure checkins

- `GET /api/v1/procedure-checkins/{id}/photo` · Signed-in session · Plan J2: a recovery check-in photo, for the patient or the doctor who planned the procedure.

### Public

- `POST /api/v1/public/check` · Public · Public "Check what you need" answers → urgent-care advice, or a speciality with a few soonest doctors.
- `GET /api/v1/public/lobby/{clinicSlug}/{branchSlug}` · Public · Get one lobby
- `GET /api/v1/public/nearest-city` · Public · GET /api/v1/public/nearest-city?lat=12.97&lng=77.59 → { city } or { city: null }.
- `POST /api/v1/public/track` · Public · First-party page views and funnel steps from public pages (navigator.sendBeacon).
- `POST /api/v1/public/visit-action` · Public · Visit summary for the "confirm or cancel" link (POST so the token stays out of URLs and logs).
- `POST /api/v1/public/visit-action/cancel` · Public · Patient cancels from the reminder link.
- `POST /api/v1/public/visit-action/confirm` · Public · Patient taps "I'll be there" from the day-before reminder (no login; the signed token is the credential).

### Qualifications

- `GET /api/v1/qualifications` · Public · List or read qualifications

### Questions

- `GET /api/v1/questions` · Public · Public: answered health questions, newest first.
- `POST /api/v1/questions` · Signed-in session · Ask a public health question (signed in).
- `GET /api/v1/questions/{slug}` · Public · Public: one answered question with its doctor answers.
- `GET /api/v1/questions/mine` · Signed-in session · The signed-in patient's own questions with their status.
- `GET /api/v1/questions/options` · Public · Public: specialities and problems for the ask form's dropdowns.

### Reach

- `POST /api/v1/reach/events` · Public · Listing views and clicks beacon { events: [{ d, c?, p, t }] }: one view per person per day, bots skipped.

### Registration councils

- `GET /api/v1/registration-councils` · Public · List or read registration councils

### Reviews

- `GET /api/v1/reviews` · Session or API key/OAuth · List or read reviews
- `POST /api/v1/reviews` · Session or API key/OAuth · Create review
- `POST /api/v1/reviews/{id}/report` · Session or API key/OAuth · Create report for a review

### Sandbox

- `POST /api/v1/sandbox/webhook-catcher` · Shared secret · Public sandbox webhook catcher (D-051).
- `PUT /api/v1/sandbox/webhook-catcher` · Shared secret · Save webhook catcher

### Search

- `GET /api/v1/search/cities` · Public · City or PIN field suggestions: cities and PIN codes containing q (3+ characters).
- `GET /api/v1/search/suggest` · Public · Search box suggestions: specialities, health concerns, doctors and clinics whose name contains q (3+ letters).

### Specialities

- `GET /api/v1/specialities` · Public · List or read specialities

### States

- `GET /api/v1/states` · Public · List or read states

### Support

- `POST /api/v1/support/tickets` · Public (signed-in session optional) · Create ticket

### Test guide

- `GET /api/v1/test-guide` · Public · Every test in the lab test guide, with its topics.
- `GET /api/v1/test-guide/{slug}` · Public · One test: what it measures, how to prepare, usual ranges and what a result can mean.

### Tourism

- `DELETE /api/v1/tourism/booking-links/{id}` · Signed-in session · The patient takes a booking off the trip.
- `GET /api/v1/tourism/cases` · Signed-in session · My trip requests, and the ones I help with.
- `POST /api/v1/tourism/cases` · Signed-in session · Open a trip request for myself (up to 3 open at a time).
- `GET /api/v1/tourism/cases/{id}` · Signed-in session · One trip request with its timeline.
- `PUT /api/v1/tourism/cases/{id}` · Signed-in session · The patient replaces the details of an open trip request.
- `GET /api/v1/tourism/cases/{id}/consents` · Signed-in session · The patient's record sharing on a trip request: with whom, which records, until when, and each opening.
- `POST /api/v1/tourism/cases/{id}/consents` · Signed-in session · The patient shares chosen records with one verified doctor or clinic, up to 180 days.
- `GET /api/v1/tourism/cases/{id}/fee` · Signed-in session · The coordination fee: offer to pay now, fees paid so far, and what comes back on cancelling.
- `POST /api/v1/tourism/cases/{id}/fee` · Signed-in session · The patient agrees to the fee on the screen (key from the offer) and gets the payment to pay.
- `GET /api/v1/tourism/cases/{id}/invite-links` · Signed-in session · The patient's invitation links and their state.
- `POST /api/v1/tourism/cases/{id}/invite-links` · Signed-in session · Create a single-use invitation link, valid for 7 days.
- `DELETE /api/v1/tourism/cases/{id}/invite-links/{linkId}` · Signed-in session · Withdraw an unused invitation link.
- `GET /api/v1/tourism/cases/{id}/itinerary` · Signed-in session · The trip plan: entries by time with a time zone each, and real bookings read live.
- `POST /api/v1/tourism/cases/{id}/itinerary` · Signed-in session · The patient or staff add an entry: type, status, title, place, note, start and end (local, zone, twice), partnerRequestId, idempotencyKey.
- `GET /api/v1/tourism/cases/{id}/members` · Signed-in session · Helpers on a trip request: for the patient, those who have accepted at some point; for staff, everyone.
- `POST /api/v1/tourism/cases/{id}/members` · Signed-in session · Invite a helper by Indian mobile number.
- `PATCH /api/v1/tourism/cases/{id}/members/{memberId}` · Signed-in session · Let a helper see the health details of the request, or stop it.
- `DELETE /api/v1/tourism/cases/{id}/members/{memberId}` · Signed-in session · Remove a helper.
- `POST /api/v1/tourism/cases/{id}/members/withdraw` · Signed-in session · Take back an unanswered phone invitation.
- `GET /api/v1/tourism/cases/{id}/partner-requests` · Signed-in session · The travel partner requests of a trip with questions, quotes and progress.
- `GET /api/v1/tourism/cases/{id}/requests` · Signed-in session · The requests of a trip with the providers' questions and estimates, and the bookings on it with their status now.
- `POST /api/v1/tourism/cases/{id}/status` · Signed-in session · Move a trip request to one of its nextStatuses (the patient: pause, resume, cancel; staff: the other steps too).
- `GET /api/v1/tourism/desk/cases` · Signed-in session · Coordinator desk queue: view (unassigned, mine, urgent, overdue, open, closed), search by reference, cursor, limit, with a count per view.
- `GET /api/v1/tourism/desk/cases/{id}` · Signed-in session · Staff view of a case: details, full timeline, helpers, staff notes and the state of record sharing (never which records).
- `PATCH /api/v1/tourism/desk/cases/{id}` · Signed-in session · Staff: set the next step (the patient sees it), its due date and the urgent flag.
- `PUT /api/v1/tourism/desk/cases/{id}/coordinator` · Signed-in session · Super Admin: give a case to a coordinator, or take it back with null.
- `POST /api/v1/tourism/desk/cases/{id}/notes` · Signed-in session · Staff: add a note.
- `POST /api/v1/tourism/desk/cases/{id}/partner-requests` · Signed-in session · Coordinators: write a request to a travel partner.
- `GET /api/v1/tourism/desk/cases/{id}/partners` · Signed-in session · Coordinators: approved travel partners by type, city and language, and the cities where there are any.
- `GET /api/v1/tourism/desk/cases/{id}/providers` · Signed-in session · Staff: verified doctors, clinics or partner labs to ask: kind (DOCTOR, CLINIC, LAB) and q, part of the name (2 letters or more).
- `POST /api/v1/tourism/desk/cases/{id}/requests` · Signed-in session · Staff: write a request to one doctor, clinic or lab.
- `GET /api/v1/tourism/desk/coordinators` · Signed-in session · Super Admin: everyone who can take a case, with how many open cases they have.
- `DELETE /api/v1/tourism/desk/partner-requests/{id}` · Signed-in session · Coordinators: take a partner request back before the patient has chosen.
- `DELETE /api/v1/tourism/desk/requests/{id}` · Signed-in session · Staff: take back an open request.
- `GET /api/v1/tourism/invitations` · Signed-in session · Phone invitations to help with a trip that I have not answered.
- `POST /api/v1/tourism/invitations/{id}` · Signed-in session · Accept or decline my phone invitation.
- `POST /api/v1/tourism/invite-links/accept` · Signed-in session · Accept an invitation link as the signed-in person.
- `POST /api/v1/tourism/invite-links/preview` · Signed-in session · Who sent an invitation link: a first name and the role, nothing about the trip.
- `PUT /api/v1/tourism/itinerary/{id}` · Signed-in session · Change an entry of the trip plan.
- `DELETE /api/v1/tourism/itinerary/{id}` · Signed-in session · Remove an entry (body: version).
- `GET /api/v1/tourism/my-consents` · Signed-in session · What I still share, on any trip request.
- `DELETE /api/v1/tourism/my-consents/{id}` · Signed-in session · Stop sharing, at once.
- `GET /api/v1/tourism/options` · Signed-in session · Choices for the trip request form: cities open for new requests (with verified doctors or clinics), languages and limits.
- `GET /api/v1/tourism/partner` · Signed-in session · The caller's own travel business (null before they apply), the kinds that can apply now and the cities to choose from.
- `PUT /api/v1/tourism/partner` · Signed-in session · Start or change the application: type, businessName, contactName, phone, email, cities, languages, about, registration.
- `DELETE /api/v1/tourism/partner` · Signed-in session · Delete an application that was never sent in, with its documents.
- `POST /api/v1/tourism/partner-requests/{id}/answer` · Signed-in session · The patient answers the partner's question, word for word.
- `POST /api/v1/tourism/partner-requests/{id}/approval` · Signed-in session · The patient sends a travel request exactly as shown, or not.
- `DELETE /api/v1/tourism/partner-requests/{id}/approval` · Signed-in session · The patient takes a sent or chosen request back.
- `POST /api/v1/tourism/partner-requests/{id}/decision` · Signed-in session · The patient chooses a quote or declines it.
- `POST /api/v1/tourism/partner-requests/{id}/phone` · Signed-in session · The patient lets the chosen partner see their phone number (phone: the number on the screen).
- `DELETE /api/v1/tourism/partner-requests/{id}/phone` · Signed-in session · The patient takes the phone number back.
- `POST /api/v1/tourism/partner/documents` · Signed-in session · Add a proof document (multipart: file, kind = registration, licence, identity or other).
- `GET /api/v1/tourism/partner/documents/{id}` · Signed-in session · Download a proof document: the applicant's own, or any for a Super Admin (audited).
- `DELETE /api/v1/tourism/partner/documents/{id}` · Signed-in session · Remove a proof document while the application can be changed.
- `GET /api/v1/tourism/partner/requests` · Signed-in session · Approved travel partners: the requests patients sent them, with their own questions, quote and progress, and what they recorded on earlie…
- `POST /api/v1/tourism/partner/requests/{id}/decline` · Signed-in session · Say no to a request.
- `POST /api/v1/tourism/partner/requests/{id}/progress` · Signed-in session · Update a chosen request: from, to (CONFIRMED with bookingReference, IN_PROGRESS, DONE, or CANNOT with reason).
- `POST /api/v1/tourism/partner/requests/{id}/question` · Signed-in session · Ask the patient a question before the quote.
- `POST /api/v1/tourism/partner/requests/{id}/quote` · Signed-in session · Send a quote or replace your own: totalPaise, dateFrom, dateTo, validUntil, included, notIncluded, cancellation, replaces (id of the quot…
- `DELETE /api/v1/tourism/partner/requests/{id}/quote` · Signed-in session · Take the quote back (body: quoteId).
- `POST /api/v1/tourism/partner/submission` · Signed-in session · Send the application in for review.
- `DELETE /api/v1/tourism/partner/submission` · Signed-in session · Take the application back to change it, before the review.
- `GET /api/v1/tourism/provider-requests` · Signed-in session · Doctors, clinics and labs: the requests patients sent them, with their own questions and estimate: area (doctor, clinic; labs use clinic).
- `POST /api/v1/tourism/provider-requests/{id}/decline` · Signed-in session · The provider declines.
- `POST /api/v1/tourism/provider-requests/{id}/option` · Signed-in session · The provider sends an estimate or replaces their own.
- `DELETE /api/v1/tourism/provider-requests/{id}/option` · Signed-in session · The provider takes their estimate back.
- `POST /api/v1/tourism/provider-requests/{id}/question` · Signed-in session · The provider asks the patient a question: one at a time, at most 5.
- `GET /api/v1/tourism/recipients` · Signed-in session · Verified doctors or clinics to share records with: kind (doctor, clinic) and q, part of the name (2 letters or more).
- `GET /api/v1/tourism/records` · Signed-in session · My own health records that I can share for travel care, without those of family members.
- `POST /api/v1/tourism/requests/{id}/answer` · Signed-in session · The patient answers the provider's question.
- `POST /api/v1/tourism/requests/{id}/approval` · Signed-in session · The patient reads a request and sends it to the provider, or not.
- `DELETE /api/v1/tourism/requests/{id}/approval` · Signed-in session · The patient takes a sent request back.
- `GET /api/v1/tourism/requests/{id}/bookings` · Signed-in session · For a chosen provider: the normal booking pages, and the patient's own upcoming bookings there that are not on a trip yet.
- `POST /api/v1/tourism/requests/{id}/bookings` · Signed-in session · The patient adds one of those bookings to the trip.
- `POST /api/v1/tourism/requests/{id}/decision` · Signed-in session · The patient chooses an estimate, declines it, or takes the choice back.
- `GET /api/v1/tourism/review/partners` · Signed-in session · Super Admins: travel businesses by status (SUBMITTED by default), with counts.
- `POST /api/v1/tourism/review/partners/{id}` · Signed-in session · Super Admins: approve, refuse, suspend or reinstate a travel business (answer, submissions, reason).
- `GET /api/v1/tourism/shared-with-me` · Signed-in session · Doctor: records patients share with me for travel care now, by name or through my clinic.

### Views

- `POST /api/v1/views` · Public · Public page-view beacon for doctor and clinic pages (counts only, no personal data).

### Visits

- `GET /api/v1/visits/{id}/voice` · Signed-in session · Plan G3: the doctor's voice message audio, for the visit's patient or doctor only.

### Waitlist

- `GET /api/v1/waitlist` · Session or API key/OAuth · List or read waitlist
- `POST /api/v1/waitlist` · Session or API key/OAuth · Create waitlist
- `DELETE /api/v1/waitlist/{id}` · Session or API key/OAuth · Delete waitlist

<!-- api:index:end -->
