"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/track";

/** Sends one funnel event when the page shows (e.g. doctor_view on a profile). */
export function TrackOnMount({ name, props }: { name: string; props?: Record<string, string | number | boolean | null> }) {
  const key = JSON.stringify(props ?? {});
  useEffect(() => {
    // Wait a tick so the page-view beacon from the analytics component goes first.
    const t = window.setTimeout(() => trackEvent(name, JSON.parse(key) as Record<string, string | number | boolean | null>), 300);
    return () => window.clearTimeout(t);
  }, [name, key]);
  return null;
}
