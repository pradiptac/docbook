# Competitor feature audit: practo.com → Docbook plan

Reviewed 19 December 2026 from 17 public pages of https://www.practo.com:
- **Patient pages:** home, online consult, Plus membership, lab tests, surgery care, medicines, health feed, health app, records (Drive).
- **Provider pages:** doctor profile sign-up, Pro app, hospital software (Insta, Qikwell), hospital profile, corporate wellness.

**Not seen:**
- Practo blocks automated requests (HTTP 403) to its city directory, doctor and clinic listings, surgery-cost pages, health wiki, and the clinic-software (Ray, Reach) pages.
- I did not try to get around that block, so those areas are described only from their links and from mentions on the pages that did load.
- Signed-in screens were not seen.

This complements the docindia.org plan (`2026-12-19-docindia-feature-gap-plan.md`). Features both sites share are listed there once and only referenced here. As before, we take ideas for **features**, never Practo's text, data, names or look.

## 1. What Practo offers

| Area | Feature on practo.com | Docbook today |
|---|---|---|
| Instant consult | "Connect within 60 secs": pick a symptom or speciality, a verified doctor is **auto-assigned**, text / audio / video, fixed price per speciality (₹199 offer, ₹700–₹899 typical), digital prescription, **free 7-day follow-up** | **Partial**: scheduled video visits with a chosen doctor; no on-demand pool, auto-assignment, text chat consult or follow-up window |
| Consult | Symptom tiles with a price ("Cough & cold? ₹799"), doctor cards showing "consults done" | **Partial**: specialities only; no price-by-concern, no consult counts on cards |
| Membership | Practo Plus: family plan, 15 consults/month, 24×7, priority access, daily/monthly caps, 1 active consult at a time; monthly / quarterly / annual | **Missing**: plans exist only for doctors and clinics |
| Lab tests | Test and package catalogue, cart, "tests by health concern", home sample collection, e-reports in 24 h in the app | **Partial**: clinic lab orders and results inside a visit; no patient catalogue, cart or home collection |
| Medicines | Order medicines and health products, fast delivery, reorder; medicine information pages with disclaimer | **Missing**: medicine reminders only. Ordering needs a licensed pharmacy partner |
| Surgery care | "Assured" hospital network with quality score, 30+ surgeries (piles, cataract, knee replacement…), city + ailment lead form, care-coordinator journey, surgery cost pages | **Missing** |
| Corporate | Employee wellness: consults, pharmacy, lab discounts, group insurance, ambulance, mental-wellbeing programmes, engagement and gamification, demo form | **Missing** |
| Content | Health Feed: doctor-written articles, personalised by chosen **health interests**, tags | **Missing**: see docindia plan, phase 2.2 (adds interests here) |
| Community | Free health queries answered by doctors, with view counts | **Missing**: see docindia plan, phase 2.1 |
| Records | Drive: providers' prescriptions and reports appear in the patient's records automatically; upload; offline view | **Have**: health record, uploads, shares, prescriptions to patient. Offline view in the app is partial |
| Reminders | Medicine reminders, water and break reminders | **Partial**: medicine reminders; no general wellness reminders |
| App | SMS app-download link, missed-call number | **Partial**: store buttons and banner; no "send me the link" |
| Doctors | Free profile, edit anywhere, reply to feedback, profile-completeness tips | **Have**: onboarding checklist, review replies |
| Doctors | Reach: paid ad slots with **guaranteed patient views** | **Partial**: featured / promoted ranking; no impression tracking or view-based packages |
| Doctors | Pro app: calendar, mark absence, patient case history, daily appointment and revenue reports | **Have**: mobile app with Today / Schedule, leave, patients, earnings |
| Clinics | Ray: clinic management (appointments, billing, files) and Ray Tab | **Have, mostly**: front desk, queue, invoices, inventory, lab orders, roster |
| Hospitals | Qikwell: virtual-queue scheduling, delay alerts, check-in / no-show status, **booking widgets for website / Facebook / IVR**, multi-centre view | **Have**: queue, running-late, multi-branch. **Missing**: embeddable booking widget |
| Hospitals | Insta HMS: in-patient, beds, OT scheduling, discharge summary, insurance claims, pharmacy, radiology / LIS, 3000+ reports | **Out of scope**: we are OPD and clinic focused |
| Developers | Public developer portal | **Have**: API reference, keys, OAuth, webhooks |
| Offers | Download bonus "HealthCash" credit, consult offers | **Missing**: no coupons, credits or referrals |

### Where Docbook is ahead
- Transparent visit-change and refund policy.
- Waitlist.
- ABHA linking.
- Doctor breaks with patient notices.
- Clinic CMS and page builder with A/B tests.
- Hindi interface.
- A single app serving patients, doctors, clinics and admins.

## 2. Plan

The plan has four phases, as before: one PR per phase, merged when green, with a version bump and tests each time. Items already in the docindia plan are not repeated.

