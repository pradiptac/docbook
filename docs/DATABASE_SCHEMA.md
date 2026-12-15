# Database Schema

**Status:** Planned (Prisma). Not implemented.  
**ORM:** Prisma · **DB:** PostgreSQL

A disposable prototype schema (raw SQL under `migrations/` on an earlier agent branch) is **not** the product schema and must not be carried into Phase 1.

## Identity

| Table | Notes |
| --- | --- |
| `users` | Central identity |
| `user_roles` | Multi-role; never trust client-sent roles |
| `user_sessions` / provider tables | Per chosen auth library |
| `user_verifications` | Email/mobile OTP/verification |
| `user_devices` | Expo push tokens |
| `audit_logs` | Sensitive actions |

## Patient

`patients` (unique `user_id`) · `patient_family_members` · `patient_addresses`

## Doctor

`doctors` (unique `user_id`) · `specialities` · `doctor_specialities` · `doctor_qualifications` · `doctor_documents` · `doctor_verifications` · `doctor_practice_locations` · `doctor_reviews`

Verification enum: `DRAFT | PENDING | UNDER_REVIEW | APPROVED | REJECTED | SUSPENDED`

## Clinic

`clinics` · `clinic_branches` · `clinic_memberships` · `clinic_invitations` · `clinic_documents`

Same verification enum as doctors for organisation state.

## Associations

`clinic_doctor_associations` (branch-scoped) · `clinic_doctor_schedules` · `association_permissions`

Association status: `INVITED | REQUESTED | ACTIVE | REJECTED | CANCELLED | ENDED | SUSPENDED`  
Types: `VISITING | PERMANENT | CONSULTANT | OTHER`

## Scheduling & appointments

`availability_schedules` · `availability_breaks` · `schedule_exceptions` · `doctor_time_blocks` · `appointment_holds` · `appointments` · `appointment_status_history` · `appointment_cancellations` · `appointment_notes`

Appointment status separate from payment status.  
Hard rule: no overlapping active holds/confirmed appointments for the same doctor across locations (exclusion / locking — see `APPOINTMENT_ENGINE.md`).

## Subscriptions & billing

`subscription_plans` · `plan_features` · `subscriptions` · `subscription_events` · `usage_counters` · `usage_events` · `payments` · `invoices` · `refunds` · `webhook_events`

Constraint: subscription owner is exactly one of `doctor_id` XOR `clinic_id`.

## Platform

`notifications` · `notification_templates` · `notification_logs` · `platform_settings` · `support_tickets`

## Soft delete / retention

Do not hard-delete users, doctors, clinics, appointments, payments, or subscription history. Use status + retention/anonymisation workflows.
