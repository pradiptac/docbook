import { version } from "../../package.json";

/**
 * Version shown in footers: major.minor from `apps/web/package.json`, and a
 * build number (set at build time in next.config.ts) as the last part, so
 * every deployment shows a higher version. Without a build number (tests,
 * dev) it is the package version.
 */
export function composeAppVersion(
  pkgVersion: string,
  build: string | undefined,
): string {
  const b = build?.trim();
  if (!b || !/^\d+$/.test(b)) return pkgVersion;
  const [major = "0", minor = "0"] = pkgVersion.split(".");
  return `${major}.${minor}.${b}`;
}

export const APP_VERSION = composeAppVersion(
  version,
  process.env.NEXT_PUBLIC_APP_BUILD,
);
export const APP_COMMIT = process.env.NEXT_PUBLIC_APP_COMMIT?.trim() || null;

export const SOFTWARE_COPYRIGHT_YEAR = "2026";
export const SOFTWARE_VENDOR = "Altis Infonet Private Limited";
export const SOFTWARE_VENDOR_URL = "https://www.altisinfonet.com/";

export function formatAppVersion(appVersion: string = APP_VERSION): string {
  return `v${appVersion}`;
}

/** Plain-text copyright line. The vendor name is linked in the footer UI. */
export function softwareCopyrightLine(): string {
  return `© ${SOFTWARE_COPYRIGHT_YEAR} ${SOFTWARE_VENDOR}. All rights reserved.`;
}