### Phase A: Instant consult and follow-ups (biggest gap)
1. **On-demand consult pool:**
   - Doctors opt in with online hours, specialities and an instant-consult fee. Admins can set default prices per speciality and per concern.
   - The patient picks a concern or speciality, pays first (existing Razorpay flow), and the request goes to a queue.
   - The first available opted-in doctor accepts. If no doctor accepts within N minutes: automatic full refund plus an apology notice.
   - One active consult per patient.
2. **Chat-first consult room:**
   - Text chat with image and file attachments.
   - The doctor can upgrade the chat to an audio or video call (existing telemedicine).
   - The session ends with a prescription (existing e-prescription) and the summary goes to the patient's health record.
3. **Free follow-up window:**
   - A per-doctor setting, default 7 days. The patient can message or book a follow-up with the same doctor free within the window.
   - Reuses the existing follow-up fee field.
4. **Concern tiles with prices** on home and `/consult`, plus "consults done" and response-time badges on doctor cards. Counts come from real completed visits.
5. **Mobile:** the "Consult now" flow and the chat room in the app, with push notifications for doctor accept and reply.

### Phase B: Patient membership, offers, referrals
1. **Patient care plans** (separate from doctor plans):
   - Admin-defined plans: price, period, family members covered, consults per month and per day, eligible specialities.
   - Bought via Razorpay subscriptions. Instant consults within the allowance cost the patient nothing; the doctor is paid from the plan pool at an admin-set rate.
   - Usage shown in the patient account.
2. **Coupons:** admin-created codes (percentage or flat, limits, validity, first visit only, speciality / doctor scope), applied at checkout.
   - Fee and GST are recalculated in the existing payment engine; refunds respect the discount.
3. **Referral credit:**
   - Invite link; both sides get a credit after the friend's first completed paid visit.
   - Credits are spent at checkout and expire; there's a ledger for audit.
4. **"Send me the app" SMS** on the download section, rate-limited and DLT-registered template.

### Phase C: Lab tests and clinic reach
1. **Lab test catalogue for patients:**
   - Partner labs (clinics marked as labs, or an external lab API) list tests and packages: price, preparation notes, report time, home collection areas.
   - Patients browse by concern, add to a cart, choose home collection (address + slot) or a lab visit, and pay first.
   - The lab marks sample collected → processing → report uploaded. The report lands in the patient's health record and notifies the patient.
   - Doctors can turn a lab-order suggestion into a one-tap booking.
2. **Embeddable booking widget:**
   - A script / iframe snippet a doctor or clinic pastes on their own website or Facebook page. It shows next slots and books through Docbook (pay-first, same rules).
   - Per-site allowed domains; attribution in analytics.
3. **Sponsored listings with measured reach:**
   - Track impressions and clicks for featured profiles.
   - Sell view-based packages (e.g. 5,000 views in a city and speciality) from the plan catalogue.
   - Always labelled "Sponsored".
   - Monthly report to the doctor.
4. **Wellness reminders:** water, movement and checkup-due reminders alongside medicine reminders (opt-in, quiet hours).

### Phase D: Surgery assistance and corporate (needs business setup)
1. **Surgery care leads:**
   - Procedure pages (builds on the docindia phase 3 catalogue) get "Get a cost estimate" for a city and ailment, with a callback form.
   - Leads go to an admin "care coordinator" board: assign → call → consult booked → surgery scheduled → closed.
   - Partner hospitals marked "Docbook Verified Facility" after an admin checklist.
   - No price promises on public pages beyond the hospital's own published ranges.
2. **Corporate wellness (B2B):**
   - Company accounts with employee lists (CSV or invite link).
   - Company-paid patient plans (Phase B) with monthly utilisation reports (counts only; no medical details shared with the employer).
   - "Schedule a demo" lead form.
3. **Medicines:**
   - Only through a licensed e-pharmacy partner via their API: the prescription is sent with the patient's consent, the order is placed with the partner, and tracking is shown in-app.
   - No medicine information pages unless the content is licensed from a clinical source.

### Not planned
- Hospital in-patient software (beds, OT, discharge, insurance claims, radiology / LIS integrations). It's a separate product category.
- Group health insurance and ambulance: these need regulated partners. We can link to a partner later.
- Advertising medicines or showing ratings we can't verify.

## 3. Decisions needed from the owner
1. **Instant consult economics:** default fee per speciality, the doctor's payout share, and the no-accept timeout (suggest 10 minutes).
2. **Patient care plans:** are they wanted at launch? If yes: price points, consult allowance and family size.
3. **Lab partners:** which labs or cities first, and are we taking collection-fee or commission revenue?
4. **Surgery and corporate:** do you have hospital or company partners to start with? Without them, Phase D should wait.
5. **Order with the docindia plan:** suggested order is
   1. docindia Phase 1 (discovery / SEO)
   2. Practo Phase A (instant consult)
   3. docindia Phase 2 (Q&A, articles)
   4. Practo Phases B and C
   5. the rest
