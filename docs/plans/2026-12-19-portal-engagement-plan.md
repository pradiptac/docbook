# Portal engagement plan: patients, doctors and clinics

Date: 19 Dec 2026

**Goal:** make each portal useful between appointments, not only at booking time. Each person should have a reason to come back:

- **Patients:** their health in one place, with reminders.
- **Doctors:** a faster consultation and a fuller calendar.
- **Clinics:** a calmer front desk and clear numbers.

## Where the portals stand today

| Portal | Has today | Missing |
|---|---|---|
| Patient | Dashboard with next visit, visits (cancel, rebook), telemedicine, prescriptions (read-only), invoices, family members, reviews, waitlist, ABHA link, privacy requests | No health record or report uploads. No medicine reminders. No follow-ups. No saved doctors. No in-app notifications. No side navigation. |
| Doctor | Dashboard KPIs, day queue (read-only), telemedicine, schedule exceptions, write prescriptions, analytics, clinic links, public page address | No status actions on the queue. No visit notes screen: the VisitNote API exists but has no UI. No prescription templates. No patient list or recalls. No review replies. No earnings view. |
| Clinic | OPD queue board (walk-in, check-in, consult, complete, no-show), lobby token screen, telemedicine, analytics, staff, doctor links, OPD counters | Lab orders and inventory are stubs. No patient registry. No daily summary for the owner. No feedback loop. No delay alerts to patients. |
| All | Email, SMS and push. Reminders 24 h and 2 h before a visit. Inbound WhatsApp booking. | No in-app notification centre. No outbound WhatsApp. No notification preferences. |

## Principles

1. **Useful first, then sticky.** Each feature saves someone time or worry. Streaks and badges are not the goal.
2. **Calm, not noisy.** Quiet hours, frequency caps and a preference for every channel. Medical tone: reassuring, never alarming.
3. **Close loops between roles.** Work done in one portal shows value in another. A doctor's follow-up becomes a patient reminder; a clinic's lab report reaches the patient's record.
4. **Consent and privacy by default.** Follow the DPDP Act 2023. Patients control what is shared. Messaging needs opt-in, and India DLT templates are needed for SMS.
5. **No medical advice from the platform.** Reminders and records only; clinical decisions stay with doctors.

## Feature list

Effort: S ≈ under 3 days, M ≈ 1–2 weeks, L ≈ 3+ weeks.

### Patients

| # | Feature | Why they come back | Effort |
|---|---|---|---|
| P1 | **Health home**: next-visit card with countdown, directions, "add to calendar" and live queue position; a "today" strip (medicines, follow-up due); family switcher | One glance answers "what do I need to do?" | M |
| P2 | **My health record**: timeline of visits, prescriptions and visit summaries; upload lab reports and scans (PDF/photo); simple vitals log (BP, sugar, weight) with small charts; per family member | Everything in one place; useful at every visit | L |
| P3 | **Medicine reminders** from a prescription in one tap ("remind me"): schedule from dose and duration, mark as taken, refill nudge; push or SMS | Daily, genuinely helpful touchpoint | M |
| P4 | **Follow-ups**: when the doctor sets "review in 7 days", the patient gets a reminder and a one-tap rebook with the same doctor | Brings patients back at the right time | M |
| P5 | **Saved doctors and "book again"**: heart a doctor; recent doctors on the home screen; optional alert when a saved doctor has a free slot today | Faster repeat booking | S |
| P6 | **Pre-visit check-in**: short intake form (symptoms, allergies, current medicines) a day before; shared with the doctor; "you are 3rd, about 20 min" on the day | Less waiting, better consultation | M |
| P7 | **Child vaccination tracker**: schedule from date of birth (IAP), reminders, mark as given | High-value for parents; long-term habit | M |
| P8 | **After the visit**: receipt, prescription and "how are you feeling?" check three days later, then a review prompt | Closes the loop and grows reviews | S |
| P9 | **Patient navigation**: a proper side navigation on desktop and tab bar on phone (Home, Visits, Health, Family, Account) | Makes all the above findable | S |

### Doctors

