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

## Authz examples

- Doctors edit own professional profile; clinics cannot edit doctor qualifications/identity verification.
- Clinic staff limited by membership permissions.
- Super-admin explicit and audited.
- Cross-tenant ID tampering must fail server-side tests.
