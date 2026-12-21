# Plan: colourful admin pages for patients, doctors and clinics

Scope: these admin pages:
- Users (all tabs, with patients first): `/admin/users`
- Doctors list and detail: `/admin/doctors`, `/admin/doctors/[id]`
- Clinics list and detail: `/admin/clinics`, `/admin/clinics/[id]`

Every phase follows the house rules:
- calm medical palette (teal, sky, mint, lavender, peach, amber, rose)
- nothing alarming
- icon beside the text in every card
- compact layouts
- dropdowns built from data
- dark mode readable
- version bump per deploy

## Colour language (used on all five pages)

| Meaning | Hue | Where |
|---|---|---|
| Patients | sky | role chip, avatar tile, KPI card |
| Doctors | teal | role chip, avatar tile, KPI card |
| Clinics / hospitals | lavender | role chip, avatar tile, KPI card |
| Admin / staff | peach | role chip |
| Approved / active | mint | verification badge, association status |
| Pending / invited / draft | amber | verification badge, "needs review" counts |
| Rejected / suspended / ended | rose (soft) | badge only, never a full red row |
| Money (fees, payouts, revenue) | amber ink on neutral | fee cells, earnings figures |
| Specialities, facility types, cities | `hueFor(name)` | chips; the same name always gets the same colour |

All colours come from `HUE_TILE` / `HUE_INK` in `lib/hues.ts`, so dark mode works without extra work.

## Phase 1: shared pieces
- `EntityAvatar`: initials in a rounded tile coloured by entity type, or by `hueFor(name)` when there are many of one kind. The photo is used when there is one.
- `StatusBadge`: one map from status to hue and icon for doctor/clinic verification, association status, appointment status and payment status. It replaces the separate badge mappings now spread across the tables.
- `ChipList`: coloured chips with a "+N" overflow, for specialities, branches and roles.
- `MiniStat`: an inline icon, number and label for table cells (appointments, clinics, staff, branches).

## Phase 2: list pages (Users, Doctors, Clinics)
- **KPI strip** above each table, in icon-left `KpiCard`s:
  - Doctors: total · awaiting review · approved · suspended · new this week
  - Clinics: total · awaiting review · hospitals vs clinics · branches · doctors linked
  - Patients: total · new this week · with family members · booked in last 30 days
- **Filter tabs** become coloured segmented pills with counts (e.g. "Pending 3" in amber). A click filters the table.
- **Rows**:
  - an avatar tile beside the name and slug
  - coloured speciality and type chips
  - `StatusBadge` for verification
  - appointments and clinics as `MiniStat`s
  - fee in amber ink
  - created date shown as "3 days ago", with the full date on hover
- **Empty and filtered-empty states**: an icon-left card with a soft tile.

## Phase 3: doctor detail
- **Header card:**
  - large avatar tile with the name
  - verification badge, slug and email
  - quick facts as icon-left mini cards: experience, fee, rating, total appointments
- **Tab bar:** each tab gets a small coloured icon (profile teal, details sky, clinics lavender, availability mint, appointments amber, documents peach), and the active tab is underlined in its own hue.
- **Clinics tab:** association cards with a clinic avatar, branch chip, status badge and the clinic's weekly hours mini-preview.
- **Appointments tab:** status chips per row, plus a 30-day mini bar chart in teal.
- **Documents tab:** file-type icon tiles (PDF rose, image sky), with review state badges.

## Phase 4: clinic detail
- **Header card:**
  - lavender avatar tile, facility-type chip and verification badge
  - icon-left mini cards: branches, doctors, staff, appointments this month
- **Branches:** each branch is a card with a map-pin tile, address and an OPD hours summary.
- **Doctors:** linked doctors as avatar rows, each with association status and visit type, plus a link to the doctor's hours (Calendar/Table).
- **Staff:** role chips (peach) and last active time.
- **Documents and verification:** as for doctors.

## Phase 5: patients (Users → Patients)
- Patient rows:
  - sky avatar
  - phone and email
  - family-member count chip
  - last visit date
  - upcoming visit badge (mint)
  - a coloured "Log in as" button, which already exists
- Optional patient summary drawer opened from a row:
  - visits in the last 6 months (mini bars)
  - family members
  - insurance on file
  - ABHA linked yes/no
  - It is read-only and shows no clinical notes.

## Phase 6: checks and release
- Light and dark screenshots at 1280 and 390 px for all five pages.
- Contrast check on every chip and badge (WCAG AA).
- tsc, eslint, vitest, i18n.
- Bump the version, open a PR and merge.

Estimated size: about 6 shared components and edits to 8 to 10 admin files. No database changes are needed, except the patient counts in Phase 5, which come from existing tables.