| # | Feature | Why they come back | Effort |
|---|---|---|---|
| D1 | **Actionable day queue**: check in, start, complete, no-show; "I'm running 20 min late" notifies today's patients | Daily working tool, not a report | M |
| D2 | **Consultation workspace**: one screen with the patient's past visits and prescriptions with this doctor, visit note (complaint, exam, assessment, plan, vitals), prescription, follow-up date, then share the PDF by SMS or email | Saves minutes per patient | L |
| D3 | **Prescription templates and favourite medicines**, plus a pick-list of common advice | Faster writing | S–M |
| D4 | **My patients**: list of patients seen, last visit, follow-ups due or missed, with "send recall reminder" | Keeps patients returning | M |
| D5 | **Practice insights**: weekly email and dashboard cards (new vs returning patients, no-show rate, earnings, profile views, rating trend) and a profile-strength score with tips | Shows the platform is working for them | M |
| D6 | **Reply to reviews** publicly, plus a "share your rating" card | Reputation | S |
| D7 | **Quick availability** from the phone: block today, add extra slots, holiday mode | Fewer calls and cancellations | S |
| D8 | **Earnings**: payments, refunds, invoices by month, with export | Money is a strong reason to log in | M |
| D9 | **Share kit**: QR poster for the clinic desk that links to their own page address, WhatsApp share text and the existing promo images | More bookings through the platform | S |

### Clinics

| # | Feature | Why they come back | Effort |
|---|---|---|---|
| C1 | **Front-desk command centre**: today by doctor with live delays, a token-call button that updates the lobby screen, and an SMS to patients when they are next | Runs the waiting room | M |
| C2 | **Patient registry**: one record per patient across doctors and branches, visit history, and merging duplicates | Real clinic software | L |
| C3 | **Lab results to patients**: turn the lab-order stub into order, sample, result PDF upload, patient notified, report in their health record (P2) | Closes the loop; patients love it | M |
| C4 | **Inventory alerts**: low-stock and expiry alerts, stock used per visit | Turns the stub into a reason to log in | M |
| C5 | **Owner's daily summary** at closing time (email, later WhatsApp): bookings, revenue, no-shows, ratings, branch comparison | Owner engagement without opening the portal | M |
| C6 | **Staff roster**: shifts and counter assignment | Operational habit | M |
| C7 | **Feedback inbox**: short NPS after each visit; low scores go to the owner with patient contact | Service quality | S |
| C8 | **Announcements**: health camps and timing changes to past patients, with opt-in consent and DLT templates | Brings patients back | M |

### All three roles

| # | Feature | Effort |
|---|---|---|
| X1 | **Notification centre**: a bell with unread count and per-channel preferences (quiet hours, email/SMS/push/WhatsApp) | M |
| X2 | **Outbound WhatsApp**: confirmations, reminders, reports and follow-ups. In India this is the biggest engagement lever; it needs a WhatsApp Business provider and approved templates. | M |
| X3 | **Secure messages after a visit**: limited, doctor-controlled questions with set hours; off by default | L |
| X4 | **Mobile app parity**: health record, medicine reminders and notification centre in the Expo app | L |

## Suggested phases

| Phase | Scope | Why first |
|---|---|---|
| **1. Quick wins** (≈2–3 weeks) | P9 patient navigation, X1 notification centre, P5 saved doctors and book again, P4 follow-ups, D1 actionable queue + running late, D7 quick availability, D6 review replies, D9 share kit | Small builds on existing data, visible to all three roles immediately |
| **2. Core value** (≈4–6 weeks) | D2 consultation workspace + D3 templates, P2 health record + uploads + vitals, P3 medicine reminders, C3 lab results to patients, P6 pre-visit check-in, P8 after-visit loop | The features that make people *need* the portals |
| **3. Insight and growth** (≈3–4 weeks) | D5 and C5 insights and summaries, D4 my patients + recalls, C1 command centre, C4 inventory alerts, C7 feedback inbox, D8 earnings | Owners and doctors see their results |
| **4. Channels and reach** | X2 outbound WhatsApp, C8 announcements, P7 vaccination tracker, C6 roster, C2 patient registry, X3 messages, X4 mobile parity | Needs providers, templates or larger builds |

## How we will know it works

- **Patients:** monthly active patients; repeat booking within 90 days; follow-up conversion (P4); share of prescriptions with reminders on (P3).
- **Doctors:** active days per week; visits completed in the workspace (D2); no-show rate before and after reminders and running-late alerts.
- **Clinics:** daily active staff; lab reports delivered digitally; owner summary open rate.
- **Guardrail:** notification opt-out rate stays low; complaints about messages stay near zero.

## Decisions needed

1. Approve the phase order, or reorder.
2. WhatsApp Business provider and template approval (needed for X2).
3. Storage limits for patient uploads (P2) and how long files are kept.
4. Whether doctor–patient messages (X3) are wanted at all.
