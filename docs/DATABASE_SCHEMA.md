# Database Schema

**Status:** Phase 5 implemented (doctor–clinic associations). Subscriptions and later domain tables remain planned.  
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
| `doctor_profile` | Full fields + verification |
| `speciality` / `doctor_speciality` | Catalog + M2M |
| `doctor_qualification` | Degree / institution / year |
| `doctor_practice_location` | Chamber address |
| `doctor_document` | Private uploads |

### Clinic onboarding (Phase 4)

| Table / enum | Notes |
| --- | --- |
| `clinic` | Org fields + verification |
| `clinic_branch` | Unique `(clinicId, slug)` |
| `clinic_document` | Private uploads |
| `clinic_membership` | `OWNER` / `STAFF` |

### Associations (Phase 5)

| Table / enum | Notes |
| --- | --- |
| `clinic_doctor_association` | Branch-scoped; invite/request lifecycle |
| `AssociationStatus` | `INVITED \| REQUESTED \| ACTIVE \| REJECTED \| CANCELLED \| ENDED \| SUSPENDED \| EXPIRED` |
| `AssociationType` | `VISITING \| PERMANENT \| CONSULTANT \| OTHER` |
| Partial unique index | One open (`INVITED`/`REQUESTED`/`ACTIVE`) row per doctor + branch |
| `association_permission` | Schedule / appointments / bookings flags |
| `clinic_doctor_schedule` | Shell for Phase 7 weekly hours |

## Still planned

### Patient extras

`patient_family_members` · `patient_addresses`

### Doctor extras

`doctor_reviews` (Phase 8+)

### Clinic extras

`clinic_invitations` (staff invites)

### Platform

`user_devices` (Expo push)

## Scheduling & appointments (Phase 7)

`availability_schedules` · `availability_breaks` · `schedule_exceptions` · `doctor_time_blocks` · `appointment_holds` · `appointments` · `appointment_status_history` · `appointment_cancellations` · `appointment_notes`

Hard rule: no overlapping active holds/confirmed appointments for the same doctor across locations.

## Subscriptions & billing (Phase 6)

`subscription_plans` · `plan_features` · `subscriptions` · `subscription_events` · `usage_counters` · `usage_events` · `payments` · `invoices` · `refunds` · `webhook_events`

Constraint: subscription owner is exactly one of `doctor_id` XOR `clinic_id`.

## Soft delete / retention

Do not hard-delete users, doctors, clinics, appointments, payments, or subscription history. Use status + retention/anonymisation workflows.
