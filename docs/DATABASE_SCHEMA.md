# Database Schema

**Status:** Phase 3 implemented (doctor onboarding). Clinic branches and later domain tables remain planned.  
**ORM:** Prisma 7 · **DB:** PostgreSQL

## Implemented

### Auth & identity (Phase 2)

| Table / enum | Notes |
| --- | --- |
| `user`, `session`, `account`, `verification` | Better Auth |
| `user_role` + `UserRoleName` | Multi-role; server-resolved only |
| `patient_profile` | Unique `userId`; auto-provisioned |
| `clinic`, `clinic_membership` | Shells for Phase 4 |
| `audit_log` | Foundation |
| `VerificationStatus` | `DRAFT \| SUBMITTED \| UNDER_REVIEW \| APPROVED \| REJECTED \| SUSPENDED` |

### Doctor onboarding (Phase 3)

| Table / enum | Notes |
| --- | --- |
| `doctor_profile` | Full fields: slug, bio, languages, fees (paise), experience, weekly availability JSON draft, verification |
| `speciality` | Catalog; seeded |
| `doctor_speciality` | M2M |
| `doctor_qualification` | Degree / institution / year |
| `doctor_practice_location` | Chamber / clinic address |
| `doctor_document` + `DoctorDocumentType` | Private uploads (local store path) |

## Still planned

### Patient extras

`patient_family_members` · `patient_addresses`

### Doctor extras

`doctor_reviews` (Phase 8+)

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
