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

## Deferred (post–Phase 12)

Admin notification-template CMS, SEO/content CMS, support tickets, rich usage analytics UI.

Phase 12 ships code-side email templates (confirm/cancel) + audit_log delivery records — no admin CMS UI.
