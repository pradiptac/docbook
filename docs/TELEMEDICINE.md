# Telemedicine scaffolding

**Status:** Foundation (D-022). Console mock rooms only — no WebRTC/Twilio/Zoom.

## Behaviour

- `Appointment.modality`: `IN_PERSON` (default) | `TELEMEDICINE`
- Doctor must set `offersTelemedicine` and have plan feature `telemedicine` enabled (Doctor Basic seed enables it; Free does not)
- Hold create accepts `modality`
- `POST /api/v1/appointments/:id/video/join` creates a console room (`/video/:roomId`) and may advance `CONFIRMED` → `IN_CONSULTATION`
- Queue: tele visits may `start_consult` from `CONFIRMED` (skip desk check-in)

## UI

- Book page visit-type toggle when doctor offers telemedicine
- Patient visits: **Join video**
- Mock room page explains placeholder media
