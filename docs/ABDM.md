# ABDM foundation

**Status:** Later-release track 2 — identity foundation only (D-018); sandbox session HTTP when `ABDM_CLIENT_*` set (D-029, D-036).  
**Not yet:** live ABDM sandbox/production M1/M2/HIP APIs, care-context linking, consent artefacts, or FHIR exchange.

## What shipped

| Piece | Behaviour |
| --- | --- |
| Patient ABHA fields | `patient_profile.abhaNumber` (14 digits), `abhaAddress`, `abhaLinkedAt`, `abhaVerified` |
| Facility placeholders | `doctor_profile.abdmFacilityId`, `clinic.abdmFacilityId` for future HIP registry |
| Provider port | `AbdmProvider` — console (default) or `ABDM_PROVIDER=disabled` (store without verify) |
| APIs | `GET\|PUT\|DELETE /api/v1/patients/me/abha` |
| UI | `/patient/abha` |

## Formats

- ABHA number: 14 digits; UI may show `NN-NNNN-NNNN-NNNN`; stored without dashes
- ABHA address: `^[a-z0-9][a-z0-9_.]+[a-z0-9]@(abdm|sbx)$`

## Next (when sandbox credentials exist)

1. Encrypt login identifiers per ABDM M1 rules before network calls
2. OTP / session bridge for ABHA verify
3. HIP-initiated care-context link for completed appointments
4. Consent artefact storage + HIU flows

Do not enable live ABDM egress until client id/secret and facility registration are configured.
