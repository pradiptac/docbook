# Visit changes: cancel, reschedule, refunds and sudden breaks

Goal: when plans change, nobody is left guessing. Doctors and clinics can move
or cancel a visit in two taps, and the patient is told at once and refunded
automatically. A doctor who has to step away mid-session can say so, and the
waiting room, the front desk and the patients all see it. Patients can change
their own visits within limits the doctor or clinic sets.

## What exists today (and the gaps)

| Area | Today | Gap |
| --- | --- | --- |
| Patient cancel | `cancelAppointment` (patient or doctor), flat late fee field | No refund happens; no confirm; no policy shown |
| Patient reschedule | "Reschedule" link opens the booking page | Books a **second** visit; the first one stays |
| API reschedule | Cancels first, then books | If the new slot fails, the old visit is lost |
| Doctor cancel | Allowed in the API | No UI; no refund; clinic staff cannot do it |
| Doctor/clinic reschedule | None | — |
| Refunds | `initiateRefund` (payer only) | Patient can refund a paid visit at any time, even after it happened |
| Payment mode | Fee paid in hand unless a deposit is set | Doctor/clinic cannot choose online, in-hand or both |
| Running late / day off | `DoctorDayBar` on the appointments page | Booked visits are left standing with "please call" |
| Sudden break | None | — |

## Phase A: change policy, refunds, cancel and reschedule

**Change policy** (doctor's in Settings; a clinic's applies to visits at its
branches and overrides the doctor's):

- Patients may cancel: yes / no. Patients may reschedule: yes / no.
- No patient changes within *N* hours of the visit (default 2).
- Reschedules per visit (default 2).
- Full refund if cancelled at least *H* hours before (default 24); otherwise
  *P* % refund (default 50; 0 = no refund).
- The existing flat cancellation fee stays for pay-at-clinic visits.

**Payment mode** (asked for during the build; same settings card): *Online
only* (fee taken at booking), *Online or in hand* (patient chooses at
booking), *In hand only* (default, today's behaviour). If the gateway is down,
patients can still book and pay in hand.

**Refund engine**: one function works out the refund from the policy, calls the
payment provider, records the Refund, updates payment and visit status and
writes an audit row. When the doctor or clinic cancels, the refund is always
100 %. Pay-at-clinic visits show "Nothing to refund". The open
`POST /payments/:id/refund` becomes admin-only.

**Doctor and clinic actions** on the appointments, queue and front-desk lists:

- *Reschedule*: pick a new free slot (from real availability) → the visit moves
  in place, so payment, token and history stay. The patient is told by inbox,
  push, email and WhatsApp (if opted in), and gets a one-time free change or a
  full-refund cancel, whatever the policy says.
- *Cancel*: reason dropdown (Doctor unavailable, Emergency, Clinic closed,
  Patient asked, Other) → full refund, notice to the patient, and the slot goes
  to the waitlist.

**Patient actions** on Visits and the visit page:

- Buttons only appear when the policy allows; otherwise a short note says why
  ("Changes close 2 hours before the visit. Please call the clinic.").
- Cancel shows the refund amount before confirming.
- Reschedule opens a slot picker for the same doctor and place and moves the
  visit in place (no duplicate booking, no lost slot).
- Policy line on the booking confirmation and visit page: "Free cancellation
  until Thu 4:00 pm, 50 % refund after."

## Phase B: sudden breaks and handling affected visits

**Take a break** (doctor portal header chip, doctor dashboard and appointments
page; clinic front desk per doctor):

- 10 / 15 / 30 / 45 / 60 min or "until I'm back", with a reason (Emergency, Called
  to ward/OT, Personal, Lunch).
- While on break: "Call next" pauses with a calm notice; the lobby screen shows
  "Doctor will be back around 12:30"; slots in the break window are hidden from
  online booking; patients due in the window get a gentle notice that their visit
  may start later.
- "I'm back" ends it early; patients waiting are told. If a timed break runs out
  it ends on its own.

**Affected visits** after a break, day off or emergency:

- The day-off result lists the visits it affects, with *Move all to next free
  slot* or *Cancel all with full refund*, plus per-visit reschedule.

### Phase B as built (web 0.7.0)

- **Take a break** button at the top of every doctor portal page; per doctor on the clinic
  front desk ("Break" chip, "Back now"). API: `GET/POST/DELETE /api/v1/me/break`
  (`?doctorProfileId=` for clinic members of a clinic the doctor works with).
- An open break ("until I'm back") ends with the IST day and keeps the next 60 minutes off
  the booking page; a timed break hides slots until it ends and ends on its own.
- Front desk "Call next" returns `DOCTOR_ON_BREAK` (409) while the doctor is on a break;
  finishing the current visit still works.
- Lobby payload gains `breaks: [{ doctorName, until }]`, shown as a calm note.
- Patients due during the break (or the next hour) get an inbox note and push; "I'm back"
  tells patients due in the next two hours.
- **Affected visits** panel on the doctor's day queue: upcoming visits (14 days) in closed
  days, outside shortened hours or inside a running break. Move (next free time, same
  place, patient gets a free change) or cancel (full refund), one by one or all.
  API: `GET/POST /api/v1/me/affected-visits`.
- Migration `20261226090000_doctor_break`. Audit actions `doctor.break_started`,
  `doctor.break_ended`.

## Notes

- Doctor and clinic UI is in English; patient UI is translated into the 10 languages.
- Every visit change is written to status history and the audit log.
- Version: web 0.6.0 (Phase A), 0.7.0 (Phase B).
