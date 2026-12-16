# Admin panel

**Status:** Phase 10 implemented (SUPER_ADMIN only).

## Access

- Role: `SUPER_ADMIN` (server-resolved; never trust client role claims).
- UI: `/admin` and nested routes.
- Bootstrap: set `DOCBOOK_SUPER_ADMIN_EMAIL` then register that user and run `pnpm db:seed`.

## Capabilities

| Area | Behaviour |
| --- | --- |
| Overview | Counts for pending verifications, users, subscriptions, payments/appointments today |
| Verifications | Doctor/clinic queue: claim (`UNDER_REVIEW`), approve, reject (reason required), suspend |
| Users | List + add/remove roles (cannot remove own `SUPER_ADMIN`) |
| Specialities | Create / update / delete (delete blocked when in use) |
| Plans | Catalogue create/update + feature upsert; **does not rewrite** `Invoice.planSnapshot` |
| Subscriptions | Lookup + complimentary grant (audited) |
| Appointments / Payments | Recent oversight lists |
| Audit | Recent `audit_log` browser |

## APIs

All under `/api/v1/admin/*` with `requireAuthedUser(["SUPER_ADMIN"])`:

- `GET /overview`
- `GET /verifications/doctors|clinics` · `POST /verifications/doctors|clinics/:id`
- `GET /users` · `POST|DELETE /users/:id/roles`
- `GET|POST /specialities` · `PATCH|DELETE /specialities/:id`
- `GET|POST /plans` · `PATCH /plans/:id`
- `GET /subscriptions` · `POST /subscriptions/grant`
- `GET /appointments` · `GET /payments` · `GET /audit-logs`

## CMS (post–Phase 12)

- `/admin/templates` — notification email templates (`{{patientName}}` etc.; DB overrides code fallbacks)
- `/admin/seo` — path title/description overrides
- `/admin/tickets` — support ticket triage (`POST /api/v1/support/tickets`, public `/support`)

## Analytics

- `/admin/analytics` — platform 14-day bookings, specialities, payments (D-020)
- Doctor `/doctor/analytics` · Clinic `/clinic/analytics` — usage meters + day series

## DLT SMS

- `/admin/dlt` — draft/submit India DLT SMS templates (D-021 · `docs/DLT.md`)
- `/admin/reviews` — hide/flag doctor + clinic reviews; flagged filter (D-033, D-040)

## OPD queue (clinic / doctor — not Super Admin)

- `/clinic/appointments` — branch day board, walk-ins, check-in → consult → complete / no-show
- `/doctor/appointments` — same day board for the doctor’s own practice locations
- Decision: D-017
