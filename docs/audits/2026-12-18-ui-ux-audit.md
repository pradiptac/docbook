# UI/UX audit — 18 Dec 2026

Scope: the public site, patient, doctor and admin areas of the live site (s3.fastcp.net), reviewed on desktop (1440×900) and mobile (iPhone 13). Fixes made in this pass were checked against a local build with seeded data.

Status: **Fixed** = changed in PR #35. **Open** = recommended, not done.

## Findings

### Public site

| # | Finding | Status |
|---|---------|--------|
| U1 | The homepage had no imagery: a text-only hero and plain numbered steps. | **Fixed**: inline SVG illustrations (a floating booking card, a heartbeat, one per step, an ECG line in the call to action), with draw-in and float animations. They are switched off under `prefers-reduced-motion`, and the hero art shows only at `xl` and above. |
| U2 | The hero says "Docbook" but the header shows the configured platform name (e.g. "DoctorX"). | **Fixed**: the hero now uses `platformName`, with an invisible placeholder while it loads so the wrong name never flashes. Several i18n strings still hard-code "Docbook" (open). |
| U3 | A ₹0 fee was shown as "₹0 fee". | **Fixed**: shows "Free consultation" on search, the doctor page and booking (`formatPublicFee`). The admin pages still show ₹0. |
| U4 | The search placeholder said "Doctor name", but search now understands specialities and symptoms. | **Fixed**: now reads "Doctor, speciality or symptom". |
| U5 | `/pay` stays on "Loading…" when logged out. | **Fixed** (PR #36): redirects to sign-in. |
| U6 | The greeting says "Good morning" at 2:40 am. | **Fixed** (PR #36): between midnight and 5 am the greeting says "Hello". |
| U7 | The mobile hero search box takes the whole first screen, so the specialities sit below the fold. | Open: consider a sticky compact search after scrolling. |

### Patient

| # | Finding | Status |
|---|---------|--------|
| U8 | The Waitlist tile on the patient home used an eyebrow label and no icon, unlike the other tiles. | **Fixed**: it now has an icon and title like the others. |
| U9 | The greeting uses the account display name, which can be a brand name. | Open. |

### Doctor

| # | Finding | Status |
|---|---------|--------|
| U10 | The dashboard showed "Specialities —" and an empty Locations list, with no way forward. | **Fixed**: the empty states now explain the impact and link to the profile wizard. |
| U11 | A draft profile has no onboarding checklist or progress bar. | **Fixed** (PR #36): a 7-step checklist with a progress ring on the doctor dashboard; it also shows the rejection reason. |
| U12 | The schedule editor accepts midnight-to-morning hours without warning (live QA data has 00:00–11:00). | **Fixed** (PR #36): the wizard asks for confirmation before saving hours before 06:00 or after 23:00, and refuses an end time before the start time. |

### Admin

| # | Finding | Status |
|---|---------|--------|
| U13 | The overview was KPI tiles only: large empty space and nothing to act on. | **Fixed**: KPI icons; a "Needs attention" panel (verifications, open tickets, failed jobs when Redis is reachable); a "Recent activity" feed from the audit log. |
| U14 | The "Approved doctors" and "Approved clinics" tiles linked to the verification queue. | **Fixed**: they now link to the directories. |
| U15 | In the doctors table, the registration cell wrapped over about 7 lines and the clinics pill wrapped. | **Fixed**: the number is in mono and doesn't wrap; the council name is shortened (e.g. "NMC") with the full name on hover. |
| U16 | Verification queue rows put Approve, Suspend, Reject and a reason input inline, which makes them tall. | **Fixed** (PR #36): each row has Approve plus a ⋯ menu, and the reason field appears only for Reject. Bulk Approve, Claim and Reject added (F4). |

## Suggested features

- **F1 — Saved doctors and rebooking**: a heart on the doctor cards, plus a "Book again" button on past visits.
- **F2 — Doctor onboarding checklist** (done in PR #36): profile, speciality, location, schedule and documents, with a progress ring on the dashboard until the doctor is approved.
- **F3 — Admin command palette (⌘K)**: jump to any doctor, clinic, user or appointment.
- **F4 — Bulk verification actions** (done in PR #36): approve or reject the selected rows, with one shared reason.
- **F5 — Dark mode for the admin area**: the theme toggle already exists, so the admin surfaces need checking for contrast.
- **F6 — "Next available" filter and chips in search**: today, tomorrow, this weekend.
- **F7 — Empty-state illustrations**: reuse the new SVG set for empty states (no appointments, no results).

## How this was checked

- `tsc`: 0 errors.
- `next build`: passes.
- ESLint is clean on the changed files, except one `set-state-in-effect` error in `search-client.tsx` that was already there.
- Local run with Postgres and Playwright:
  - The search placeholder and "Free consultation" render.
  - The admin overview and doctors table render.
  - All reveal sections show on mobile.
  - With reduced motion, 0 illustration animations run.
  - 0 console or page errors.
