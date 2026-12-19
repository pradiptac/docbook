# Docbook mobile (Expo)

## API URL

The app reads `EXPO_PUBLIC_API_URL` at build time.

- `eas.json` sets it per build profile: `development` → `http://localhost:3000`,
  `preview` / `production` → `https://s3.fastcp.net`.
- For `expo start` on a physical device, put your machine's LAN address in
  `apps/mobile/.env.local`, e.g. `EXPO_PUBLIC_API_URL=http://192.168.1.20:3000`.
- With no value set, dev builds use `http://localhost:3000` and release builds
  use `https://s3.fastcp.net`.

## Before the first EAS build (owner action)

`app.json` still has a placeholder `extra.eas.projectId`
(`00000000-0000-4000-8000-000000000001`). Push registration is skipped while it
is there. Run this once, signed in to the Expo account that owns the app:

```bash
cd apps/mobile
npx eas-cli@latest init
```

It writes the real project id into `app.json`; commit that change.

## Native modules

`react-native-webview` (in-app payment page) is not in Expo Go. Use a
development build: `npx eas-cli@latest build --profile development`.
