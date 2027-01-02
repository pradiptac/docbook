# DoctorX features

This file lists what DoctorX does today, who it is for and where each feature lives. It is written for the product owner. Developers: see [API.md](API.md) for the API.

Project rule: update this file in the same PR as any feature change (see "Keeping this file current" at the end).

## About DoctorX

DoctorX is a doctor booking and care platform for India. Patients find doctors and clinics, book visits (in person, video, home visit, instant chat), keep their health record and get help between visits. Doctors and clinics run their day, write prescriptions, follow up with patients and grow their practice. DoctorX operators (Super Admins) verify providers, run the website and watch the numbers. In the code the project is called `docbook`.

| Item | Details |
| --- | --- |
| Web app | `apps/web` (Next.js). Public site, patient portal, doctor portal, clinic portal, admin. Version **0.25.0**. |
| Mobile app | `apps/mobile` (Expo, Android). Patient, doctor, clinic and admin views. Version **0.37.0** (Android versionCode **46**). |
| Workers | `workers` (BullMQ on Redis). Reminders, nudges, hold expiry, email retry, outbound webhooks, failed-job alerts. |
| Languages | 10: English, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi. |
| Lists | Every table and record list on the web has search, export to a spreadsheet file (CSV, all matching rows), pages with a chosen page size, and a choice of columns that is remembered in that browser. Card lists can also be shown as a table. |
| Look | 7 colour themes (DoctorX Teal is the default; also Minimal White, Pastel Peach, Sleek Charcoal, Calm Blue, Soft Green, Neutral Beige) plus dark mode, on web and mobile. |
| Dates | Every date shown to people is `dd/mm/yyyy`. Days follow India time (IST). |

How to read the tables:

