# Putting DoctorX in the stores

Everything to paste into Google Play and App Store Connect, and the steps in order. Forms for phone health data are in [STORE_HEALTH_DECLARATIONS.md](./STORE_HEALTH_DECLARATIONS.md). Nothing has been sent to a store yet.

## Steps

1. **Deploy the website first** (`scripts/deploy.sh`). The store links and the newest app screens need it.
2. **Fill in the seller name, address, email and phone** in the admin settings. The privacy policy shows them. Have a lawyer read the policy before you publish.
3. **Open the accounts as a company, not as a person.**
   - Google Play: apps with health features need an [organisation account](https://support.google.com/googleplay/android-developer/answer/10788890). It asks for a D-U-N-S number, which can take weeks.
   - Apple: healthcare apps should come from the [legal entity that gives the service](https://developer.apple.com/app-store/review/guidelines/) (rule 5.1.1 ix).
4. **Phone notifications on Android:** create a Firebase project for `in.docbook.app`, add its `google-services.json` to the app and its service key to the Expo project. Until then the app works, without push notices.
5. **Test the APK on real phones** with the list below.
6. **Make the store build:** `cd apps/mobile && npx eas-cli@latest build -p android --profile production` (then `-p ios`, which asks for the Apple account). Raise `version` and `android.versionCode` in `app.json` first.
7. Upload, paste the texts below, send for review.

The app id `in.docbook.app` can never change after the first upload. Decide before then whether to keep it.

The Android signing key is kept in the Expo account (`@pradiptac/docbook`). Download a copy with `npx eas-cli@latest credentials` and keep it safe, never in this repository.

## Links both stores ask for

| What | Address |
| --- | --- |
| Privacy policy | `https://<site>/privacy` |
| Account deletion | `https://<site>/delete-account` |
| Support | `https://<site>/support` |

## Listing texts

**Name (30 letters at most):** DoctorX: Doctors & Health

**Google Play short text (80 at most):** Book doctors, keep your records, and track medicines and health in one place.

**App Store subtitle (30 at most):** Book doctors, track health

**App Store keywords (100 at most):** doctor,appointment,clinic,health,records,medicine,reminder,lab test,video visit,family,diary,bp

**Category:** Medical

**Full text:**

> DoctorX helps you book a doctor and keep your family's health details together.
>
> FIND AND BOOK
> • Search by doctor, speciality, symptom or city
> • Book a clinic visit or a video visit
> • Follow your place in the queue on the day
> • Book lab tests and health checkups
>
> KEEP TRACK
> • Prescriptions, reports and visit notes in one place
> • Medicine reminders and a home medicine cabinet
> • Readings for blood pressure, sugar and weight
> • A daily health diary and goals
> • Steps and sleep from Health Connect or Apple Health, if you turn it on
>
> FOR THE FAMILY
> • Add family members and book for them
> • Child growth, vaccines and milestones
> • An emergency card you can share
>
> FOR DOCTORS
> • Today's visits, patients and messages
> • Prepare for each visit, and write certificates
>
> You choose what each doctor sees. You can get a copy of your data or delete your account at any time.
>
> DoctorX is not a medical device. It does not diagnose, treat or prevent any condition. Always speak to a doctor before you decide about your health. In an emergency, call your local emergency number.

**What's new:** First release.

## Pictures

`docs/store/play` (1080 × 2160, plus the 512 icon) and `docs/store/iphone` (1320 × 2868, 6.9 inch). They come from the app running in a browser with sample data and made-up names. Replace them with pictures from a real phone if you can. Google Play also needs a 1024 × 500 feature picture, and Apple needs iPad pictures because the app supports tablets. Neither is made yet.

## Google Play: Data safety

- Data is encrypted in transit: **yes**. People can ask for deletion: **yes**, link above.
- Data sold, or used for advertising: **no**.

| Data | Collected | Why | Required |
| --- | --- | --- | --- |
| Name, email, phone number, user id | Yes | Account, app functions | Yes |
| Address | Yes | Home visits and lab pickup | No |
| Payment history | Yes | App functions (card details go to Razorpay) | No |
| Health information | Yes | App functions | No |
| Fitness information | Yes | App functions | No |
| Messages in the app | Yes | Messages with the doctor | No |
| Photos, files and documents | Yes | Profile photo, reports | No |
| Audio | Check before sending | Video visits are live; say yes if calls or voice notes are stored | No |
| Device id (notification token) | Yes | Notices | No |
| Crash logs and diagnostics | Yes | Fixing faults | Yes |

Companies that only process data for DoctorX (payments, messages, hosting) do not count as "sharing" in this form. Details a person sends to their own doctor are sent at that person's request.

## App Store: App privacy

Use the same rows. All are **linked to the person**, none is used for **tracking**. Health and Fitness go under "App Functionality" only.

## Sign-in for the reviewers

Both stores ask for a working account. Make one patient and one doctor on the live site with made-up details, and give those in the review notes. Never use a real patient.

## Test on a real phone

Remove the old test app first. It was signed with another key, so the new one cannot install over it.

- [ ] Sign up with a code, sign in, sign out, reset password
- [ ] Book, pay, cancel, and see the refund
- [ ] Join a video visit: camera, microphone, and after locking the phone
- [ ] Upload a report with the camera and from files, then open it
- [ ] Open and share a prescription PDF and a certificate PDF
- [ ] Medicine reminder arrives with the app closed
- [ ] Connect Health Connect, see steps, disconnect, delete synced data
- [ ] Doctor: today's list, patients, certificate, second opinion
- [ ] Dark theme, largest text size, slow network, no network
- [ ] Privacy policy link opens; ask for account deletion
