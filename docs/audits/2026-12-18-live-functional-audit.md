# Live functional audit — s3.fastcp.net

**Date:** 2026-12-18 (21:00–21:30 UTC)  
**Target:** https://s3.fastcp.net (code at `pradiptac/docbook`, `main` @ `890902c`)  
**Account used:** SUPER_ADMIN (`admin@s3.fastcp.net`); also tested logged out  
**Method:** read-only. No bookings, payments, edits or deletions were made. Write endpoints were only sent invalid or unsigned requests, which the server must reject.

## Summary

The platform is up and stable. The database is healthy. Every page loads and every API route responds. Access control is sound: all 97 private API endpoints refuse logged-out callers, every admin, doctor and clinic page sends logged-out visitors to login, and input validation rejects bad data with clear messages.

The problems are in four areas:

1. **Two admin tools are broken in the browser:** the CMS rich-text editor and the API reference page.
2. **Most integrations are not configured on the live site.** Payments, SMS/OTP, WhatsApp, email delivery and AI keys are all unset, so the paid and notification flows can't work.
3. **SEO plumbing has bugs:** robots.txt points to `localhost`, and missing pages return HTTP 200.
4. **Search doesn't understand specialities typed into the search box**, although the booking assistant does.

| Severity | Count |
| --- | --- |
| High | 4 |
| Medium | 6 |
| Low | 9 |

## Coverage

| Area | What was checked | Result |
| --- | --- | --- |
| API, GET | All 115 GET routes (126 calls with filled-in IDs), as admin and logged out | All respond. Median 152 ms, slowest 812 ms (promo PNG) |
| API, auth | Same calls logged out | 97 return 401; the 22 public ones are all meant to be public |
| Pages | 93 pages, as admin and logged out, with console and network capture | All load. Median 2.3 s to network idle |
| Mobile | Home, search, doctor profile, booking, assistant on an iPhone 13 viewport | No horizontal overflow; layout fine |
| Security | Login enumeration, session revocation, CORS, cookie flags, webhook signatures, rate limiting, headers | See findings |
| Validation | Register, OTP, holds, support tickets, OAuth token, search limits | All rejected correctly with field errors |
| Background jobs | BullMQ queues via the admin jobs API | See H3 |
| SEO | robots.txt, sitemap.xml, canonical and OG tags, status of missing pages | See M1, M2 |

Not covered: flows that need a patient, doctor or clinic account, or that write data. That means booking end to end, cancel and reschedule, payment, the clinic portal, prescriptions and telemedicine. SUPER_ADMIN is redirected away from the clinic portal by design (`apps/web/src/lib/clinic-portal.ts:30`). Covering them needs test accounts for each role.

---

## High

### H1. CMS rich-text editor is broken
- **Where:** `/admin/cms` → Home → "Page body (Summernote)", and the General pages editor.
- **What happens:** the page throws `TypeError: …now is not a function`. The editor box renders with no toolbar and can't be used for rich content.
- **Cause:** `apps/web/package.json` pins `jquery ^4.1.0` with `summernote ^0.9.1`. Summernote calls `$.now()`, which jQuery 4 removed.
- **Second cause, found while fixing:** the app loaded `summernote.min.js`, Summernote's Bootstrap build, which also needs Bootstrap's `tooltip` plugin. The app doesn't load Bootstrap, so this would have failed next.
- **Status: fixed on `claude/bold-brown-aug06v`** (not yet deployed). jQuery is pinned to `^3.8.0` (it keeps `$.now` and `$.nodeName`, which Summernote also uses). The editor now uses `summernote-lite` JS and CSS, which needs no Bootstrap. Verified in a local production build: 18 toolbar buttons, bold formatting applies, no page errors.

### H2. API reference page doesn't load
- **Where:** `/api-docs` (linked for partners).
- **What happens:** shows "API reference library did not initialize". The console says Scalar couldn't find a `data-spec` element.
- **Cause:** `scalar-reference.tsx` loads `@scalar/api-reference@1.25.116` standalone and expects `window.Scalar.createApiReference`. That build doesn't expose it; it auto-mounts instead.
- **Also:** the spec's `servers` URL was `https://0.0.0.0:3000` (the bind address behind nginx), so "try it" requests from the docs would fail.
- **Status: fixed on `claude/bold-brown-aug06v`** (not yet deployed). Scalar is pinned to `1.89.0`, which exposes `createApiReference`. `/api/v1/openapi` now takes its server URL from `NEXT_PUBLIC_APP_URL`, then from forwarded host headers. Verified in a local production build: the reference renders the full spec with the right server, no page errors.