- **Web** is the page path in the web app. `[id]` means one record.
- **Mobile** is the app screen. "Web view" means the app opens the web page inside the app. "—" means web only.
- **API** is the main endpoint, under `/api/v1`. The full list is in [docs/API_REFERENCE.md](docs/API_REFERENCE.md).
- **From** is the plan or pull request that added it, when known. "MVP" means the first build (PR #1).
- **Flag** means an admin turns the feature on or off in Settings.

---

## 1. Public site and booking

Anyone can use these pages without signing in.

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Home page | Patient-first home page with search, doctor carousel, live stats, medical illustrations and motion graphics. Sections are edited in the CMS. Dark mode supported. | `/` | Guest home (`index`) | `/cms/*`, `/public/*` | #41, #43, #47, #75–#79 |
| Search doctors and clinics | Search by name, speciality, city or problem. Filters, typo tolerance and suggestions after 3 letters, with city suggestions. | `/search` | `search` tab | `/doctors`, `/clinics`, `/search/suggest`, `/search/cities` | MVP, #37, #93–#95 |
| Location prompt | Asks a first-time visitor for their city and uses it in search. | `/` | — | `/public/nearest-city` | #81 |
| Find by problem | Pick a problem or body area (tooth pain, back pain) and see doctors who treat it. | `/find-by-problem` | — | `/health-concerns` | #69 |
| Check what you need | Three short questions suggest which kind of doctor to book. Not a diagnosis. | `/check` | Web view | `/public/check` | #83 |
| Care assistant | Type what you need in plain words; it suggests doctors to book. Uses OpenAI when a key is set. | `/assistant` | — | `/assistant/booking` | MVP, #23 |
| Doctor profile | Public doctor page: doctor details on a tinted side panel, then place, day (next 7 days) and time to book, places, hours, fees and reviews. Doctors choose their page address. | `/doctor/[slug]` | `doctor/[slug]` | `/doctors/{slug}`, `/doctors/{slug}/availability` | MVP, #25, #46 |
| Clinic profile | Public clinic page with branches, doctors and reviews. | `/clinic/[slug]` | — | `/clinics/{slug}`, `/clinics/{slug}/doctors` | MVP, #46 |
| City and speciality pages | SEO pages for "speciality in city", state and city pages, all cities and all specialities. | `/doctors/[city]/[speciality]`, `/india/[state]/[city]`, `/cities`, `/specialities`, `/specialities/[slug]` | — | `/specialities`, `/states` | #69, #83 |
| Booking | Pick a place and a slot, hold it for a short time, confirm and pay (online or at the clinic). Booking survives sign-up. Price is shown before booking, with coupon and insurance notes. | `/book/[slug]`, `/book/confirmed` | `book/[slug]` | `/appointments/holds`, `/appointments/holds/{id}/confirm`, `/offers/quote` | MVP, #90, #115 |
| Pay a payment link | Pay a pending payment by link. | `/pay/[paymentId]` | `pay/[paymentId]` | `/payments/{id}` | MVP |
| Confirm or cancel link | A link sent before the visit lets the patient confirm or cancel without signing in. | `/v/[token]` | — | `/public/visit-action` | #83 |
| Instant consult | Chat with an available verified doctor in minutes. Pay once, share photos, get a prescription; full refund if no doctor joins. | `/consult` | `consult/index` | `/consults` | #70 |
| Lab tests and checkup packages | Browse partner lab tests and full-body checkup packages, add to cart and book home sample collection. **Flag** (labs). | `/lab-tests`, `/lab-tests/[slug]`, `/lab-tests/cart`, `/health-checkups` | `lab-tests`, `lab-cart`; checkups in web view | `/lab-tests`, `/lab-tests/slots` | #73, #83 |
| Lab test guide | 75 tests explained in our own words, checked against MedlinePlus: what each measures, how to prepare, usual ranges, what a high or low result can mean, and when to see a doctor. Search and topics. Links to booking (when a partner lab offers the test), doctors and the patient's own results. Pages no doctor has reviewed say so and are kept out of search engines. Test details are in English. | `/test-guide`, `/test-guide/[slug]` | `test-guide`, `test-guide/[slug]` | `/test-guide` | Test guide |
| Health library | Health articles by doctors and editors; "write for us" form. | `/health`, `/health/[slug]`, `/health/write-for-us` | — | `/articles` | #71, #94 |
| Health Q&A | Ask a health question; verified doctors answer. | `/questions`, `/questions/[slug]`, `/questions/ask` | — | `/questions` | #71 |
| Camps, talks and classes | Find health camps and classes by city and sign up. | `/events`, `/events/[slug]`, `/events/in/[city]` | `events`, `event` | `/events`, `/events/{id}/signup` | Plan K1, #145 |
| Newsletter | Subscribe, confirm by email and unsubscribe. | `/newsletter/confirm`, `/newsletter/unsubscribe` | — | `/newsletter/subscribe` | #71 |
| Verify a prescription or certificate | Anyone can check that a DoctorX prescription or medical certificate is real by its code or QR. | `/rx`, `/rx/[code]`, `/cert/[code]` | — | Server-rendered pages (no separate API); PDFs at `/prescriptions/{id}/pdf`, `/certificates/{id}/pdf` | #100, #105 |
| Clinic lobby board | TV board for the waiting room: who is being seen and who is next. | `/lobby/[clinicSlug]/[branchSlug]` | — | `/public/lobby/{clinicSlug}/{branchSlug}` | MVP |
| Booking widget | A booking box doctors and clinics embed on their own website. | `/embed/book/[slug]` | — | `/embed/{slug}` | #73 |
| Video visit room | The video call page for a booked video visit. | `/video/[roomId]` | In-app video | `/appointments/{id}/video/join` | MVP, #29 |
| Shared links | Read-only pages a patient shares: emergency card, health summary, medicine list. | `/share/emergency/[token]`, `/share/health/[token]`, `/share/medicines/[token]` | — | `/me/share-links` | Plan D1, Plan E3, #110 |
| Picture dose chart | Printable picture chart of when to take each medicine. | `/dose-chart/[id]` | `dose-chart/[id]` | `/prescriptions/{id}/dose-chart` | Plan H2, #130 |
| For doctors / for clinics / how it works | Join pages (hero editable in CMS) and a plain guide. | `/for-doctors`, `/for-clinics`, `/how-it-works` | — | `/cms/*` | #85 |
| Sign up and sign in | Patient sign-up, separate doctor and clinic sign-up, password or OTP sign-in. Signing up sends one code to the email and another to the mobile number, and both must be right before the account is made. A mobile number without an account gets no SMS; the person goes to sign-up with it filled in. | `/register`, `/register/doctor`, `/register/clinic`, `/login` | `login`, `register` | `/auth/register/code`, `/auth/*`, `/api/auth/*` | MVP, #48, #201 |
| Forgotten password | New password with a code to the email or verified mobile number. Every device is signed out. | `/forgot-password` | `forgot-password` | `/auth/password-reset` | #201 |
| Own photo, email and mobile | On every Account page: a cropped profile photo, a verified mark for email and mobile, and adding, changing or verifying them with a code. Doctors change the photo patients see; clinic owners also change the logo. | `/patient/account`, `/doctor/account`, `/clinic/account`, `/admin/account`, `/partner/account`, `/coordinator/account` | `account` | `/me/photo`, `/me/email`, `/me/phone` | #201 |
| Support | Contact form that opens a support ticket. | `/support` | — | `/support/tickets` | #19 |
| Privacy policy and account deletion | Public pages the app stores ask for: what is collected, why, who sees it, and how to delete an account with or without the app. The owner name and contact come from the seller settings. | `/privacy`, `/delete-account` | Link on sign-in, sign-up and Privacy & data | — | Plan S Phase 5 |
| App download | Android APK download link and app buttons in the footer and menu. | `/download/android` (file download) | — | `/app-link/sms` | #49, #65 |
| CMS pages | Pages built in the CMS page builder. | `/pages/[slug]` | — | `/cms/*` | #43–#45 |

---

## 2. Patients

Signed-in patients use the patient portal at `/patient`. A patient can manage family members from the same account.

### 2.1 Booking and visits

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Home | Today's visits, reminders, family due card and cards for the companions in use. Eight quick actions, and quick links to the other tools grouped by need. | `/patient` | Home tab | `/me/*` | MVP, #106 |
| Appointments | Upcoming and past visits; cancel, reschedule, see change policy and refunds. Add a visit to your calendar (.ics). | `/patient/appointments` | `appointments` tab, `reschedule/[id]` | `/appointments/me`, `/appointments/{id}/cancel`, `/appointments/{id}/reschedule` | MVP, #55, #119 |
| Visit page | One visit: plain-language summary, questions for next time, leaflets, voice message from the doctor, photos in after-visit messages. | `/patient/visit/[id]` | `visit/[id]` | `/me/visits/{id}`, `/me/visit-questions/{id}` | Plan D2, Plan E1, Plan G3 |
| Attended or missed | Past visits show Attended, Missed or "Not marked by the clinic yet", and no longer offer calendar, check-in or video join. | `/patient/appointments` | Appointments tab, Past | `/appointments/{id}/queue` (staff) | 0.15.98 |
| Live queue | Your place in the clinic queue, an estimated wait, a notice when you are 2 away, and running-late alerts. | `/patient/appointments` | Queue card | `/me/queue` | Plan G1, #128 |
| Instant consults | Your chat consults and their messages. | `/patient/consults`, `/patient/consults/[id]` | `consults`, `consult/[id]` | `/consults/{id}/messages` | #70 |
| Video visits | Join booked video visits. | `/patient/telemedicine` | In-app video | `/appointments/{id}/video/join` | MVP, #29 |
| Waitlist | Join a waitlist for a full day; get a message when a slot opens. | `/patient/waitlist` | `waitlist` | `/waitlist` | MVP |
| Second opinion | Pay a doctor to review your reports and give a written opinion. | `/patient/opinions`, `/patient/opinions/[id]` | — | `/me/opinions` | #110 |
| Referrals | See referrals your doctor made to another doctor. | `/patient/referrals` | `referrals` | `/me/referrals` | #107 |
| Feedback | Rate a visit after it ends. | `/patient/feedback/[id]` | `feedback/[id]` | `/me/feedback/{id}` | #53 |
| My reviews | Reviews you wrote for doctors and clinics. | `/patient/reviews` | `reviews` | `/reviews` | #25 |
| My questions | Questions you asked in Health Q&A. | `/patient/questions` | — | `/questions/mine` | #71 |
| Invoices | Download invoices for payments. The seller name, GSTIN, address, email and phone come from Admin → Settings → Payments & Billing. | `/patient/invoices` | `invoices` | `/invoices`, `/invoices/{id}/pdf` | MVP |
| Insurance | Save insurance details; see which doctors accept your insurer. | `/patient/insurance` | Web view | `/me/insurance`, `/insurers` | #83 |
| Notifications | Inbox of messages and alerts; choose how you are told. | `/notifications` | `inbox` tab, `notification-settings` | `/me/notifications`, `/me/notification-preferences` | #51 |

### 2.2 Health record

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Health record | Allergies, conditions, vitals, reports and lab results in one place. Reads values from uploaded PDF lab reports and shows lab trends. Uploads with hidden code or attached files are refused. "Ask my doctor about this report". | `/patient/health` | `health` | `/me/health-records`, `/me/health-profile`, `/me/lab-values`, `/me/report-reviews` | #52, #106, #110, Plan E1 |
| Health timeline | Family timeline of visits, prescriptions and reports, with sharing. | `/patient/timeline` | Web view | `/me/timeline` | #83 |
| Prescriptions | Signed, verifiable prescriptions on the doctor's letterhead, in your language, with reminders and pharmacy sharing. | `/patient/prescriptions` | `prescriptions` | `/prescriptions`, `/prescriptions/{id}/pdf` | #100–#104 |
| ABHA health ID | Link your ABHA number, manage care contexts and consents (ABDM). | `/patient/abha` | `abha` | `/patients/me/abha`, `/patients/me/abdm/*` | MVP |
| Emergency card | Blood group, allergies, medicines and contacts on a card with a QR code anyone can scan. | `/patient/emergency` | `emergency-card` | `/me/emergency-cards` | Plan D1, #114 |
| Health checks | Short risk and mood checks with "time to check again" reminders. | `/patient/checks` | `checks` | `/me/health-checks` | Plan G2, #138 |
| Yearly check-ups | Which check-ups are due for your age and sex. | `/patient/checkups` | `checkups` | `/me/checkups` | Plan I3, #135 |
| Vaccines | Vaccine schedule and reminders for you and your children. | `/patient/vaccines` | `vaccines` | `/me/vaccines` | #54 |
| Privacy | Ask for a copy of your data and download it for 7 days once it is ready, or ask to be erased; shows exactly what is removed and what stays. In 10 languages. | `/patient/privacy` | `privacy` | `/privacy/export`, `/privacy/erasure`, `/privacy/requests`, `/privacy/requests/{id}/download` | MVP, T7 |

### 2.3 Care companions

Each companion is a daily helper for one condition. Patients start it themselves or a doctor starts it for them. Doctors who have seen the patient can follow along. Each one gives care points for honest, regular use, adds a line to the monthly family summary, and has a mobile screen.

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Steady sugar | Diabetes and BP companion: sugar and BP readings, HbA1c, targets set by the doctor, warning signs, printable log. | `/patient/sugar`, `/patient/sugar/log` | `sugar` | `/me/sugar` | Plan Q, PRs #169–#172 |
| Easy joints | Joint and back pain companion: daily 0–10 pain scale, stiffness and walking, flare plan, exercises, warning signs, printable 30-day diary. | `/patient/joints`, `/patient/joints/diary` | `joints` | `/me/joints` | Plan R, PRs #173–#176 |
| Calm mind | Mood and sleep companion: daily mood, sleep diary, calming exercises, safe-help card. | `/patient/mind`, `/patient/mind/diary` | `mind` | `/me/mind` | Plan P, PRs #165–#168 |
| Breathe easy | Asthma and COPD companion: symptoms, peak flow, inhaler use, printable action plan card. | `/patient/breathe`, `/patient/breathe/card` | `breathe` | `/me/breathe` | Plan O, PRs #161–#164 |
| Quit tobacco | Quit plan with quit date, cravings help, money saved, certificate, share card and a staying-quit check. | `/patient/quit`, `/patient/quit/certificate` | `quit` | `/me/quit` | Plan N, PRs #157–#160 |
| Daily "I'm okay" check-in | Older parents tap once a day; family is told if they don't. Also day-3 check-in after a visit, with an alert to the doctor if worse. | `/patient/check-in`, `/patient/check-in/[id]` | `daily-checkin`, `check-in/[id]` | `/me/check-in` | #52; Plan D4, #117; Plan M1, #153 |
| Falls and home safety | Home safety checklist, fall log and fall-risk reminders for older people. | `/patient/falls` | `falls` | `/me/falls` | Plan M2, #154 |
| Pregnancy | Week-by-week pregnancy companion with check-up, scan, test and vaccine reminders. | `/patient/pregnancy` | `pregnancy` | `/me/pregnancy` | Plan F2, #125 |
| Period tracker | Log periods and see the next expected dates. | `/patient/cycle` | `periods` | `/me/cycle` | Plan F2, #125 |
| Child health | Growth on WHO charts, milestones checklist and vaccines for each child. | `/patient/children` | `child-health` | `/me/children` | Plan F1, #123 |
| Medicines and cabinet | Medicine reminders and streaks, refill requests, home medicine cabinet with expiry alerts, "you may already have this", shareable medicine list, read aloud. | `/patient/medicines`, `/patient/medicines/refill/[id]/print` | `medicines`, `cabinet` | `/me/medicines`, `/me/medicine-cabinet`, `/me/refills` | #52, #106, Plan E3, #121 |
| Procedures and recovery | Get ready for a procedure (fasting and preparation reminders), then daily recovery check-ins and stitch-removal reminders. | `/patient/procedures` | `procedures` | `/me/procedures` | Plan J, PRs #141–#144 |
| Home exercises | Exercise plans from your doctor with steps and "done today". | `/patient/exercises` | `exercises` | `/me/exercises` | Plan L1, #149 |
| Diet plan | Diet plan from your doctor. | `/patient/diet` | `diet` | `/me/diet` | Plan L2, #150 |
| Health programmes | Programmes a doctor enrols you in (for example BP readings) with reminders. | `/patient/programs` | `programs` | `/me/programs` | #106 |
| My care plan | Paid care plan with included visits. **Flag** (care plans). | `/patient/care-plan` | `care-plan` | `/me/care-plan`, `/care-plans` | #72 |
| Wellness reminders | Water, movement and check-up reminders. **Flag** (wellness). | `/patient/reminders` | `wellness` | `/me/wellness` | #73 |
| My lab tests | Lab bookings and results. **Flag** (labs). | `/patient/lab-tests`, `/patient/lab-tests/[id]` | `my-lab-tests` | `/me/lab-bookings` | #73 |
| Leaflets | Leaflets your doctor gave you (English and Hindi), printable. | `/patient/handouts`, `/patient/handouts/[id]` | `handouts`, `handout/[id]` | `/me/handouts` | Plan F3, #126 |
| My events | Camps and classes you signed up for, with certificate. | `/patient/events`, `/patient/events/certificate/[id]` | `my-events`, `event-certificate` | `/me/events` | Plan K, #145–#148 |

### 2.4 Habits and motivation

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Health diary | Quick daily log (symptoms, mood, notes). The doctor sees a summary before the visit. | `/patient/diary` | `diary` | `/me/diary` | Plan D1, #114 |
| Health goals | Set a goal, see weekly progress and a streak. | `/patient/goals` | `goals` | `/me/goals` | Plan D1, #114 |
| Activity (health tracker, phase 1) | Steps, distance, calories and workouts typed by the patient, for themselves or a family member. Charts for 7, 30 or 90 days beside blood pressure, sugar, weight and pulse. Steps and active-minutes goals, care points for an active day. Off until an admin turns on "Health tracker" in Settings → Lab tests and reach; the workout list is a setting too. | `/patient/activity` | `activity` | `/me/activity`, `/me/activity/sessions`, `/me/goals?activity=1` | #202 |
| Phone sync (health tracker, phase 2) | The mobile app reads steps, distance, calories, workouts, heart rate (hourly low, average, high), resting heart rate and sleep from Health Connect or Apple Health; weight, blood pressure and sugar only when the patient turns each on. Read only, when the app opens or on pull to refresh. Disconnect and "Delete synced data" on web and mobile. Off until an admin turns on "Health tracker: phone sync". Needs an app build; store texts in `docs/STORE_HEALTH_DECLARATIONS.md`. | `/patient/activity` | `activity` | `/me/activity/phone`, `/me/activity/sync` | #203 |
| Activity for the doctor (health tracker, phase 3) | Patients turn on a weekly summary for each doctor they have booked, and off at any time. The doctor sees average steps, active minutes and days, resting heart rate, sleep and sugar or BP readings outside the saved targets, on the patient page and in the pre-visit summary, and can set an activity target (optionally only for patients with a care plan, a setting). A gentle note to the patient when their resting heart rate is above their usual. Not monitoring, and the pages say so. | `/patient/activity`, `/doctor/patients/[key]` | `activity`, `doctor-patient` | `/me/activity/doctors`, `/doctors/me/patients/{key}/activity` | #204 |
| Health challenges | Join challenges run by your doctor or clinic. | `/patient/challenges` | `challenges` | `/me/challenges` | Plan I2, #134 |
| Daily tip and weekly quiz | A short health tip each day and a weekly quiz. | `/patient` | Home | `/me/daily-tip`, `/me/tips` | Plan I1, #133 |
| Your week | Sunday summary of what you did this week. | `/patient/week` | `week` | `/me/week` | Plan I4, #136 |
| Care points | Points for real healthy actions; redeem them as a coupon. | `/patient/points` | Shown in companions | `/me/points` | #109 |
| Year in review | A yearly recap of your care. | `/patient/year` | `year` | `/me/year` | #109 |
| Plan certificate | Certificate when you finish a home plan. | `/patient/plan-certificate/[id]` | `plan-certificate` | `/me/plan-certificate/{id}` | Plan L3, #151 |
| Refer and earn | Invite friends and get credit. **Flag** (referrals). | `/patient/refer` | `refer` | `/me/referral` | #72 |

### 2.5 Family and caregivers

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Family | Add family members and book for them. Family health score. | `/patient/family` | `family` | `/patients/me/family`, `/me/family-score` | MVP, #110 |
| Family care | A grown-up child helps a parent: sees doses missed, check-ins and companion lines, only after the parent agrees. | `/patient/caregivers`, `/patient/caring/[id]`, `/patient/caring/[id]/falls` | Web view | `/me/caregivers`, `/me/caring/{id}` | Plan D2, #115 |
| Monthly family summary | A monthly message to family with lines from each companion. Detailed numbers only when the patient switches them on. | — (sent by workers) | — | — | Plans M–R |

### 2.6 Easier to use

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Simple mode | Big buttons, a short menu and larger text for older users. A caregiver can switch it on. | `/patient/account` | Simple home | `/me/simple-mode`, `/me/simple-home` | Plan H1, #129, #132 |
| Read aloud | Reads medicine instructions and visit notes aloud. | Visit and medicine pages | Read-aloud button | — | Plan H2, #130 |
| Works on weak networks | Saves recent data for offline reading and sends queued actions when back online. | All patient pages | Offline store and outbox | — | Plan H3, #131 |
| Language and theme | Choose one of 10 languages, a colour theme and dark mode. The web picker is a compact grid of swatch cards (swatch and name side by side, the chosen one ringed with a check), on the account page and in the header palette menu. | `/patient/account`, `/patient/settings`, header palette menu | `account` | `/me/locale`, `/me/color-theme` | #10, #178, #179, web tidy 0.15.84 |
| Quick add "+" on phone | On a phone-width web page the bottom tab bar is white with a rounded top and a raised round "+" in the middle. It opens a small menu of quick actions: patient (book a visit, add a reading, add a medicine, emergency card), doctor (new walk-in, write prescription, schedule, patients), assistant (new walk-in, schedule), clinic (walk-in, OPD queue, patients, day close). Escape closes it. | Bottom tab bar on `/patient/*`, `/doctor/*`, `/clinic/*` | Raised "+" tab | — | web tidy 0.15.84 |

---

## 3. Doctors

Doctors use the doctor portal at `/doctor`. A doctor can work from their own chambers and several linked clinics; weekly hours cannot overlap across places (#98, #99). Doctor assistants (PAs) see a short menu: day queue, patients, schedule exceptions, account (#92).

### 3.1 The day

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Dashboard and morning brief | Today at a glance: greeting with today's date, today's numbers, the next patient with date and time pills, today's queue, quick action tiles (day queue, write prescription, schedule, patients, messages, sugar care, joint care, analytics); a 7 am "your day" notice. | `/doctor` | `doctor-home` tab | `/doctors/me/morning-brief` | Plan D3, #116, web tidy 0.15.84 |
| Day queue | Today's patients by place; check in, start, complete, no-show; book for a patient; take a break and handle affected visits. Past visits nobody marked are listed under "Did these patients come?" with Attended and Missed. | `/doctor/appointments`, `/doctor/queue` | `doctor-appointments` tab | `/doctors/me/appointments`, `/appointments/{id}/queue`, `/appointments/book-for-patient`, `/me/break` | MVP, #58, #92 |
| Prepare for the day | Pre-visit brief per patient with diary summary and no-show risk. | `/doctor/prep` | `doctor-prep` | `/doctors/me/prep`, `/doctors/me/visit-brief` | #107 |
| Consult workspace | Write the visit note (templates by complaint, voice dictation), prescription, leaflets and voice message. | `/doctor/consult/[id]` | `consult/[id]` | `/appointments/{id}/visit-note`, `/doctors/me/note-templates` | #52, #107, Plan E2 |
| Instant consults | Accept and answer instant chat consults. | `/doctor/instant`, `/doctor/instant/[id]` | `instant` | `/doctors/me/instant-consults`, `/consults/{id}/accept` | #70 |
| Telemedicine | Video visit list and settings. | `/doctor/telemedicine` | Web view | `/appointments/{id}/video/join` | #29, #84 |
| Schedule exceptions | Days off and changed hours. | `/doctor/schedule-exceptions` | `schedule-exceptions` | `/doctors/me/schedule-exceptions` | MVP |
| Slots and no-shows | Free slots for the next 3 days with waitlisted patients and one-tap "Offer slot". | `/doctor/slots` | `slots` | `/doctors/me/open-slots`, `/doctors/me/no-show` | #108 |

### 3.2 Prescriptions and records

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Prescriptions | Fast, signed prescriptions on letterhead: medicine search, favourites, templates, repeat last, safety checks, patient's language, FHIR export, reports. | `/doctor/prescriptions`, `/doctor/prescriptions/reports` | `prescriptions` | `/prescriptions`, `/doctors/me/rx-sample`, `/doctors/me/prescription-report` | #100–#104 |
| Medical certificates | Issue verifiable medical certificates. | `/doctor/consult/[id]` | — | `/doctors/me/certificates` | #105 |
| Refill requests | Approve or decline patients' refill requests. | `/doctor/refills` | Web view | `/doctors/me/refills` | #83 |
| Reports to look at | Reports patients asked about; reply in plain words. | `/doctor/report-reviews` | `report-reviews`, `doctor-reports` | `/doctors/me/report-reviews` | Plan E1, #119 |
| Second opinions | Review paid second-opinion requests. | `/doctor/opinions`, `/doctor/opinions/[id]` | `doctor-opinions`, `doctor-opinion` | `/doctors/me/opinions` | #110, #208 |
| My patients | Patient book with private notes, tags, progress view, child growth, and messages to a tagged group. Patient files open only after a real visit. | `/doctor/patients`, `/doctor/patients/[key]` | `doctor-patients`, `doctor-patient` (growth and group messages open as web pages) | `/doctors/me/patients`, `/doctors/me/patients/{key}`, `/doctors/me/patients/{key}/progress`, `/doctors/me/patient-tracking` | #91, Plan D3, Plan E2 |
| Certificates | Sick-leave and fitness certificates written from a visit, as a signed PDF with a QR code. Every certificate issued, with withdraw. | `/doctor/consult/[id]` | `certificates`, `visit-certificate` | `/doctors/me/certificates` | #208 |
| Messages and quick replies | Message patients; saved quick replies with name fill-in; voice messages. | `/doctor/messages`, `/doctor/quick-replies` | `doctor-messages` tab, `quick-replies` | `/me/messages`, `/doctors/me/quick-replies` | #54, Plan D3, Plan G3 |
| Recall list | Patients due back; send a recall campaign. | `/doctor/recall` | `recall` | `/doctors/me/recall` | #105, #108 |
| Referrals | Refer a patient to another doctor. | `/doctor/referrals` | `referrals` | `/doctors/me/referrals` | #107 |

### 3.3 Care programmes for patients

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Sugar and BP | Start Steady sugar for a patient, set targets, see readings, note calls. | `/doctor/sugar-care` | `sugar-care` | `/doctors/me/sugar` | Plan Q2, #170 |
| Joints and back | Start Easy joints, set a review date, note calls. | `/doctor/joint-care` | `joint-care` | `/doctors/me/joints` | Plan R2, #174 |
| Mood and sleep | Follow Calm mind patients. | `/doctor/mood-sleep` | `mood-sleep` | `/doctors/me/mind` | Plan P2, #166 |
| Breathing patients | Follow Breathe easy patients. | `/doctor/breathing` | `breathing-patients` | `/doctors/me/breathing` | Plan O2, #162 |
| Trying to quit | Follow Quit tobacco patients. | `/doctor/quit-support` | `quit-support` | `/doctors/me/quit-support` | Plan N2, #158 |
| Older patients | Check-ins and falls for older patients at home. | `/doctor/older-patients` | `older-patients` | `/doctors/me/older-patients` | Plan M3, #155 |
| Procedures | Procedure calendar, preparation and recovery tracking, outcomes. | `/doctor/procedures` | `doctor-procedures` | `/doctors/me/procedures` | Plan J3, #143 |
| Home exercises and diet plans | Build exercise and diet plans for patients. | `/doctor/exercises`, `/doctor/diet` | `doctor-home-plans` | `/doctors/me/exercises`, `/doctors/me/diet` | Plan L, #149–#152 |
| Health programmes | Enrol patients in reading programmes. | `/doctor/programs` | `programs` | `/doctors/me/programs` | #106 |
| Patient leaflets | Leaflet library (English and Hindi) and your own leaflets; attach to visits. | `/doctor/handouts` | Web view | `/doctors/me/handouts`, `/doctors/me/visit-handouts` | Plan F3, #126 |
| Camps and classes | Run health camps and classes: QR check-in, walk-ins, readings, results and follow-up. | `/doctor/events`, `/doctor/events/[id]/desk`, `/doctor/events/[id]/results` | `host-events`, `camp-desk`, `event-results` | `/doctors/me/events` | Plan K, #145–#148 |
| Health tips and challenges | Write tips for your patients and run challenges. | `/doctor/tips`, `/doctor/challenges` | Web view | `/me/tips`, `/me/run-challenges` | Plan I1–I2, #133–#134 |
| Announcements | Notices to your patients. | `/doctor/announcements` | Web view | `/me/announcements` | #54 |

### 3.4 Practice and growth

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Analytics, insights, your week | Visits, revenue and trends; CSV download; weekly digest. | `/doctor/analytics`, `/doctor/insights`, `/doctor/week` | Web view (analytics, insights), `week` | `/doctors/me/analytics`, `/doctors/me/week` | MVP, #53, #107 |
| Patient outcomes | How patients are doing after visits (day-3 check-ins). | `/doctor/outcomes` | `outcomes` | `/doctors/me/outcomes` | Plan D4, #117 |
| Year in review | Your year in numbers. | `/doctor/year` | `year` | `/me/year` | #109 |
| Earnings and payouts | Earnings by date range; payout account. | `/doctor/earnings` | Web view | `/me/earnings/export`, `/me/payouts`, `/me/payout-account` | #53, #83 |
| Reviews, feedback, thank-you notes | Patient reviews (reply, report), visit feedback and thank-you notes. | `/doctor/reviews`, `/doctor/feedback`, `/doctor/thank-you-notes` | `manage-reviews`, `thank-you-notes`, feedback in web view | `/reviews`, `/me/feedback-inbox/{id}`, `/doctors/me/thank-you-notes` | #25, #53, Plan D4 |
| Open questions and articles | Answer Health Q&A questions and write articles. | `/doctor/questions`, `/doctor/articles` | — | `/doctors/me/questions`, `/doctors/me/articles` | #71 |
| Clinic associations | Link to clinics; accept invites; set hours per clinic. | `/doctor/associations` | Web view | `/doctors/me/associations` | MVP, #40, #98 |
| Share and QR, booking widget | Share your page; embed booking on your site. | `/doctor/share`, `/doctor/booking-widget` | Web view (share) | `/me/embed` | #73 |
| Sponsored listing | Pay to appear higher in search. **Flag** (reach). | `/doctor/reach` | — | `/me/reach` | #73 |
| Assistants | Invite a PA or assistant who works for you only. | `/doctor/assistants` | — | `/doctors/me/assistants`, `/assistant-invitations/accept` | #92 |
| Account and settings | Profile, hours (calendar view), fees, visit policy, signature, letterhead. Profile strength nudges. | `/doctor/account`, `/doctor/settings` | Web view | `/doctors/me/*`, `/me/weekly-hours`, `/me/visit-policy` | MVP, #83, #86 |
| Subscription | Plans and entitlements. | `/doctor/subscription` | Web view | `/doctors/me/subscription` | MVP |
| API keys, OAuth apps, webhooks | Connect your own software. | `/doctor/api-keys`, `/doctor/oauth-clients`, `/doctor/webhooks` | Web view | `/doctors/me/api-keys`, `/doctors/me/oauth-clients`, `/doctors/me/webhooks` | MVP |

---

## 4. Clinics (owners and staff)

Clinic owners and staff use `/clinic`. Staff see only the items the owner allows; items marked "Owner" are for owners only.

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Dashboard | Greeting with today's date, today's numbers, the next patient with date and time pills, today's queue, quick action tiles (front desk, OPD queue, patients, day close, doctors and staff for owners, reports), branches and to-dos; onboarding checklist. | `/clinic` | Home | `/clinics/me/*` | MVP, #36, web tidy 0.15.84 |
| Front desk | Check-in, walk-ins, payments at the desk, no-show risk badges. | `/clinic/front-desk` | `front-desk` tab | `/clinics/me/front-desk`, `/appointments/walk-ins` | #53, #108 |
| OPD queue | Queue across doctors and branches; running late. | `/clinic/appointments` | `clinic-queue` tab | `/clinics/me/appointments`, `/clinics/me/running-late` | MVP |
| OPD counters | Token counters for the waiting room. Owner. | `/clinic/opd-counters` | Web view | `/clinics/me/opd-counters` | MVP |
| Patients | Patient list and files (after a visit). | `/clinic/patients`, `/clinic/patients/[key]` | `clinic-patients` | `/clinics/me/registry`, `/clinics/me/patients/{key}/vitals` | #53, #91 |
| Today's summary and feedback | Owner summaries and patient feedback. Owner. | `/clinic/insights`, `/clinic/feedback` | Web view | `/clinics/me/analytics` | #53 |
| Prescriptions | Prescriptions written at the clinic, with reports. Owner. | `/clinic/prescriptions` | — | `/clinics/me/prescriptions` | #104 |
| Recall list | Patients due back; recall campaigns. Owner. | `/clinic/recall` | `recall` | `/clinics/me/recall` | #105, #108 |
| Care programmes | Clinic views of procedures, home plans, older patients, quit, breathing, mind and sleep, sugar and BP, joints and back. Camp templates for each. Owner. | `/clinic/procedures`, `/clinic/home-plans`, `/clinic/older-patients`, `/clinic/quit-support`, `/clinic/breathing`, `/clinic/mood-sleep`, `/clinic/sugar-care`, `/clinic/joint-care` | `clinic-procedures`, `clinic-home-plans`, `clinic-older-patients`, `clinic-quit-support`, `clinic-breathing`, `clinic-mind`, `clinic-sugar`, `clinic-joints` | `/clinics/me/procedures`, `/clinics/me/home-plans`, `/clinics/me/older-patients`, `/clinics/me/quit-support`, `/clinics/me/breathing`, `/clinics/me/mind`, `/clinics/me/sugar`, `/clinics/me/joints` | Plans J–R |
| Camps and classes | Run camps with a check-in desk and results. Owner. | `/clinic/events`, `/clinic/events/[id]/desk`, `/clinic/events/[id]/results` | `host-events`, `camp-desk` | `/clinics/me/events` | Plan K, #145–#148 |
| Slots and no-shows | Free slots and waitlist offers. Owner. | `/clinic/slots` | `slots` | `/clinics/me/open-slots`, `/clinics/me/no-show` | #108 |
| Roster and attendance | Staff roster; attendance against the roster. | `/clinic/roster`, `/clinic/attendance` | `roster`, `attendance` | `/clinics/me/roster`, `/clinics/me/attendance` | #54, #111 |
| Day close | Daily cash closing. | `/clinic/day-close` | Web view | `/clinics/me/day-close` | #111 |
| Inventory | Stock log, reorder list, low-stock and run-out alerts. Owner. | `/clinic/inventory` | `reorder` | `/clinics/me/inventory` | #53, #108 |
| Lab orders | Lab orders from the clinic. Owner. | `/clinic/lab-orders` | `lab-orders`, `lab-order/[id]` | `/clinics/me/lab-orders` | #52 |
| Lab test bookings | For clinics that are partner labs: bookings and the test catalogue. **Flag** (labs, lab staff only). | `/clinic/lab-tests`, `/clinic/lab-tests/catalogue` | — | `/clinics/me/lab` | #73 |
| Announcements, tips, challenges | Notices, health tips and challenges for clinic patients. Owner. | `/clinic/announcements`, `/clinic/tips`, `/clinic/challenges` | Web view | `/me/announcements`, `/me/tips`, `/me/run-challenges` | #54, Plan I1–I2 |
| Analytics and year in review | Clinic analytics (CSV) and yearly recap. | `/clinic/analytics`, `/clinic/year` | Web view, `year` | `/clinics/me/analytics`, `/clinics/me/year` | MVP, #109 |
| Reviews | Clinic reviews; review requests and seasonal campaign templates. Owner. | `/clinic/reviews` | `manage-reviews` | `/reviews` | #25, #111 |
| Doctor associations | Invite doctors, set a linked doctor's weekly hours. | `/clinic/associations`, `/clinic/associations/[id]/hours` | Web view | `/clinics/me/associations` | MVP, #40, #87 |
| Staff | Invite staff and set permissions (for example `queue:manage`). | `/clinic/staff` | Web view | `/clinics/me/staff` | MVP |
| Telemedicine | Video visits at the clinic. | `/clinic/telemedicine` | Web view | `/appointments/{id}/video/join` | #29 |
| Share, QR and booking widget | Share the clinic page; embed booking. Owner. | `/clinic/share`, `/clinic/booking-widget` | Web view (share) | `/clinics/me/branding` | #73 |
| Settings and payouts | Profile, branches, letterhead, visit policy, accepted insurers, payout account. Owner. | `/clinic/account`, `/clinic/settings`, `/clinic/payouts` | Web view | `/clinics/me/branches`, `/clinics/me/payout-account` | MVP, #83 |
| Subscription, API keys, OAuth apps, webhooks | Plan and integrations. | `/clinic/subscription`, `/clinic/api-keys`, `/clinic/oauth-clients`, `/clinic/webhooks` | Web view | `/clinics/me/subscription`, `/clinics/me/api-keys` | MVP |

## 5. Labs

There is no separate lab portal. Partner labs are clinics whose staff are marked as lab staff. When labs are switched on, they see **Lab test bookings** in the clinic portal (see above). Patients book tests from `/lab-tests`. Super Admins manage partner labs at `/admin/labs`. **Flag** (labs). From #73, #83.

---

## 6. Admin and CMS

Super Admins use `/admin`.

| Feature | What it does | Web | Mobile | API | From |
| --- | --- | --- | --- | --- | --- |
| Overview and analytics | Platform numbers, detailed analytics report, weekly digest and alerts by email. | `/admin`, `/admin/analytics` | `admin-home` tab, analytics in web view | `/admin/overview`, `/admin/analytics` | MVP, #82, #83 |
| Doctors, clinics, users | Manage profiles, roles and accounts; "Log in as" any user with a banner. | `/admin/doctors`, `/admin/clinics`, `/admin/users` | Web view | `/admin/doctors`, `/admin/clinics`, `/admin/users` | #19, #79, #90 |
| Verifications | Approve, reject or suspend doctors and clinics; bulk verification. | `/admin/verifications` | Web view | `/admin/verifications/*` | MVP, #36 |
| Privacy requests | Requests for a data copy or an erasure, oldest first; open for more than 7 days stands out, and Super Admins get a notice. Prepare a copy without seeing it, erase after typing ERASE, or decline with a reason that the person reads on their privacy page (they get a notice without the reason, and can ask again). Erasing is refused, with the reason, for yourself, Super Admins, doctors, clinic teams, approved partners and people with open visits, bookings, plans or refunds. Nothing is erased automatically. | `/admin/privacy-requests` | Web view | `/admin/privacy-requests`, `/admin/privacy-requests/{id}` | T7, after T7 |
| Reviews, tickets, audit log | Moderate reviews, answer support tickets, read the audit log. | `/admin/reviews`, `/admin/tickets`, `/admin/support-tickets`, `/admin/audit`, `/admin/audit-log` | Web view | `/admin/reviews`, `/admin/support-tickets`, `/admin/audit-logs` | MVP |
| Appointments, payments, payouts | Oversight of bookings and payments; provider payouts. | `/admin/appointments`, `/admin/payments`, `/admin/payouts` | Web view | `/admin/appointments`, `/admin/payments`, `/admin/payouts` | MVP, #83 |
| Instant consults, care plans, coupons | Manage instant consults (price search by speciality or problem), care plans and coupons. | `/admin/consults`, `/admin/care-plans`, `/admin/coupons` | — | `/admin/consults`, `/admin/care-plans`, `/admin/coupons` | #70, #72 |
| Partner labs and sponsored listings | Manage labs and reach packages and campaigns. | `/admin/labs`, `/admin/reach` | — | `/admin/labs`, `/admin/reach-packages` | #73 |
| Admin search (Ctrl+K) | One search box on every admin page: pages, tabs and sections inside them, every single setting, and doctors, clinics, users, problems, prices, website pages, articles, coupons and support tickets. Opens the exact place. | All `/admin/*` pages | — | `/admin/search` | #194 |
| Plans and subscriptions | Subscription plans for doctors and clinics; grant plans. | `/admin/plans`, `/admin/subscriptions` | Web view | `/admin/plans`, `/admin/subscriptions` | MVP |
| Health content | Problems and body areas, tips and quizzes, health alerts, patient engagement settings. | `/admin/health-concerns`, `/admin/tips`, `/admin/health-alerts`, `/admin/engagement` | — | `/admin/health-concerns`, `/admin/tips`, `/admin/health-alerts`, `/admin/engagement` | #69, Plan I |
| Test guide | Add a test, edit any text, hide a page, go back to the built-in text, and record which doctor reviewed a page. Changing the text ends the review. | `/admin/test-guide`, `/admin/test-guide/new`, `/admin/test-guide/[slug]` | — | `/admin/test-guide` | Test guide |
| Q&A, articles, newsletter | Moderate questions, write and publish articles, send newsletters. | `/admin/questions`, `/admin/articles`, `/admin/newsletter` | — | `/admin/questions`, `/admin/articles`, `/admin/newsletter` | #71 |
| CMS | Page builder with sections, media library, shared blocks, A/B tests, section insights, front page and landing templates. The home hero has a moving photo layout (built-in clinic scene, or your own photo and video) with up to 5 moving medical icons beside the text (12 to choose from, or your own pictures), and the builder offers the photo look for older home pages in one click. | `/admin/cms`, `/admin/cms/frontpage`, `/cms-builder/[slug]`, `/cms-preview/[slug]`, `/admin/landing-preview/[key]` | Web view | `/admin/cms/*` | #42–#45, #76 |
| SEO | SEO, AEO and GEO settings, SEO pages, sitemap, llms.txt. | `/admin/seo` | — | `/admin/seo/health`, `/admin/seo-pages` | #82 |
| Reference data | Specialities, states, councils, qualifications, departments, languages. | `/admin/specialities`, `/admin/states`, `/admin/councils`, `/admin/qualifications`, `/admin/departments`, `/admin/languages` | — | `/admin/specialities` and siblings | MVP |
| Messaging | WhatsApp settings and templates, SMS DLT templates, notification templates. | `/admin/whatsapp`, `/admin/dlt`, `/admin/templates` | — | `/admin/dlt/templates`, `/admin/notification-templates` | MVP, #54 |
| Jobs | Background job queues; retry failed jobs. | `/admin/jobs` | Web view | `/admin/jobs` | MVP |
| Errors and alerts | Counts errors from the website, browsers and background jobs without personal details; shows whether each part is running; tells Super Admins (notice, email, WhatsApp) when errors rise, payments fail or a part stops. Test alert button. Settings > Alerts. | `/admin/errors` | – | `/admin/errors` | #206 |
| Backups | Daily database and file backups, one before every update, a weekly test restore, and a notice when one is missing. Restore and going back a version are done on the server (`docs/BACKUPS.md`). | `/admin/backups` | – | `/admin/backups` | #205 |
| Settings | Branding, payments, email, SMS and WhatsApp, storage (S3), OpenAI, analytics (Google Analytics, Meta Pixel), feature switches, app download link. Razorpay, Resend, Twilio and DLT keys saved here are used when the server has no complete set of its own; each page says whether the server's keys, the saved ones or none are in use. | `/admin/settings` | Web view | `/admin/settings/{category}` | #18, #23, #57, #65, #81, after T7 |
| Demo data and sandbox | Load demo data; create a disposable partner sandbox. | `/admin/demo-data`, `/admin/sandbox` | — | `/admin/demo-data`, `/admin/sandbox/tenants` | #37, MVP |
| Medical tourism: patient requests | A patient asks for help with treatment away from home (treatment, city, dates, travellers, language, country, contact), follows the status, next step and timeline, edits, pauses or cancels. Up to 3 open requests. Tells the patient that DoctorX coordinates and is not an emergency service. **Flag** (medical tourism, off by default: pages and APIs answer not found). | `/patient/medical-tourism`, `/patient/medical-tourism/new`, `/patient/medical-tourism/[id]`, `/patient/medical-tourism/[id]/edit` | "More" > Travel for care (`/trips`, `/trip/[id]`: status, next step, timeline, pause, cancel). A new request and edits open the web page inside the app | `/api/v1/tourism/cases` | T0, T1, T6 |
| Medical tourism: helpers | The patient invites up to 5 people, by Indian mobile number or by a one-time link (7 days, only its hash is stored). Helpers see the travel plan; health details only if the patient allows it. **Flag** (medical tourism). | `/patient/medical-tourism/[id]`, `/invite/trip` | Invitations and helped trips on `/trips`; inviting opens the web page inside the app | `/api/v1/tourism/invite-links`, `/api/v1/tourism/cases/[id]/members` | T0, T1, T6 |
| Medical tourism: coordinator desk | Tourism coordinators (a role a Super Admin gives) work on the cases assigned to them; Super Admins see and assign all. Queue with counts and search, status moves, next step and due date, urgent mark, staff notes, full timeline and the state of record sharing (with whom, how many records, until when; never which). Notices in the app and as push. **Flag** (medical tourism). | `/coordinator`, `/coordinator/tourism`, `/coordinator/tourism/[id]`, `/admin/users` (role), `/admin/settings` (switch) | Opens the web desk inside the app ("More" > Trip cases) | `/api/v1/tourism/desk/cases` | T1, T2, T6 |
| Medical tourism: record sharing | The patient shares chosen records of their own with one verified doctor, or all verified doctors of one clinic, for a purpose and until a date (30, 60, 90 or 180 days), after reading a versioned consent text. Only the listed files open; sharing gives no visit, chat, notes or prescription access. The patient sees each opening on the timeline and can stop at any time. Up to 10 running at a time. **Flag** (medical tourism); turning it off closes the files, but patients can still see and stop their sharing on the health record page. | `/patient/medical-tourism/[id]`, `/patient/health` | `/trip/[id]`, `/trips`, `/health` (see and stop sharing); sharing more opens the web page inside the app | `/api/v1/tourism/cases/[id]/consents`, `/api/v1/tourism/my-consents` | T2, T6 |
| Medical tourism: records for doctors | Doctors see the records patients share with them now, by name or through a clinic they work in, and open the files. The menu item shows only while something is shared. Notice in the app and as push to the named doctor, or to the doctors of a clinic with up to 5. Not a consultation, no duty to reply. **Flag** (medical tourism). | `/doctor/shared-records` | `/shared-records` | `/api/v1/tourism/shared-with-me` | T2, T6 |
| Medical tourism: requests to providers | A coordinator writes a request to one verified doctor, clinic or partner lab (up to 8 open per case). The patient reads the exact text and sends it, or not; before that the provider gets nothing. The patient sees every request, answers questions, compares estimates side by side and chooses one doctor or clinic and one lab, or declines. Choosing books, confirms and charges nothing. Requests can be taken back at any time and close with the case. Notices in the app and as push. **Flag** (medical tourism). | `/coordinator/tourism/[id]`, `/patient/medical-tourism/[id]` | `/trip/[id]` | `/api/v1/tourism/cases/[id]/requests`, `/api/v1/tourism/requests/[id]/approval`, `/api/v1/tourism/requests/[id]/decision` | T3, T6 |
| Medical tourism: estimates from doctors, clinics and labs | The asked doctor, or the owner and staff with the queue permission of the asked clinic or lab, see the text the patient sent (no name, contact details, case or other providers) for up to 90 days. They answer with an estimate (service, price range, included, not included, earliest date, stay, valid until, note), ask up to 5 questions, change or take back the estimate until the patient chooses, or decline. The menu item shows only while there is a request. No duty to reply. **Flag** (medical tourism). | `/doctor/travel-requests`, `/clinic/travel-requests` | `/travel-requests` | `/api/v1/tourism/provider-requests` | T3, T6 |
| Medical tourism: bookings on a trip | After choosing, the patient books on the normal booking or lab test page and adds their own upcoming booking to the trip. Patient, coordinator and helpers with full access see provider, time and the booking's status as it is now; removing it from the trip does not cancel it. **Flag** (medical tourism). | `/patient/medical-tourism/[id]`, `/coordinator/tourism/[id]` | `/trip/[id]`, booking on `/book/[slug]` and `/lab-tests` | `/api/v1/tourism/requests/[id]/bookings`, `/api/v1/tourism/booking-links/[id]` | T3, T6 |
| Medical tourism: travel partners | Travel agents, hotels, transport, local helpers and interpreters apply with one business: contact, cities, languages, description and up to 6 proof documents (PDF, JPG or PNG, 5 MB each; private, not virus-scanned). A Super Admin approves, refuses with a reason, suspends or reinstates; the partner role follows. Which kinds can apply is a setting. Linked from the travel for care page. **Flag** (medical tourism). | `/partner`, `/partner/tourism/business`, `/admin/travel-partners`, `/admin/settings` | Opens the web page inside the app ("More" > My business) | `/api/v1/tourism/partner`, `/api/v1/tourism/review/partners` | T4, T6 |
| Medical tourism: public page for travel partners | What hotels, transport, travel agents, local helpers and interpreters get, who can apply now (the types that are on in Settings), the steps, and sign-up or sign-in that continues to the application. Linked in the footer; a signed-out visit to the business page lands here; admins copy the link in Travel partners. Exists only while medical tourism is on. | `/for-travel-partners` | — | — | Medical tourism |
| Medical tourism: travel requests and quotes | A coordinator writes a request to an approved partner found by kind, city and language (up to 10 open per trip). The patient reads the exact text (service, city, dates, travellers, language, message, accessibility needs only if ticked) and sends it, or not. The partner asks questions, sends a quote (total, dates, included, cancellation terms, valid until) or declines, and after being chosen confirms with a booking reference and updates progress. The patient compares, chooses and may share a phone number with the chosen partner. Partners never see the treatment, records, doctors, hospital, name or other quotes. Paid directly to the partner. A partner loses sight of a request 14 days after the last travel day. Notices in the app and as push. **Flag** (medical tourism). | `/coordinator/tourism/[id]`, `/patient/medical-tourism/[id]`, `/partner/tourism` | `/partner-requests`, `/trip/[id]` | `/api/v1/tourism/cases/[id]/partner-requests`, `/api/v1/tourism/partner-requests/[id]/approval`, `/api/v1/tourism/partner/requests` | T4, T6 |
| Medical tourism: trip plan | One plan per trip with travel, stay, transport, appointments and helpers, each time in the time zone of its place, grouped by day, with a gentle mark for overlaps. The patient and the coordinator edit it; helpers read it. Bookings on the trip appear live and read only; helpers without health access see them as "Appointment" with the time only. Print view. Partners never see it. **Flag** (medical tourism). | `/patient/medical-tourism/[id]`, `/patient/medical-tourism/[id]/plan`, `/coordinator/tourism/[id]`, `/coordinator/tourism/[id]/plan` | `/trip/[id]`, `/trip-plan` (read; changes open the web page inside the app) | `/api/v1/tourism/cases/[id]/itinerary` | T4, T6 |
| Medical tourism: coordination fee | A fee for DoctorX's own coordination work, asked only after a Super Admin fills in the amount, GST rate and three refund percentages. Paying is the patient's choice and holds nothing up. The patient reads price, GST and refund rules (versioned text) and agrees; those terms stay fixed on what was paid. Receipt as a GST invoice. When the patient cancels, the agreed share is sent back automatically; when staff cancel, all of it; after a finished trip, nothing. A payment that arrives too late is refunded in full. Coordinators see paid or not; helpers see nothing. Totals and failed refunds on the admin payments page. Refunds work with the switch off. **Flag** (medical tourism). | `/patient/medical-tourism/[id]`, `/coordinator/tourism/[id]`, `/admin/payments`, `/admin/settings` | Trip screen | `POST /tourism/cases/{id}/fee`, `/admin/tourism-fees` | Medical tourism T5 |
| Medical tourism: notices and reminders | Patient, helpers, coordinator, providers and partners hear in the inbox and as push (if push is on for them) when something waits or changes. Reminders come from the engagement sweep between 8 am and 9 pm India time: an answer that waits for the patient (after 1 day) or for a provider or partner (after 2 days, once a day per person), a next step that is due, a trip that starts within 3 days, entries of the trip plan in the next 24 hours, a changed plan (at most one notice in 3 hours) or booking, and one check-in 2 to 10 days after the trip. Texts never name a treatment, doctor, hospital, partner or patient. No email, SMS or WhatsApp. **Flag** (medical tourism). | `/notifications` | Inbox and push; taps open the screens above | `/api/v1/notifications` | T6 |
| Medical tourism: report and pilot controls | Super Admins see how medical travel goes (new, open and cancelled trips, waiting times, answers from doctors, clinics and partners, bookings, fee, sharing), trips that need attention, and a list of what is ready, worked out from the system. Counts and case numbers only; no rate or middle value from fewer than 5. Two settings limit new requests: cities open for them and the most open trips at a time (both blank: no limit). Trips that exist carry on. The report also opens while medical tourism is off, to check what is ready first. | `/admin/travel-report`, `/admin/settings?section=labs` | A new request opens the web page inside the app, with the same limits | `/api/v1/admin/tourism-report` | T7 |

---

## 7. Mobile app

The Expo app (`apps/mobile`) uses the same API and the same account as the web. It has bottom tabs per role and a "More" menu.

| Role | Tabs | Native screens (highlights) | Opens the web page inside the app |
| --- | --- | --- | --- |
| Patient | Home, Appointments, Search, Inbox, More | All care companions, diary, goals, emergency card, medicines and cabinet, child health, pregnancy, periods, procedures, exercises, diet, events, programmes, referrals, year, ABHA, lab tests, care plan, wellness, privacy | Family care, health timeline, insurance, symptom check, checkup packages |
| Doctor | Home, Day queue, Messages, More | Prescriptions, schedule exceptions, reviews, thank-you notes, outcomes, procedures, home plans, older patients, quit, breathing, mood and sleep, sugar, joints, camps, quick replies, reports, programmes, referrals, recall, slots, year | Patients, leaflets, tips, challenges, earnings, refills, feedback, insights, analytics, announcements, settings, associations, video visits, subscription, API keys, webhooks, OAuth apps |
| Clinic | Home, OPD queue, Front desk, More | Patients, roster, attendance, recall, care programmes, camps, slots, reorder, lab orders, reviews, year | Day close, feedback, inventory, payouts, insights, analytics, announcements, settings, staff, OPD counters, subscription, integrations |
| Admin | Home, More | Admin home summary | Verifications, people, bookings, payments, tickets, reviews, analytics, payouts, plans, CMS, jobs, settings, audit log |

Mobile-only: push notifications, offline store and outbox (Plan H3), in-app video, colour theme picker (#179).

Web only (no mobile screen or web view): second opinions, care points page, health Q&A, articles, newsletter, sponsored listing, assistants, most admin content tools.

---

## 8. Integrations

| Integration | What it does | Where |
| --- | --- | --- |
| Razorpay payments | Online payment for visits, consults, plans and lab tests; refunds; signed webhooks. | `/payments/*`, `docs/PAYMENTS.md` |
| Provider payouts | Payout accounts and payout runs for doctors and clinics. | `/me/payouts`, `/admin/payouts` (#83) |
| WhatsApp | Notices over WhatsApp and a WhatsApp booking bot. | `/notifications/whatsapp/inbound`, `/admin/whatsapp` (#54, #83) |
| SMS and OTP | OTP sign-in and text notices through DLT-registered templates. SMS texts keep the old name "Docbook" until an admin sets "Name used in SMS texts" (`sms.brand_name`), after the operator approves the new wording. Login codes are limited to 10 per 15 minutes per address. | `/auth/otp/request`, `/admin/dlt` (`docs/DLT.md`) |
| Email | Transactional email, digests and newsletters, with retry. | Workers `email-retry` |
| Push notifications | Mobile push for reminders and messages. | `/devices` |
| ABDM / ABHA | ABHA linking, care contexts, consents and inbound callbacks. | `/patients/me/abha`, `/abdm/callbacks/{kind}` (`docs/ABDM.md`) |
| Telemedicine | Video visits with Twilio. | `/appointments/{id}/video/join` (`docs/TELEMEDICINE.md`) |
| AI assistant | Booking assistant; optional OpenAI key in admin settings. | `/assistant/booking` (`docs/ASSISTANT.md`) |
| File storage | S3 bucket and folders for reports and prescriptions. | Admin settings (#57, `docs/STORAGE.md`) |
| Analytics tags | Google Analytics and Meta Pixel IDs set in admin. | Admin settings (#81) |
| Partner API | API keys, OAuth client credentials, signed outbound webhooks, OpenAPI docs at `/api-docs`. | `docs/INTEGRATIONS.md`, [API.md](API.md) |
| E-invoice | E-invoice data on invoices. | `/invoices/{id}/einvoice` (`docs/INVOICES.md`) |
| Pincode autofill | Fills city and state from an Indian pincode. | Address forms (#5) |

---

## 9. Background jobs

The workers run four queues: hold expiry (frees unconfirmed slot holds), email retry, outbound webhook delivery and the engagement sweep. A failed-job alert tells admins when jobs keep failing (#37).

The engagement sweep runs every 5 minutes. Each step sends at most once per event, and one failing step does not stop the others. Steps (`packages/business-logic/src/engagement/sweep.ts`):

| Step | What it sends |
| --- | --- |
| appointments, followUps, visits | Visit reminders, follow-up reminders and visit nudges |
| medicines, cabinetExpiry, caregiverDoses | Dose reminders; home medicines expiring within 30 days; daily missed-dose note to caregivers |
| doctorMorning, doctorWeekly | Doctor's 7 am "your day" notice; weekly practice digest |
| lowStock, inventory | Clinic stock at the reorder point or running out within 10 days |
| feedback | Ask patients to rate a finished visit |
| ownerSummaries | Clinic owner summaries |
| vaccines, pregnancy | Vaccine reminders; pregnancy check-up, scan, test and vaccine windows |
| newsletter, wellness, reachReports | Monthly patient digest and newsletter sends; water, movement and check-up reminders; monthly sponsored-listing report |
| profileNudges, adminDigest, backupAlerts, oldErrors | Thursday "finish your profile" nudge below 80 %; Monday admin digest and alerts |
| referrals, noShowGuard | Referral nudges; confirm-or-cancel request for high-risk visits 2–6 hours before |
| carePoints, yearInReview, secondOpinions | Award care points; send yearly recaps once; close expired second opinions |
| programs, moments, weekSummaries, checkReminders | Programme reading reminders after 9 am; birthdays and "one year with Dr X"; Sunday 6 pm "Your week"; "time to check again" |
| procedureReminders, recoveryReminders, eventReminders, homePlans | Procedure preparation; recovery check-ins and stitch removal; camp reminders (evening before, 2 hours before); quiet home plans and "well done" |
| checkins, fallRisk, familySummaries | Daily "I'm okay" check-in alerts to family; fall-risk reminders; monthly family summary |
| quitNotes, breatheNotes, mindNotes, sugarNotes, jointNotes | Companion notes and family alerts for Quit, Breathe, Calm mind, Steady sugar and Easy joints (family alerts at most once a day) |

---

## 10. Privacy and safety rules built in

- **Roles come from the server.** A role sent by the browser or app is refused.
- **Doctor access after a real visit.** A doctor sees a patient's file and companion diaries only after a confirmed, checked-in, in-consultation or completed visit, not a cancelled or expired booking (#91, #177).
- **Consent for family sharing.** A caregiver sees a parent's data only after the parent agrees. Detailed numbers in the monthly family summary appear only when the patient turns them on (Plan D2, Plans M–R).
- **Patients stay in control of plans.** A doctor cannot restart a companion plan the patient paused or ended (#177).
- **Care points honesty.** Points come only from real actions: sugar readings count only when logged on the day or the day after, HbA1c only within 30 days of the test, future-dated readings are refused, and each recap or reward is given once (#109, #177).
- **Rate limits.** 120 requests a minute per IP on the API, 600 per API key, tighter limits on sign-in, OTP (10 codes per 15 minutes per address) and public forms (#36, #177).
- **Cross-site guard and secure sessions.** Cross-site write requests are blocked; in-app pages use an HttpOnly session (#36, #63).
- **Not a diagnosis.** Symptom check, health checks and companion warnings say so and point to a doctor when signs are worrying.
- **Data rights.** Patients can get a copy of their data or ask for deletion (`/patient/privacy`). A Super Admin handles each request; see `docs/SECURITY_AND_PRIVACY.md` for what erasing removes and keeps.
- **Verified providers.** Doctors and clinics appear in search only after admin verification.
- **Audit log.** Sensitive admin and account actions are logged (`/admin/audit-log`).

---

## Keeping this file current

- Update FEATURES.md in the same PR as any feature change: add, change or remove the row, with the web path, mobile screen, main API path and the plan or PR.
- Only list paths that exist under `apps/web/src/app`. Mark features behind an admin switch with **Flag**.
- When an endpoint changes, also run `pnpm -s api:catalog` (see [API.md](API.md)).
- Update the versions at the top when the web or mobile version changes.
