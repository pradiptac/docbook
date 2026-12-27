"use client";

import { useEffect } from "react";
import { COLOR_THEME_COOKIE, applyColorTheme, isColorThemeId, resolveColorTheme } from "@/lib/color-themes";

/**
 * Signed-in shells only: on a device with no colour-theme cookie yet, adopt
 * the theme saved on the account (set on another device or in the app).
 */
export function ColorThemeSync() {
  useEffect(() => {
    if (document.cookie.split("; ").some((c) => c.startsWith(`${COLOR_THEME_COOKIE}=`))) return;
    let cancelled = false;
    fetch("/api/v1/me/color-theme", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { colorTheme?: string; saved?: boolean } | null) => {
        if (cancelled || !data) return;
        // Not saved yet: keep what this device shows and write the cookie so we ask once.
        applyColorTheme(
          data.saved && isColorThemeId(data.colorTheme)
            ? data.colorTheme
            : resolveColorTheme(document.documentElement.dataset.colorTheme),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
