# Security and Privacy

**Status:** Baseline requirements for all phases.

## Minimum controls

- HTTPS; secure sessions; Argon2id or provider-supported hashing
- OTP/login rate limiting; `/api/v1` IP + API-key quotas (`X-RateLimit-*`, D-047)
- Server-side RBAC + resource ownership; org isolation
- Zod at API boundaries; CSRF appropriate to auth design; allowlisted partner CORS (`DOCBOOK_CORS_ORIGINS`)
- Private document buckets + short-lived signed URLs; upload validation
- Payment webhook signature verification; idempotent processing
- Audit logs for sensitive actions
- Secrets only via env/secret manager; never commit real secrets
- No passwords, OTPs, tokens, or unnecessary patient data in logs
- Soft lifecycle for records; controlled erasure/anonymisation when required

## MVP data minimisation

Collect only data needed for discovery, booking, communication, and verification. No medical history / EMR / prescriptions without a separate compliance-scoped release.

## India / compliance

DPDP Act and healthcare/credential rules require qualified legal review before production claims. Engineering designs for privacy-by-default; legal compliance is not asserted by features alone.

## Data copies and erasure

People ask on `/patient/privacy` (web and app). Every Super Admin gets a notice and handles the request at `/admin/privacy-requests`. No job erases anything. An admin who is signed in as somebody else can neither ask, download, decline nor erase.

**Copy.** "Prepare copy" stores one JSON file, which only the person can download, for 7 days. The engagement sweep then clears it. It has the account, family members, health profile, visits, prescriptions, the list of health records, readings, lab values, lab bookings, insurance, payments with invoices, reviews, and medical travel (of trips they help with: reference, role and dates only). It does not have the uploaded files, chat messages, or diary and programme entries; the page says so.

**Decline.** A Super Admin can close an open request with a reason (10 to 500 characters). The person reads it on their privacy page and can ask again. The notice does not hold the reason, and the audit log (`privacy.request_declined`) records only that it happened. The reason is kept on the request until the account is erased.

**Erasure** is one transaction. These lists are also on both privacy pages and in the admin confirmation (`privacyPage.removed*` and `kept*` in the translations). Change them together with `packages/business-logic/src/privacy/service.ts` and `tourism/privacy.ts`.

| Removed | Kept |
| --- | --- |
| Name, email, phone, photo; sessions, passwords, linked sign-ins, push devices, login codes; the coordinator role | Visits, prescriptions, uploaded reports, test results, readings, diary and programme entries, doctors' notes |
| Family members' names and birth dates, ABHA number and address, insurance policy number and holder | Payments, refunds, invoices with the billing name printed on them |
| Home addresses and phones on visits, lab bookings and event sign-ups | Reviews, questions, support tickets and messages they wrote; the account name shown with them is "Erased User" |
| Emergency card, shared links, caregiver access, saved doctors, waitlists; medicine reminders are switched off | Audit log, with the account id |
| Inbox, logged emails, SMS and WhatsApp, newsletter, notification settings | Ages, sex, relationship and allergies on the health profile |
| Medical travel: case details, notes, plan, invitations, sharing, partner requests and reminders of helpers; prepared data copies | Bare medical travel rows, the coordination fee, partners' own quotes, the timeline without details |

The account row stays as "Erased User" with an address made from its id, so that medical and money rows still belong to one (nameless) person. **What is left is pseudonymous, not anonymous:** names can still stand in uploaded reports, free text, prescription PDFs and invoices. Not covered and to be checked by hand: public contact forms (`cms_lead`), which are not tied to an account, files at the video, payment and messaging providers, and backups, where the data stays until they expire.

**Refused, with the reason:** the admin's own account, Super Admins, anyone with a doctor profile, clinic team members, doctor's assistants, approved travel partners, coordinators with open trips, and anyone with an open visit, consult, second opinion, lab booking, active care plan or a refund on its way. Settle that first; the request stays open.

How long medical and money records must be kept, and whether 7 days is the right goal, needs legal review.

## Authz examples

- Doctors edit own professional profile; clinics cannot edit doctor qualifications/identity verification.
- Clinic staff limited by membership permissions.
- Super-admin explicit and audited.
- Cross-tenant ID tampering must fail server-side tests.
