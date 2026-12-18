# Telemedicine scaffolding

**Status:** Foundation (D-022) + live join UI (D-037). Console mock rooms by default; Twilio Video Access Tokens when `TWILIO_ACCOUNT_SID` + API key pair are set (D-029, D-036). `/video/:roomId` connects with `twilio-video` when a token is present.

## Behaviour

- `Appointment.modality`: `IN_PERSON` (default) | `TELEMEDICINE`
- Doctor must set `offersTelemedicine` and have plan feature `telemedicine` enabled (Doctor Basic seed enables it; Free does not)
- Hold create accepts `modality`
- `POST /api/v1/appointments/:id/video/join` creates a console room (`/video/:roomId`) and may advance `CONFIRMED` → `IN_CONSULTATION`
- Queue: tele visits may `start_consult` from `CONFIRMED` (skip desk check-in)

## UI

- Book page visit-type toggle when doctor offers telemedicine
- Patient visits: **Join video**
- Dedicated **Telemedicine** booking-detail sections:
  - Doctor: `/doctor/telemedicine`
  - Clinic: `/clinic/telemedicine`
  - Patient: `/patient/telemedicine`
- Mock room page explains placeholder media
