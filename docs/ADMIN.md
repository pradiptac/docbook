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

## Demo / QA data

Mark seed or test doctors and clinics as **demo** from the Doctors or Clinics
table (row menu, or select rows and use the bulk action). Demo profiles are
hidden from public search, clinic doctor lists and the sitemap; their pages
stay reachable by direct link but are `noindex`. **Admin → Demo data** lists
them and can purge them: type `PURGE` to delete every demo profile without
paid payments (and its login account if that account has no other use —
admins and accounts that booked care as patients are kept). Each mark,
unmark and purge is written to the audit log.

APIs: `GET /api/v1/admin/demo-data`, `POST /api/v1/admin/demo-data/flag`
(`{kind, ids, isDemo}`), `POST /api/v1/admin/demo-data/purge`
(`{"confirm":"PURGE"}`).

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
