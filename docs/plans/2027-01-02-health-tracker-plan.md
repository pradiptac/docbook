# DoctorX health tracker: plan

Status: Phase 1 (web 0.18.0, mobile 0.32.0) and Phase 2 (web 0.19.0, mobile 0.33.0) are built. Phase 2 waits for an app build and the store forms in `docs/STORE_HEALTH_DECLARATIONS.md`. Phase 3 (web 0.20.0, mobile 0.34.0) is built. Phase 4 waits until people ask for it.

## Goal

Patients see their daily activity next to the readings DoctorX already keeps, with as little typing as possible. Doctors see a short weekly summary when the patient chooses to share it.

First audience: patients under care (blood pressure, sugar, weight, heart, recovery). General fitness uses the same pages and comes along for free.

## What DoctorX already has, and the tracker reuses

| Have | Where | Used for |
|---|---|---|
| Readings: blood pressure, sugar, weight, pulse, temperature | `VitalReading`, `/me/vitals` | Shown beside activity; synced readings are saved here too |
| Health diary with sleep and mood | `HealthDiaryEntry`, `/patient/diary` | Sleep |
| Goals with weekly streaks | `HealthGoal`, `/patient/goals` | New goal kinds: steps, active minutes |
| Challenges | `HealthChallenge`, `/patient/challenges` | Step challenges, later |
| Care points | `CarePointEntry` | Small daily reward |
| Your week, pre-visit summary, morning brief | `/patient/week`, doctor portal | Where the summary appears |
| Caregiver access, data copy, erasure | `CaregiverLink`, `/patient/privacy` | Must cover the new data |

There is no Health Connect or Apple Health code today.

## Phase 1: Activity by hand (web and mobile)

- **Page:** `/patient/activity`, and an Activity screen in the app. Today's steps, active minutes, distance and calories; 7, 30 and 90 day charts; readings on the same timeline.
- **Adding:** steps for a day, or a workout (type, minutes, effort). Workout types come from a list the admin can edit.
- **Goals:** steps a day and active minutes a week. Suggested goals start from the patient's own last two weeks, not a fixed 10,000.
- **Data:** `ActivityDay` (one row per person and India day: steps, distance, active minutes, calories, source) and `ActivitySession` (workouts). Family members supported from the start.
- **API:** `/me/activity`, `/me/activity/sessions`, goals through the existing `/me/goals`.
- **Lists:** search, export, pages and column choice, as everywhere.
- **Also:** data copy and erasure, 10 languages, 7 themes and dark mode.

Done when a patient can record a week, see it charted and reach a goal on web and mobile.

## Phase 2: Phone sync (mobile)

- **Android:** Health Connect. **iPhone:** Apple Health. Many watches and bands already write to these two.
- **Reads only:** steps, distance, active calories, workouts, heart rate, resting heart rate and sleep. Then, if the patient turns each on: weight, blood pressure and blood sugar. DoctorX writes nothing back.
- **How:** sync when the app opens and on pull to refresh. No background sync at first: it needs an extra permission and a stronger reason in store review.
- **No double counting:** each record keeps its source id. A synced day replaces a typed one and the page says where the number came from.
- **Heart rate:** hourly low, average and high, not every beat. Less storage, and less private data held.
- **Control:** one switch per kind of data, "Disconnect", and "Delete synced data".
- **Server:** `POST /me/activity/sync` in batches; repeating a batch changes nothing.

Needs from you: a new app build, and both store listings. Google Play asks for a health apps declaration that names each kind of data and why it is needed, plus the privacy policy. Apple asks for purpose texts and a privacy policy. Check both stores' current rules when this phase starts.

Done when a phone with a week of steps shows the same numbers in DoctorX, twice in a row.

## Phase 3: Weekly summary for the doctor

- **Sharing:** off until the patient turns it on, for each doctor, and it can be turned off at any time.
- **Doctor sees:** one card: average steps, change from the week before, active days, resting heart rate, sleep, and readings outside the doctor's range. In the pre-visit summary and patient progress view.
- **Doctor can:** set an activity target, for example after surgery. The patient sees who set it.
- **Alerts:** only a gentle note to the patient, such as "Your resting pulse is higher than usual this week. Tell your doctor if you feel unwell." It is not a monitoring or emergency service, and the page says so.

## Phase 4: Later, only if people ask

- Step challenges with family or a clinic.
- Direct Fitbit or Garmin links for people who do not use the phone health apps.
- Background sync.

## Price

| Free for every patient | Part of a care plan (optional, a setting) |
|---|---|
| Activity page, goals, phone sync, own charts, sharing | Doctor-set targets with a weekly review by the doctor |

## Settings for the admin

Tracker on or off, phone sync on or off, workout types, whether the doctor review needs a care plan, and care points for a day with activity. Starts switched off on the live site.

## Risks

| Risk | What the plan does |
|---|---|
| Store review refuses the health permissions | Ask for the fewest kinds of data; Phase 1 works without them |
| Wrong or double numbers | Source shown, repeat-safe sync, tests with overlapping phone and watch data |
| Private data | Off by default, shared per doctor, covered by data copy and erasure |
| Patients rely on it in an emergency | Clear wording, no "all is well" messages |

## Order and size

| Phase | Releases | Waits for |
|---|---|---|
| 1 | 2 (web, then mobile) | Your go-ahead |
| 2 | 1 mobile, 1 web | A new app build and store accounts |
| 3 | 1 | Phase 1; better after Phase 2 |

## To decide

1. Patients under care first, as above, or general fitness first?
2. Free tracker with a paid doctor review, as above, or all free?
3. Is the app going to the stores? Phase 2 depends on it.
