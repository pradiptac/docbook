# Appointment Engine

**Status:** Phase 7 implemented.

## Practice context

Every bookable schedule is scoped to either:

- an independent doctor **practice location**, or
- a clinic branch via an **ACTIVE** doctor association (+ optional `ClinicDoctorSchedule`)

## Scheduling (MVP shipped)

- Weekly recurring availability (`weeklyAvailability` JSON on doctor or association schedule)
- Slot duration, booking notice hours, advance window
- Schedule exceptions (`schedule_exception`) — closed days
- IANA timezone default `Asia/Kolkata`; wall times interpreted as IST; UTC storage
- Soft expire of `HELD` rows on read paths (`expireStaleHolds`)

## Concurrency rules (implemented)

1. Never trust frontend availability — server regenerates slots and re-validates on hold.
2. Temporary **holds** (`status=HELD`, TTL **5 minutes**) with unique `idempotencyKey`.
3. Confirm: `HELD` → `CONFIRMED`; expired holds → `EXPIRED` / 410 on confirm.
4. Idempotent hold create on the same key + patient.
5. **No overlapping** active `HELD` / `PENDING_CONFIRMATION` / `CONFIRMED` for the same doctor across locations — PostgreSQL `EXCLUDE USING gist` on `(doctorProfileId, during)` where `during = tstzrange(startsAt, endsAt, '[)')`.
6. Appointment status ≠ payment status (`AppointmentPaymentStatus`).
7. Confirmed bookings meter `max_monthly_bookings` (clinic association → clinic plan; else doctor). Meter failure after confirm is audited, not rolled back (preserve exclusion-guarded booking).

## Statuses

Appointments: `HELD | PENDING_CONFIRMATION | CONFIRMED | CHECKED_IN | IN_CONSULTATION | CANCELLED | EXPIRED | COMPLETED | NO_SHOW`  
Payments: `NOT_REQUIRED | PENDING | PAID | FAILED | REFUND_PENDING | PARTIALLY_REFUNDED | REFUNDED`

Overlap-active (gist exclusion): `HELD`, `PENDING_CONFIRMATION`, `CONFIRMED`, `CHECKED_IN`, `IN_CONSULTATION`.

## OPD queue (later release)

- Source: `SLOT` (default) or `WALK_IN`
- Token: `tokenNumber` + `queueDate` (IST day), unique per doctor + venue (branch or practice location)
- Transitions: `CONFIRMED → check_in → CHECKED_IN → start_consult → IN_CONSULTATION → complete → COMPLETED`; `no_show` from `CONFIRMED`/`CHECKED_IN`
- Walk-in: desk create as `CHECKED_IN` with immediate token; patient find-or-create by email/phone
- Surfaces: `/clinic/appointments`, `/doctor/appointments`; APIs under `/api/v1/clinics/me/appointments`, `/api/v1/appointments/walk-ins`, `/api/v1/appointments/:id/queue`
- Lobby board (public, no PII): `/lobby/:clinicSlug/:branchSlug` with 10s client poll — D-034, D-039
- Waitlist: patients join day preferences; cancel notifies matching entries once with one-tap `/book` deep links — D-035, D-038

## Locking strategy

**Chosen:** `btree_gist` + `EXCLUDE USING gist` on active intervals per doctor (migration `20261215170000_phase7_appointments`). `during` is a trigger-maintained `tstzrange` (Postgres rejects generated `tstzrange` as non-immutable). Application maps exclusion / unique conflicts to `SLOT_UNAVAILABLE` (409).

Acceptance: concurrent hold race test proves exactly one winner for a contested slot.
