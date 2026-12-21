# DoctorX Android builds

Android app **0.11.0** (versionCode 13) for the hosted portal at https://s3.fastcp.net.

- Opens on a public home like the website's mobile view; sign-in is asked only when booking or opening personal pages
- Built locally with `expo prebuild` + Gradle `assembleRelease` (arm64-v8a, armeabi-v7a, x86_64)
- API: `EXPO_PUBLIC_API_URL=https://s3.fastcp.net`
- Signed with the debug key, for direct install (sideloading). A Play Store upload needs a release keystore.
- SHA-256: `19649a21b301ee5f16eeb0603c928169256ddbec2201f36be97f945b4396b7d0`

Install: download `docbook-0.11.0.apk` on the phone and open it (allow installs from this source). It installs over 0.10.0.
