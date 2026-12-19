# Competitor feature audit: docindia.org → Docbook plan

Reviewed 19 December 2026. The review covered 19 public pages of https://www.docindia.org, read while signed out:
- home, how it works, about, for doctors, plans
- symptom finder, a doctor profile, a city hub, all specialities, all cities, procedures
- Q&A list, ask a question, chat support, health blog, write for us, FAQ
- patient sign-up and doctor sign-up

Signed-in screens were not seen, so their doctor dashboard and patient account are judged only from what the marketing pages say.

The aim is to learn which **features** patients and doctors value. Their text, data, names and look are not to be copied.

## 1. What they offer

| Area | Feature on docindia.org | Docbook today |
|---|---|---|
| Discovery | Search by speciality + location, doctor name, "Telehealth" toggle | **Have**: search with filters, typo tolerance, next-available chips |
| Discovery | "Tell us your problem" symptom finder, typed in English or Hindi; 16 common problems and 14 body areas, each mapped to a speciality | **Partial**: free-text search understands some symptom words; no problem/body-area browse pages, no Hindi/Hinglish symptom input |
| Discovery | Procedures catalogue: search a treatment → doctors who perform it, with doctor counts | **Missing**: no "services / procedures offered" on doctors |
| Discovery / SEO | State → city hubs (doctors + clinics, counts per speciality), all-cities and all-specialities index pages | **Partial**: `/doctors/[city]/[speciality]` exists; no state/city hub, no index pages with counts |
| Profile | Education and work-experience timeline, memberships, awards, services offered, languages, clinic timings per location | **Partial**: qualifications, languages, locations, fees; no experience timeline, memberships, awards or services |
| Profile | Profile FAQ, "similar doctors nearby", share to WhatsApp / Facebook / X / copy link, save | **Partial**: save (SavedDoctor) and QR share exist; no profile FAQ, similar doctors, or share sheet |
| Profile | Home visits (e.g. for elderly patients) | **Missing**: only in-clinic and video |
| SEO | FAQ, breadcrumb and list structured data on profiles, cities, specialities, procedures, Q&A | **Partial**: FAQ data on CMS pages only; no Physician / MedicalClinic / Breadcrumb data on profiles or directory pages |
| Trust | Home page live counters (verified doctors, appointments booked, cities, average rating) | **Partial**: home sections are CMS-driven, no live platform counters |
| Trust | "How it works" for patients and doctors; "no positions for sale" ranking statement | **Partial**: provider landing pages; no public ranking and fairness page |
| Reviews | Signed-in, booked patients only; **one review per patient per doctor**; every review moderated before publishing; doctor can respond or dispute | **Mostly have**: completed-visit reviews, moderation, replies. A patient can review the same doctor once per visit; there's no dispute flow |
| Community | Public health Q&A: ask free (anonymous option, OTP-verified, age/gender, "for someone else"); verified doctors of that speciality answer; answers listed publicly | **Missing** (our visit messages are private, after a visit) |
| Content | Health blog filtered by speciality, age group and topic; doctors can publish articles | **Missing**: CMS pages only, no article type or filters |
| Content | "Write for us" guest-article proposal form | **Missing** (low value) |
| Channels | Newsletter signup in footer; patient newsletter; quarterly clinic updates for doctors | **Missing** |
| Channels | Chat support page: WhatsApp and Messenger deep links + QR, support hours | **Partial**: support form and tickets; WhatsApp used only for notifications |
| Channels | Reserve with Google partner: book from Google Search and Maps | **Missing** |
| Channels | Separate patient and doctor apps on Google Play | **Different**: one app with role-based tabs (0.3.x) |
| Doctors | Free self-serve profile; claim an existing listing; credential audit then "Verified" badge | **Have**: sign-up, verification queue, badge. No "claim", because we don't pre-list doctors |
| Doctors | Micro-site with printable QR code | **Have**: custom page address, page builder, QR on Share page |
| Doctors | Plans: free first year; paid yearly plan adds telehealth, online payments, reminders/rescheduling, multi-location, record sharing | **Have**: admin plans, features and entitlements |
| Doctors | Paid "we build your profile" one-time service; team-managed profile | **Partial**: admins can edit doctors; no request/fee workflow |
| Doctors | Google Business Profile page and social-media campaigns (as services) | Out of scope: agency services, not software |
| Facilities | One facility profile listing each doctor, booking at the right location | **Have**: clinic pages, associations, location-aware booking |

### Already ahead of them (keep and promote)
- Pay-first booking with refund policy, cancel and reschedule rules.
- Waitlist, OPD queue tokens with front-desk board, doctor breaks and running-late.
- ABHA, e-prescriptions with templates, health records, family, vaccines, medicine reminders.
- Clinic staff roster, lab orders, inventory.
- Public API, webhooks and OAuth; CMS page builder with A/B tests.
- Hindi interface; one mobile app for all roles.

Their public pages advertise none of these, so they're good material for our own "how it works" page.

## 2. Plan

The work comes in four phases, each one PR and merged when green, like earlier plans. Every phase bumps the web version and adds tests. Each new public page ships with its sitemap entries and structured data.

