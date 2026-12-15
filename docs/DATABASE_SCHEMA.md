# Database Schema

**Status:** Phase 2 implemented (auth + identity shells). Later domain tables remain planned.  
**ORM:** Prisma 7 · **DB:** PostgreSQL

## Implemented (Phase 2)

| Table / enum | Notes |
| --- | --- |
| `user`, `session`, `account`, `verification` | Better Auth |
| `user_role` + `UserRoleName` | Multi-role; server-resolved only |
| `patient_profile` | Unique `userId`; auto-provisioned |
| `doctor_profile` | Shell for Phase 3; unique `userId` |
| `clinic`, `clinic_membership` | Shells for Phase 4 |
| `audit_log` | Foundation |
| `VerificationStatus` | Shared doctor/clinic verification enum |

## Still planned

### Patient extras

`patient_family_members` · `patient_addresses`

### Doctor extras

`specialities` · `doctor_specialities` · `doctor_qualifications` · `doctor_documents` · `doctor_practice_locations` · `doctor_reviews`

### Clinic extras

`clinic_branches` · `clinic_invitations` · `clinic_documents`

### Platform

`user_devices` (Expo push)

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
