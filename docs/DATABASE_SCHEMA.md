# Database Schema

**Status:** Phase 4 implemented (clinic onboarding + branches). Association and later domain tables remain planned.  
**ORM:** Prisma 7 · **DB:** PostgreSQL

## Implemented

### Auth & identity (Phase 2)

| Table / enum | Notes |
| --- | --- |
| `user`, `session`, `account`, `verification` | Better Auth |
| `user_role` + `UserRoleName` | Multi-role; server-resolved only |
| `patient_profile` | Unique `userId`; auto-provisioned |
| `audit_log` | Foundation |
| `VerificationStatus` | `DRAFT \| PENDING \| UNDER_REVIEW \| APPROVED \| REJECTED \| SUSPENDED` |

### Doctor onboarding (Phase 3)

| Table / enum | Notes |
| --- | --- |
| `doctor_profile` | Full fields: slug, bio, languages, fees (paise), experience, weekly availability JSON draft, verification |
| `speciality` | Catalog; seeded |
| `doctor_speciality` | M2M |
| `doctor_qualification` | Degree / institution / year |
| `doctor_practice_location` | Chamber / clinic address |
| `doctor_document` + `DoctorDocumentType` | Private uploads (local store path) |

### Clinic onboarding (Phase 4)

| Table / enum | Notes |
| --- | --- |
| `clinic` | Org fields, GSTIN, contacts, onboarding step, verification |
| `clinic_branch` | Branch-scoped addresses; unique `(clinicId, slug)` |
| `clinic_document` + `ClinicDocumentType` | Private uploads |
| `clinic_membership` + `ClinicMembershipRole` | `OWNER` / `STAFF`; MVP creates OWNER |

## Still planned

### Patient extras

`patient_family_members` · `patient_addresses`

### Doctor extras

`doctor_reviews` (Phase 8+)

### Clinic extras

`clinic_invitations` (staff invites; Phase 5+)

### Platform

`user_devices` (Expo push)

## Associations (Phase 5)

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
