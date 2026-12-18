import { version } from "../../package.json";

/**
 * Canonical version for the web app, read from `apps/web/package.json`
 * so footers stay in sync when that version changes.
 */
export const APP_VERSION = version;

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
