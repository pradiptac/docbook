# DoctorX mobile (Expo)

## API URL

The app reads `EXPO_PUBLIC_API_URL` at build time.

- `eas.json` sets it per build profile: `development` → `http://localhost:3000`,
  `preview` / `production` → `https://s3.fastcp.net`.
- For `expo start` on a physical device, put your machine's LAN address in
  `apps/mobile/.env.local`, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.20:3000`.
- With no value set, dev builds use `http://localhost:3000` and release builds
  use `https://s3.fastcp.net`.

## Cloud builds (EAS)

The app belongs to the Expo project `@pradiptac/docbook`; its id is in `app.json`.

```bash
cd apps/mobile
npx eas-cli@latest build -p android --profile preview   # APK for test phones
```

Raise `version` and `android.versionCode` in `app.json` before each build: EAS reads them from there.
Store steps, texts and the phone test list are in `docs/STORE_LAUNCH.md`.

## Native modules

`react-native-webview` (in-app payment page) is not in Expo Go. Use a
development build: `npx eas-cli@latest build --profile development`.

## Build an Android APK locally (no EAS)

Needs JDK 21 and the Android SDK (platform 36 and 37, build-tools 37.0.0,
NDK 27.1.12297006, CMake 3.22.1). The `android/` folder is generated and is
not committed.

```bash
cd apps/mobile
export ANDROID_HOME=/path/to/android-sdk EXPO_PUBLIC_API_URL=https://s3.fastcp.net
npx expo prebuild --platform android --clean
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

- `EXPO_PUBLIC_API_URL` is baked into the bundle at build time.
- The generated project signs release builds with the debug key. That is fine
  for installing on test phones, not for the Play Store: use an EAS build or
  your own upload keystore (never commit it) for store releases.
- To build only for real phones (smaller, faster), set
  `reactNativeArchitectures=armeabi-v7a,arm64-v8a` in `android/gradle.properties`.
- If Maven Central answers HTTP 429, point Gradle at a mirror with an init
  script in `~/.gradle/init.d/` (for example
  `https://maven-central.storage-download.googleapis.com/maven2/`).