### Phase 1: Discovery and SEO (largest patient impact)
1. **Problem and body-area finder** (`/find-by-problem`):
   - Admin-managed list of problems and body areas → speciality, each with Hindi name and keywords, seeded with about 30 common ones.
   - Search maps typed symptoms, English or Hinglish (e.g. "daant dard", "bukhar"), to a speciality and shows "Showing dentists for *tooth pain*".
   - The home search accepts the same words.
2. **Directory hubs:**
   - `/india/[state]/[city]` shows doctor and clinic counts and speciality tiles with counts.
   - `/cities` and `/specialities` are index pages with search-as-you-type.
   - Only verified, non-demo doctors are counted.
   - All cached and listed in the sitemap.
3. **Richer doctor profile:**
   - New fields: education and experience entries (institution, role, years), memberships, awards, and up to 5 profile FAQs.
   - Edited in doctor settings; admin can edit too.
   - The profile adds an "At a glance" card, a "Similar doctors nearby" row (same speciality and city) and a share sheet (WhatsApp, copy link, native share).
4. **Structured data:**
   - `Physician` / `MedicalClinic` with address, fee, rating and FAQ on profiles.
   - `BreadcrumbList` on directory pages; `ItemList` on hubs.
5. **Live trust counters:**
   - A home-page CMS section showing verified doctors, visits completed, cities and average rating from real data, cached hourly.
   - Hidden below sensible minimums so small numbers aren't shown.
6. **"How Docbook works" page:**
   - Patient, doctor and clinic journeys; how ranking works (relevance, verification, rating, availability; featured listings are labelled).
   - Uses the existing CMS.

### Phase 2: Content and community
1. **Public health Q&A:**
   - Patients ask: title, details, age, gender, for self or someone else, optional anonymity. Signed-in or OTP-verified; rate-limited.
   - Admin moderation queue; verified doctors in the matching speciality see an "Open questions" list and answer.
   - Answered questions get public SEO pages (`/questions/[slug]`) linking to the answering doctor's booking page.
   - Emergency-keyword warning and "not a consultation" notice on every page.
   - Doctors are notified when a question in their speciality arrives (inbox + push).
2. **Health articles:**
   - CMS article type with author (doctor or editor), speciality, age-group and topic tags, reading time and "reviewed by Dr X".
   - `/health` listing with filters; doctors can draft articles from their portal for editor approval.
   - Article pages carry `Article` structured data.
3. **Newsletter:**
   - Footer signup with double opt-in and one-click unsubscribe.
   - Monthly patient digest built from new articles and answered Q&A, sent by the email worker.
   - Opt-in quarterly product update for doctors and clinics.
4. **Guest article proposals** (small): a form that creates a support ticket tagged "content".

### Phase 3: Catalogue, visit types, reviews
1. **Services and procedures:**
   - Admin catalogue of procedures (name, plain-language description, speciality, Hindi name).
   - Doctors pick the ones they offer, each with an optional fee range.
   - Profile "Services offered" section; `/treatments` search and `/treatments/[slug]` pages listing doctors who offer it, filterable by city.
2. **Home visits:**
   - New consult mode per doctor location: service area (pincodes or radius), extra fee and slot rules.
   - Booking captures the visit address; the patient gets address-confirmation and arrival notifications.
   - Plan-gated like telemedicine.
3. **Reviews:**
   - Setting "one public review per patient per doctor" (default on): a later visit updates the existing review instead of adding another.
   - Doctors get "Report this review" with a reason, reviewed in the admin queue, with an outcome message to both sides.
4. **Managed profile service:**
   - Doctors request "Build my profile for me" (one-time fee from plan settings, paid via Razorpay).
   - Creates an admin task; the admin edits on the doctor's behalf and the doctor approves before publishing.
5. **Printable QR card:** a PDF from the Share page (name, speciality, clinic, QR) for reception desks.

### Phase 4: Channels and reach
1. **Chat support page:**
   - WhatsApp and Messenger links with QR codes, support hours from admin settings, and an offline notice outside hours.
   - Links into the existing ticket form.
2. **Reserve with Google** (needs a business application by you):
   - Booking server feeds (merchants, services, availability) and the real-time update API, built on the existing slot engine and pay-first rules.
   - Can only go live after Google approves the partner account. We build the feeds and a sandbox while the application is pending.
3. **Clinic invites doctors** (our version of "claim"):
   - A clinic can create a draft profile for a visiting doctor and send an invite.
   - The doctor accepts, signs in with OTP, completes verification and takes ownership.
   - We don't import third-party doctor listings.

### Not planned
- Google Business Profile and social-media campaign services: agency work, not product features. They could be sold as plan add-ons later, delivered by people.
- A separate doctor app. Our single app switches by role, which fits clinics with mixed staff better.
- Bulk-imported, unclaimed doctor listings, and inflated headline numbers. Every number we show must come from live data.

## 3. Open questions for the owner
1. Reserve with Google needs a partner application in the company's name. Should we start it?
2. Q&A answers: any verified doctor in the speciality, or only doctors on a paid plan (a plan perk)?
3. Home visits: which cities first, and should the platform cap the extra fee?
4. Review rule: confirm "one public review per patient per doctor".
