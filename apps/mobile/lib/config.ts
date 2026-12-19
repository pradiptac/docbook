/**
 * API origin. Set EXPO_PUBLIC_API_URL per build profile (see eas.json `env`)
 * or in a local `.env` (e.g. your LAN IP for a physical device).
 * Without it, dev builds use localhost and release builds use production.
 */
const PRODUCTION_API_URL = "https://s3.fastcp.net";

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL?.trim() ||
  (__DEV__ ? "http://localhost:3000" : PRODUCTION_API_URL)
).replace(/\/+$/, "");
