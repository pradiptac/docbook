# Database Schema

**Status:** Phase 12 MVP — notifications use code-side templates + `audit_log` (no dedicated notification/SEO/support tables yet).  
**ORM:** Prisma 7 · **DB:** PostgreSQL

## Implemented

### Auth & identity (Phase 2)

| Table / enum | Notes |
| --- | --- |
| `user`, `session`, `account`, `verification` | Better Auth |
| `user_role` + `UserRoleName` | Multi-role; server-resolved only |
| `patient_profile` | Unique `userId`; auto-provisioned |
| `patient_family_member` + `FamilyRelationship` | Self/parent/spouse/child/other (Phase 8) |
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

### ABDM foundation

`patient_profile.abhaNumber` / `abhaAddress` / `abhaLinkedAt` / `abhaVerified`; optional `abdmFacilityId` on `doctor_profile` and `clinic`

## Scheduling & appointments (Phase 7)

| Table / enum | Notes |
| --- | --- |
| `appointment` | Holds + confirmed + OPD; `source`, `tokenNumber`, `queueDate`, check-in/complete timestamps; optional `familyMemberId`; trigger-maintained `during` tstzrange |
| `appointment_status_history` | Status transitions |
| `schedule_exception` | Closed / override days per doctor (+ optional location/association) |
| `AppointmentStatus` / `AppointmentSource` / `AppointmentPaymentStatus` | Lifecycle vs booking channel vs payment |
| Exclusion constraint | `appointment_no_overlap_per_doctor` (gist) for active statuses incl. `CHECKED_IN` / `IN_CONSULTATION` |

Weekly hours live on `doctor_profile.weeklyAvailability` and `clinic_doctor_schedule` (slot duration / notice / advance columns). Hard rule: no overlapping active holds/confirmed appointments for the same doctor across locations.

### Subscriptions & entitlements (Phase 6)

| Table / enum | Notes |
| --- | --- |
| `subscription_plan` + `PlanAudience` | Doctor/clinic plans; `isDefaultFree`, `isPlaceholder` |
| `plan_feature` | Feature keys + enabled + optional `limitValue` |
| `subscription` + `SubscriptionStatus` | XOR owner check; one ACTIVE/TRIALING per owner |
| `subscription_event` | Audit trail for grants/assignments |
| `usage_counter` / `usage_event` | Monthly meters; XOR owner |

### Payments (Phase 9)

| Table / enum | Notes |
| --- | --- |
| `payment` | Provider order/payment ids; purpose appointment/subscription; idempotency key |
| `invoice` | Invoice number + optional immutable `planSnapshot` |
| `refund` | Refund attempts linked to payment |
| `webhook_event` | Unique `(provider, eventId)`; signature + processing status |
| `subscription_plan.pricePaise` | Paid plan pricing (paise) |

Tax lines + PDF: `invoice_line` + `Invoice.pdfObjectKey` (D-026)

### Reviews / waitlist (follow-ons)

| Table / fields | Notes |
| --- | --- |
| `doctor_review.hidden` / `flagged` / moderation* | Public lists filter `hidden: false` (D-033) |
| `clinic_review` | Clinic ratings after branch visits; same moderation fields (D-040) |
| `abdm_care_context` / `abdm_consent` | Local ABHA-linked visit stubs + consent artefacts (D-041) |
| `appointment_waitlist` | Patient day preference + optional venue; notify on cancel (D-035) |
| `api_key` | Partner Bearer keys; SHA-256 `keyHash`; clinic XOR doctor; `revokedAt` (D-043) |
| `webhook_endpoint` / `webhook_delivery` | Outbound partner webhooks; encrypted signing secret; delivery ledger (D-044) |

## Soft delete / retention

Do not hard-delete users, doctors, clinics, appointments, payments, or subscription history. Use status + retention/anonymisation workflows.
