# Store forms for phone sync

Text to copy into Google Play Console and App Store Connect for the health tracker's phone sync (app 0.33.0 and later). Rules checked on 02/01/2027; read the store pages again before you send the forms, because they change.

Keep "Health tracker: phone sync" off in Admin → Settings until both stores have approved.

## Before you send anything

1. The privacy policy must be a public web page (not a PDF), and the same page must be linked in the store listing and reachable from the app.
2. Add the paragraph below to it.
3. iPhone: turn on the HealthKit capability for `in.docbook.app` in the Apple developer account.
4. Android: the app now needs Android 8 or later (it was Android 7). Health Connect is part of Android 14 and later; on older phones people install it from Google Play.

## Paragraph for the privacy policy

> **Health data from your phone.** If you connect Health Connect (Android) or Apple Health (iPhone), DoctorX reads only the kinds of data you turn on: steps, distance, active calories, workouts, heart rate, resting heart rate, sleep, weight, blood pressure and blood sugar. We use it to show your activity next to your readings, for your goals, and for care points. Heart rate is kept as the lowest, average and highest of each hour. If you turn on sharing for a doctor, that doctor sees a weekly summary (average steps, active minutes and days, resting heart rate, sleep and readings outside your targets) until you turn it off. We never write to your phone's health app, never use this data for advertising, and never sell it or give it to others for advertising or data mining. You can disconnect at any time and delete everything your phone sent on the Activity page, in the app or on the website.

Weight, blood pressure and blood sugar that come from the phone are saved with your other readings, so the doctors you already let see your readings can see them too. Say so in the policy if your policy describes what doctors see.

## Google Play: Health apps declaration

Policy and programs → App content → Health apps. Choose the health features that fit the whole DoctorX app, and add activity and fitness tracking. Then give a reason for each permission:

| Permission | Reason |
|---|---|
| `READ_STEPS` | Shows steps for each day on the Activity page and counts them for a daily steps goal the patient sets. |
| `READ_DISTANCE` | Shows the distance walked for each day on the Activity page. |
| `READ_ACTIVE_CALORIES_BURNED` | Shows active calories for each day on the Activity page. |
| `READ_EXERCISE` | Lists workouts and counts active minutes for a weekly goal the patient sets. |
| `READ_HEART_RATE` | Shows the day's lowest and highest heart rate next to blood pressure and other readings. |
| `READ_RESTING_HEART_RATE` | Shows the change in resting heart rate over 7, 30 and 90 days. |
| `READ_SLEEP` | Shows hours slept next to readings on the same days. |
| `READ_WEIGHT` | Optional, off until the patient turns it on. Saves scale readings with the patient's other weight readings. |
| `READ_BLOOD_PRESSURE` | Optional, off until the patient turns it on. Saves home blood pressure readings with the patient's others. |
| `READ_BLOOD_GLUCOSE` | Optional, off until the patient turns it on. Saves glucose meter readings with the patient's others. |

No write, background or history permission is asked for. Update the Data safety form too: health info and fitness info are collected, optional, sent encrypted, and can be deleted by the user.

## App Store Connect

- **Purpose text** (already in the app): "DoctorX reads the steps, workouts, heart rate, sleep and other readings you choose, to show them on your Activity page. It never changes your health data."
- **App Privacy:** Health and Fitness, linked to the user, used for app functionality only, not for tracking.
- **Note for the reviewer:** "Apple Health is optional. Sign in as the test patient, open More → Activity, and choose Connect under Phone health app. The app only reads. Disconnect and Delete synced data are on the same card."

## Pages to check again

- https://developer.android.com/health-and-fitness/health-connect/publish
- https://support.google.com/googleplay/android-developer/answer/14738291
- https://support.google.com/googleplay/android-developer/answer/16679511
- https://developer.apple.com/app-store/review/guidelines/ (5.1.3, Health and Health Research)