### H3. Webhook deliveries to partners failed, and some will keep failing
- **Evidence:** the `webhook-delivery` queue has 56 failed jobs and 5 completed. The failures span 17 Dec 19:19–20:01 UTC:
  - 45 × `DOCBOOK_DATA_KEY or BETTER_AUTH_SECRET is required to encrypt webhook secrets in production.` The worker ran without the key for a while.
  - 5 × `Unsupported state or unable to authenticate data`. Endpoint secrets were encrypted with a different key than the worker now uses. Those endpoints will fail on every delivery until their secrets are rotated.
- **Fix:** make sure the worker and web app share the same `DOCBOOK_DATA_KEY`, rotate secrets on endpoints created before the key was set, then retry the failed jobs from `/admin/jobs`.
- **Related:** one `hold-expiry` failure (17 Dec 04:12: "table `public.appointment` does not exist"). It ran before migrations finished. A one-off; the 50 sweeps since then succeeded.

### H4. Payments, SMS, WhatsApp, email and AI are not configured on the live site
From `/api/v1/admin/settings/*` (each field shows set or unset, never values) and `/api/v1/payments/status`:

| Integration | State | User impact |
| --- | --- | --- |
| Razorpay (key, secret, webhook secret) | unset | `payments/status` → `available:false`. Paid bookings and plan upgrades show "pay at clinic". Refunds return 503 |
| Twilio SMS + DLT | unset | Phone-OTP sign-in and 24h/2h reminder SMS can't send |
| WhatsApp | unset | Inbound webhook returns 503 `TWILIO_AUTH_TOKEN is required` |
| Email (Resend key) | unset (`from` is set in env) | Transactional email isn't delivered |
| OpenAI | unset | Assistant runs on rule-based parsing (works, see L-notes) |
| Invoice seller name and GSTIN | unset | Invoices would have no seller details |
| Support email and phone | unset | Support page has no contact details |

If this server is staging, this is expected; if it's production, it blocks launch. Every item can be set from Admin → Settings.

---

## Medium

### M1. robots.txt points crawlers to `http://localhost:3000/sitemap.xml`
- `apps/web/src/app/robots.ts` reads `NEXT_PUBLIC_APP_URL` at build time, and it was missing when the build ran. `sitemap.xml` itself is correct (75 URLs on `https://s3.fastcp.net`).
- **Status: fixed in PR #35** (not yet deployed). `robots.ts` now renders per request, so it reads the runtime `NEXT_PUBLIC_APP_URL` like `sitemap.ts` does.

### M2. Missing pages return HTTP 200 (soft 404s)
- `/doctor/no-such-doctor`, `/clinic/no-such-clinic`, `/book/no-such-doctor`, `/pages/about`, `/doctors/pune/cardiology` (no doctors), and any made-up city all return **200** with a "Page not found" body. Only truly unknown routes return 404.
- **Cause:** `notFound()` runs inside streamed `Suspense` content after the 200 header has been sent.
- **Impact (revised):** smaller than first stated. Next.js already adds `<meta name="robots" content="noindex">` to these pages, so search engines won't index them. What remains is that monitoring and link checkers see 200.
- **Why it wasn't a quick fix:** with `cacheComponents`, the root layout's static shell, sent with status 200, streams before the page runs, so `notFound()` in the page can't change the status.
- **Status: fixed (web 0.13.1).** The request proxy (`apps/web/src/proxy.ts`) now checks that the slug exists before the page renders and, when it doesn't, rewrites to a path with no route, which Next answers with the normal not-found page and a real **404**. The check (`packages/business-logic/src/discovery/route-exists.ts`) uses the same visibility rules as each page and covers `/doctor/*`, `/clinic/*` (after the old-address 308), `/book/*`, `/pages/*` (including landing pages), `/questions/*`, `/health/*`, `/lab-tests/*`, `/doctors/<city>/<speciality>`, `/india/<state>/<city>`, `/lobby/<clinic>/<branch>` and `/embed/book/*`. Static routes beside a slug (`/doctor/settings`, `/questions/ask`, …) are never checked. Answers are cached (Redis when `REDIS_URL` is set, else in-process): 60 s for pages that exist, 10 s for missing ones. If the lookup fails the page renders as before (fail open). A page that has just been published or approved can still answer 404 for up to 10 s.

