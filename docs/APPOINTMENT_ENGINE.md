# Appointment Engine

**Status:** Spec only (Phase 7). Highest engineering risk area.

## Practice context

Every bookable schedule is scoped to either:

- an independent doctor practice location, or
- a clinic branch + doctor association

## Scheduling features (MVP)

Weekly recurring availability · effective dates · duration · breaks · holidays · leave · clinic closures · one-off sessions · max bookings per session · lead time · advance window · IANA time zone (India: `Asia/Kolkata`) · UTC storage

## Concurrency rules

1. Never trust frontend availability.
2. Create temporary **holds** in a transaction; configurable TTL (default proposal: 5 minutes).
3. Confirm holds transactionally; expire holds via worker **and** treat as expired in availability reads.
4. Idempotency key on booking creation.
5. Prevent overlapping active holds/confirmed appointments for the **same doctor across all locations**.
6. Appointment status ≠ payment status.
7. Late payment after expired hold + rebooked slot → no double-book; refund/reconcile.

## Suggested statuses

Appointments: `HELD | PENDING_CONFIRMATION | CONFIRMED | CANCELLED | EXPIRED | COMPLETED | NO_SHOW`  
Payments: `NOT_REQUIRED | PENDING | PAID | FAILED | REFUND_PENDING | PARTIALLY_REFUNDED | REFUNDED`

## Locking strategy (to implement in Phase 7)

Document the chosen approach here when implemented (likely combination of):

- PostgreSQL transaction + `SELECT … FOR UPDATE` on conflicting rows, and/or
- `tstzrange` + `EXCLUDE USING gist` on active appointment intervals per doctor

Acceptance: concurrent booking tests prove at most one valid booking for the same contested slot/interval.
