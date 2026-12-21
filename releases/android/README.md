# Docbook Android builds

Android app **0.10.0** (versionCode 12) for the hosted portal at https://s3.fastcp.net.

- Built locally with `expo prebuild` + Gradle `assembleRelease` (arm64-v8a, armeabi-v7a, x86_64)
- API: `EXPO_PUBLIC_API_URL=https://s3.fastcp.net`
- Signed with the debug key, for direct install (sideloading). A Play Store upload needs a release keystore.
- SHA-256: `0fd18b2359e7af6152bc04cde022949c99be04bebe85a3785415c0ba7213d7fd`

Install: download `docbook-0.10.0.apk` on the phone and open it (allow installs from this source).