### M3. Search box ignores speciality words
- On `/search` (and `GET /api/v1/doctors?q=`), "cardiologist", "cardiology", "Orthopedics" and "ortho" all return **0 doctors**. Doctor names match, and the speciality filter (`?speciality=cardiology`) returns 2.
- The booking assistant handles "I need a cardiologist in Kolkata" correctly, so the parsing logic already exists.
- **Also found:** the assistant's synonym table matched short keys as substrings, so "I need a dentist" became ENT ("d**ent**ist"), and "doctor near Kolkata for fever" also became ENT ("n**ear**").
- **Status: fixed in PR #35** (not yet deployed). `q` now matches the doctor's name (ignoring a leading "Dr"), speciality names and slugs, and lay terms through a shared `specialitySlugsForText()`. Keys of 3 letters or fewer must be whole words, and longer ones match word starts. The table also gains eye, kidney, stomach, lung, cancer, diabetes and similar terms.

### M4. The API rate limit is per process, not global — fixed in PR #36
- The middleware (`apps/web/src/middleware.ts`) uses `takeMemoryLimit` (in-memory), not Redis. Back-to-back requests from one IP showed `X-RateLimit-Remaining` jumping between 115 and 119, which means several app processes are running, each with its own counter. The real limit is 120 × the number of processes per minute.
- The flip side: 120 requests a minute is easy to reach for one busy office NAT or an admin session that loads many tables. The audit hit 429 after about 140 calls.
- **Fix:** use the Redis-backed `takeRateLimitAsync` (the Node runtime is needed for that), and review the limit for logged-in users.
- **Fixed (PR #36):** `middleware.ts` is now `proxy.ts` (Node runtime) and uses the shared Redis limiter when `REDIS_URL` is set. It falls back to the in-process limiter if Redis is slow or down: a 250 ms timeout, then 10 s of backoff. The limit itself is unchanged (`API_RATE_LIMIT`).
- Spoofing is handled: a client-sent `X-Real-IP` / `X-Forwarded-For` didn't reset the counter.

### M5. No security headers on pages
- `/` and `/login` send no `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options` / `frame-ancestors`, `X-Content-Type-Options` or `Referrer-Policy`. `X-Powered-By: Next.js` and `Server: nginx/1.27.5` are exposed.
- Neither `next.config.ts` nor `infrastructure/docker/nginx.conf` sets them.
- **Status: fixed in PR #35** (not yet deployed). `next.config.ts` sends HSTS, `X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, a CSP limited to `frame-ancestors 'self'; base-uri 'self'; object-src 'none'`, `Referrer-Policy` and `Permissions-Policy`, and turns off `X-Powered-By`. The repo nginx config sets `server_tokens off`; the live proxy seems to be configured elsewhere (it serves TLS, which the repo config doesn't), so its version banner needs the same setting there. A full script/style CSP needs nonces and is left for later.

### M6. Seed and QA data is mixed with real data
- 160 users including `regtest…@example.com` and `patient26@qa.docbook.test`, clinics like "Apollo Nagar Multispeciality 4", seeded reviews ("Doctor was late by an hour"), SEO pages like `/doctors/ahmedabad/qa-17`, and webhook endpoints pointing at `his.example.org`.
- The SUPER_ADMIN account also has a patient profile, a doctor profile ("Dr Docbook") and owns a draft clinic.
- One QA webhook endpoint stores its catcher secret in the URL query string, which the admin webhooks list displays in full.
- **Fix:** if this is going to be production, wipe or flag the seed data and give the admin account only the admin role.

---

## Low

| # | Finding | Where |
| --- | --- | --- |
| L1 | Brand still reads "Docbook" while the platform name is "DoctorX": register heading "Create your Docbook profile", home CTA "…bring your practice to Docbook…", footer "© Docbook", theme name "Docbook Teal", support text, and the admin greeting uses the account name "Docbook". | `packages/i18n/src/messages/en.ts:338,385,394,404,626,662` **Fixed in PR #36: the register title, home call to action and patient home use the platform name. The "Docbook Teal" theme name is left as is.** |
| L2 | `/patient/invoices`, `/patient/privacy`, `/patient/waitlist` show "Sign in to view…" when logged out. The other patient pages redirect to `/login?next=…`. No data leaks, but it's inconsistent. | `apps/web/src/app/patient/*/page.tsx` **Fixed in PR #36: these pages redirect to `/login?next=…`.** |
| L3 | Cross-origin `PATCH /api/v1/me/locale` with `Origin: https://evil.example` was accepted. `/api/v1` routes don't check Origin; `SameSite=Lax` cookies and CORS preflight are what protect them today. An Origin check on state-changing routes would add defence in depth. | `apps/web/src/lib/api-auth.ts` **Fixed in PR #36: cookie-authenticated writes from an origin that is neither this site nor an allowlisted one get 403. Bearer, API-key and signed-webhook calls are unaffected.** |
| L4 | Doctor meta description has a stray comma: "Orthopedics, Obstetrics, in Lucknow…". | doctor `generateMetadata` **Fixed in PR #36.** |
| L5 | `/manifest.webmanifest` returns 404; nothing is installable as a PWA. | `apps/web/src/app` **Fixed in PR #36: added `manifest.webmanifest`, app icons and an Apple touch icon.** |
| L6 | The admin's saved `preferredLocale` is `bn`, but the UI renders in English with "English" selected. Locale switching may not apply the saved value. | header language switcher **Fixed in PR #36. Cause: every logged-out visit saved the default "en" to the language cookie, which then overrode the profile setting. The default is no longer saved.** |
| L7 | Free consultations show "Consultation fee ₹0" instead of "Free". | `/book/[slug]` **Fixed in PR #35.** |
| L9 | Logged out, `/pay/<id>` shows "Authentication required." above a "Loading…" that never ends, with no sign-in link or redirect. A patient who opens a payment link on another device is stuck. | `apps/web/src/app/pay/[paymentId]/pay-page-client.tsx` **Fixed in PR #36: redirects to sign-in.** |
| L8 | Admin overview says "Pending doctors 1", while the Verifications queue lists 3 (1 under review + 2 rejected). The labels mean different things, which can confuse. | `/admin` vs `/admin/verifications` **Fixed in PR #36: the queue now opens on "Awaiting review", which matches the overview count. Other statuses are under the Status filter.** |

One-off: `/register/doctor` took 16 s on one load as admin. Three repeat loads took 1.3–2.3 s, so it didn't reproduce.

---

## What works well

- **Auth:** login gives the same message for an unknown email and a wrong password, so it doesn't reveal which emails exist. Malformed JSON gets a clean 400. Logout revokes the session (a reused token gets 401). The session cookie is `__Secure-`, `HttpOnly`, `Secure`, `SameSite=Lax`, 7 days.
- **Access control:** every `/api/v1/admin/*` and `/me` route returns 401 logged out. Admin, doctor and clinic portal pages redirect to `/login?next=…`.
- **Webhooks in:** Razorpay webhook rejects unsigned calls and calls without event IDs. ABDM rejects unknown callback kinds. WhatsApp refuses unsigned calls in production.
- **CORS:** preflight from an unknown origin gets 403, and no `Access-Control-Allow-Origin` is sent back.
- **Validation:** Indian 10-digit mobile rule enforced ("starts with 6–9"), password length, email format, search `limit ≤ 50`, required fields on holds, tickets and OAuth.
- **Public discovery:** doctor and clinic profiles, booking calendar (IST, 15-min slots), lobby screen, promo PNGs, and per-page canonical and OG tags all work. The sitemap is correct.
- **Booking assistant:** understands "cardiologist in Kolkata tomorrow" and returns the right doctor with the next available slot.
- **Mobile:** no layout overflow on the main patient pages; the bottom tab bar works.
- **Health:** `/api/v1/health` reports the database up; the hold-expiry sweeper runs every minute without errors.

## Recommended order

1. H1 and H2 — small dependency fixes.
2. H3 — align `DOCBOOK_DATA_KEY` between web and worker, rotate affected endpoint secrets, retry jobs.
3. M1, M5 and M3 — fixed in PR #35. M2 fixed in web 0.13.1 (see above).
4. M4 — Redis-backed rate limiting.
5. H4 and M6 — decide whether this host is staging or production, then configure integrations and clean the data.
6. Then a second pass with patient, doctor and clinic test accounts for booking, payment, clinic portal and telemedicine.

---

## Suggested features

These come from what the audit saw on the live site and from the scope in `docs/PRODUCT_REQUIREMENTS.md` and `docs/DECISIONS.md`. Features that already exist (waitlist, family members, reviews, prescriptions, OPD queue, lobby, lab orders, inventory, invoices, partner API, branding) aren't repeated. Effort is a rough guide: S = days, M = 1–3 weeks, L = a month or more.

### 1. Quick wins (build on what exists)

| Feature | Why | Effort |
| --- | --- | --- |
| **Smarter search:** speciality and symptom synonyms ("skin" → dermatology, "heart" → cardiology), typo tolerance, Hindi/Bengali terms | Fixes M3. The assistant's intent parser can be reused. Most patients search by problem, not by speciality name | S |
| **More search filters:** fee range, "available today", video consult, language spoken, gender, rating | Doctors already have fee, telemedicine and language data; filters on these help patients narrow results quickly (check which ones `/search` already exposes before building) | S |
| **Post-deploy smoke test:** a Playwright script that logs in, opens the CMS editor, `/api-docs`, a doctor page and the booking calendar, and checks robots.txt | Would have caught H1, H2 and M1 before users did. The crawl from this audit can be the starting point | S |
| **Alerts on failed jobs:** email or Slack the admin when a queue's failed count rises | H3 (56 failed webhooks) went unnoticed for a day | S |
| **"View as" for Super Admin:** open a clinic or doctor portal read-only as that tenant, with an audit-log entry | Support can't see what a clinic sees today; SUPER_ADMIN is redirected out of `/clinic` | M |
| **Calendar invite (.ics) and "Add to Google Calendar"** on confirmation and in emails | Cuts no-shows; small change on `/book/confirmed` | S |
| **Doctors reply to reviews** | Reviews are one-way today; a doctor has no way to answer a 1★ review such as the live "Doctor was late by an hour" | S |
| **Seed/QA data flag:** mark tenants as demo, hide them from public search, one-click purge | Fixes M6 without manual SQL | S |

### 2. Next quarter (growth and revenue)

| Feature | Why | Effort |
| --- | --- | --- |
| **WhatsApp booking confirmations, reminders and running-late alerts** (Meta Cloud API or a BSP) | WhatsApp beats SMS in India; the provider interface and DLT templates already exist. Add "Doctor is running 20 min late" and "You are 3 tokens away" from the OPD queue | M |
| **No-show protection:** optional booking deposit by UPI, per-doctor cancellation window, automatic refund on doctor cancellation | Clinics' biggest pain; uses the Razorpay checkout and refund already built | M |
| **Doctor and clinic payouts** (Razorpay Route): split payment, platform fee kept, settlement reports | The marketplace take-rate (`PLATFORM_FEE_BPS`) exists, but there's no payout flow | M |
| **Follow-up and recall scheduling:** doctor sets "review in 7 days" in the visit note; patient gets a reminder with a one-tap rebook link | Repeat visits are most of OPD revenue; builds on visit notes and reminders | M |
| **Patient health records:** upload reports and photos, share them with a doctor for a visit, view prescriptions and lab results in one timeline | Patients bring paper today; links naturally to ABHA later | M |
| **e-Prescription upgrade:** drug database autocomplete, dosage templates, signed PDF with a QR verify link, send by WhatsApp | Prescriptions exist but are basic; this is what doctors switch software for | M |
| **Push notifications in the Expo app** for confirmations, reminders and queue position | The mobile app has booking and appointments but no push | S–M |
| **Promo codes and referrals:** clinic-level discount codes; "invite a doctor" credit on paid plans | Growth lever for both sides of the marketplace | S–M |
| **Analytics:** booking funnel (profile view → slot pick → confirm), no-show rate, revenue per doctor and branch | Cohorts and funnels were deferred (D-030s); clinics on paid plans will expect them | M |

### 3. Longer term (differentiation)

| Feature | Why | Effort |
| --- | --- | --- |
| **Live video consults** (Twilio, 100ms or Agora) with waiting room and in-call prescription | Telemedicine is mock rooms only today; the data model and plan feature are ready | L |
| **Full ABDM integration:** HIP/HIU registration, care-context linking, consent-based record exchange | ABHA storage is shipped and the providers are stubbed; needed for government and hospital tie-ups | L |
| **Lab and diagnostics marketplace:** patients book tests and home sample collection; results go to the health record | Lab orders exist clinic-side; opening them to patients adds a revenue line | L |
| **Clinic billing and POS:** procedures, packages, GST invoices for more than consultations, daily cash report | Makes the clinic SaaS the system of record, not just a booking tool | L |
| **Insurance and corporate plans:** cashless OPD for employer tie-ups, claim documents | High-value B2B channel in Indian outpatient care | L |
| **Voice and regional-language booking:** IVR or a WhatsApp voice note in Hindi or Bengali, parsed by the assistant (LLM when the OpenAI key is set) | Reaches patients who don't type; the assistant and language catalogue exist | M–L |
| **Medicine reminders and refill orders** from the e-prescription | Keeps patients in the app between visits | M |

### Suggested next three
1. Smarter search plus the post-deploy smoke test: they close the audit's M3, H1 and H2 class of issues and protect every future release.
2. WhatsApp notifications with running-late and queue alerts: the most visible upgrade for patients in India.
3. No-show protection with payouts: turns on the revenue model that's already half-built.
