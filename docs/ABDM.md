# ABDM foundation

**Status:** Identity + local care-context/consent stubs (D-018, D-041); sandbox session HTTP when `ABDM_CLIENT_*` set (D-029, D-036).  
**Inbound callbacks (D-049):** `POST /api/v1/abdm/callbacks/{consent-request|consent-notify|care-context}` with optional `ABDM_CALLBACK_SECRET` / HMAC. Ledger: `abdm_callback_event`.

**Not yet:** live HIP FHIR document exchange, encrypted M1 identifiers, or production gateway registration.

## What shipped

| Piece | Behaviour |
| --- | --- |
| Patient ABHA fields | `patient_profile.abhaNumber` (14 digits), `abhaAddress`, `abhaLinkedAt`, `abhaVerified` |
| Facility placeholders | `doctor_profile.abdmFacilityId`, `clinic.abdmFacilityId` for future HIP registry |
| Provider port | `AbdmProvider.link` + `linkCareContext` — console (default) or `ABDM_PROVIDER=disabled` |
| Care contexts | `abdm_care_context` for completed visits when ABHA verified |
| Consents | `abdm_consent` local artefacts; HIU notify/request callbacks update status (D-049) |
| APIs | `GET\|PUT\|DELETE /api/v1/patients/me/abha`; care-contexts + consents under `/api/v1/patients/me/abdm/*` |
| UI | `/patient/abha` — link ABHA, link visits, grant/revoke consents |

## Formats

- ABHA number: 14 digits; UI may show `NN-NNNN-NNNN-NNNN`; stored without dashes
- ABHA address: `^[a-z0-9][a-z0-9_.]+[a-z0-9]@(abdm|sbx)$`

## Next (when sandbox credentials exist)

1. Encrypt login identifiers per ABDM M1 rules before network calls
2. OTP / session bridge for ABHA verify
3. Real HIP-initiated care-context + FHIR document upload
4. Production gateway registration + M1 encryption

Do not enable live ABDM egress until client id/secret and facility registration are configured.
