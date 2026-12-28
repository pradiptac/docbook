# Medical tourism: how to run it

For the people who run DoctorX. DoctorX coordinates trips for treatment. It does not treat, does not promise a result, and is not an emergency service.

Dates are dd/mm/yyyy, days are India time.

## Before you switch it on

Open **Admin > Settings > Lab tests and reach > Medical travel report** (`/admin/travel-report`). The list **Is everything in place?** is worked out from the system each time. It also opens while the feature is off.

| Item | Where to fix it |
|---|---|
| Coordinator | Admin > Users: give the person the role Tourism coordinator |
| Cities, limit on open trips, fee | Settings > Lab tests and reach |
| Travel partners | Travel partners (only while the feature is on) |
| Seller name, GSTIN | Settings > Payments. Without a name, invoices show DoctorX |
| Payments, email, phone notifications | Server environment: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`; or the same sets saved in Settings > Payments and Settings > Email. A complete set on the server wins. `PUSH_PROVIDER` is server only |
| File storage | Settings > Storage |
| Reminders | `REDIS_URL` and the workers must run (`docs/WORKERS.md`) |

For a small start: open one or two cities, set a limit your team can handle, leave the fee blank.

## Switching on and off

**On:** Settings > Lab tests and reach > Medical tourism. Patients see Travel for care, the coordinator desk opens, doctors and clinics can be asked. Travel businesses can apply only for the kinds you open on the same page.

**Off** (same setting). At once:

- the pages and the API answer "not found": requests, estimates, quotes, trip plans and shared records;
- no trip reminders are sent;
- appointments and lab tests are not touched; patients can still see and stop their record sharing on their health record page;
- fee refunds that are due are still sent.

Nothing is deleted. Switching on again brings every trip back. If you switch off with trips open, contact those patients yourself: they get no notice.

A change can take up to a minute to reach every server.

### Limits on new requests

- **Cities open for new requests.** None chosen: all are open. "Not sure yet" always stays possible.
- **Most open trips at a time.** New requests stop at this number until a trip is closed or cancelled. 0 stops new requests.

Trips that exist carry on in both cases. A patient can also have at most 3 open requests.

## Who can do what

| Person | Can |
|---|---|
| Patient | Ask, edit, pause and cancel; share records; send or decline each request; choose; pay |
| Helper (invited by the patient) | See the plan; health details only if the patient allows it |
| Coordinator | Work on the trips assigned to them. Never opens shared records |
| Super Admin | See and assign every trip, approve partners, handle refunds, change settings. Never opens shared records |
| Doctor, clinic, lab | See the request the patient sent and records shared with them, and answer |
| Travel partner | See the travel request the patient sent, without name or treatment, and answer |

Taking the coordinator role away ends that person's access at once. Their trips then show **No coordinator** in the report: assign them again.

## The coordinator's day

1. Open **Trip cases** (`/coordinator/tourism`). Look under **Urgent** first, then **Overdue**, then **Mine**.
2. New request: a Super Admin assigns it. Move it to review, then call or write to the patient. DoctorX does not record calls: write a staff note.
3. Always leave a **next step** with a date. The patient sees both. Staff notes are not shown on the trip, but they are part of the data copy a patient can ask for. Write them so that the patient may read them, and keep health details out.
4. Write requests to doctors, clinics and partners. Nothing goes out until the patient agrees to the exact text.
5. Nobody is made to answer. DoctorX reminds them after 2 days and tells you after 4 days. Then ask someone else.
6. The patient chooses and books on the normal pages. The provider's own price and payment apply.
7. Move the trip on until **finished**. Only a trip under way can be closed as finished; otherwise cancel it with a reason.

Super Admins look at **Trips that need attention** in the report every day.

## Travel partners

1. **Travel partners** lists new applications (`/admin/travel-partners`). Open each document. Files are not scanned for viruses.
2. Check the business yourself: registration, address, a call to a number you found on your own.
3. Approve, or refuse with a reason. The applicant reads the reason.
4. **Suspend** (with a reason) if something is wrong. The partner loses access at once, and phone numbers shared with them are taken back in DoctorX. What they already wrote down stays with them. Then tell patients who chose them, and find someone else.
5. **Reinstate** brings an approved partner back.

Patients pay partners directly. DoctorX does not hold or refund that money.

## Coordination fee and refunds

The fee is asked only once the amount, GST rate and all three percentages are set. Paying is always the patient's choice.

When a trip is cancelled the refund goes out by itself: everything if your team cancels, otherwise the percentage the patient agreed to. Nothing goes back after a trip is finished.

If a refund does not go through, Super Admins get a notice. In **Admin > Payments > Medical travel coordination fees**:

1. Look for the refund at Razorpay **first**.
2. It is not there: **Send again**.
3. It is there: **Already refunded**. This only records it, no money moves.

Never press Send again without looking: the patient could get the money twice.

## Urgent health concerns

Coordinators are not clinicians. They do not judge symptoms, reports or treatment.

1. The patient sounds unwell or in danger: tell them to call **112** now (in India), or the local emergency number, or go to the nearest hospital. Stay on the line if you can.
2. After that, tell their doctor if the patient wants it.
3. Mark the trip **urgent** and write a short note: time, what you did. No diagnosis.
4. Tell a Super Admin the same day.

The urgent mark only sorts the list. It does not alert a doctor.

## Privacy

**A patient wants to see or delete their data.** They ask in their account under Privacy (`/patient/privacy`). A Super Admin handles it under **Admin > Privacy requests** (`/admin/privacy-requests`). What is kept and what is removed: `docs/SECURITY_AND_PRIVACY.md`. Deleting an account cancels its open trips and ends its sharing.

**A record was shared with the wrong person.**

1. The patient stops the sharing on the trip or on their health record page. It ends at once. Coordinators and admins cannot do it for them.
2. The trip's timeline shows whether, when and by which doctor a record was opened.
3. It was opened: ask the doctor to delete any copy, and treat it as an incident.

**Incident** (somebody saw what they should not, an account was taken over, a file leaked):

1. Stop it: suspend the partner, take the role away, or switch medical tourism off.
2. Write down when, who, which trip numbers and which kind of data. Do not copy the data itself.
3. Check **Admin > Audit log** and the trip's timeline.
4. Tell the owner of DoctorX the same day. They decide, with legal advice, whom to inform and by when.
5. Tell the patients concerned in plain words.

Person to call: ____________  Phone: ____________

## Weekly review

Open the report for the last 7 days, and 30 days for the trend. Agree on the limits before you start:

| Look at | Act when | Then |
|---|---|---|
| Trips without a coordinator | more than ____ | |
| Next step late | more than ____ | |
| Until a request has a coordinator | longer than ____ hours | |
| Doctors and clinics: no answer in 4 days | above ____ % | |
| Partners: no answer in 4 days | above ____ % | |
| Trips cancelled by patients | more than ____ of ____ | |
| Refunds that need a check | any | Same day |
| Incidents | any | Same day |

Decide each week: carry on, open another city or raise the limit, pause new requests (limit 0), or switch off. Write the decision and the date down.

Agreed by: ____________  Date: ____________

## Known limits

- The report does not have: the first contact with a patient, time or cost of coordination, support contacts, how many people were offered the fee, payments that failed, blocked attempts to open a record.
- Percentages and middle values need at least 5 cases.
- Trips have no chat. Patients and coordinators call or write outside DoctorX.
- No visa, insurance or travel booking service. A partner's quote is between them and the patient.
- Partner documents are not scanned for viruses.
- Staff notes, requests and answers are shown in the language they were written in.
- New requests, sharing records and inviting helpers open a web page inside the app.
- A phone number a partner has already seen cannot be taken back from them.

## Database upgrade and rollback

See `docs/MEDICAL_TOURISM_ROLLBACK.md`.
