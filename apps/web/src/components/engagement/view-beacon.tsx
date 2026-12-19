"use client";

import { useEffect } from "react";

/** Counts one view per profile per browser session. */
export function ViewBeacon({ kind, slug }: { kind: "doctor" | "clinic"; slug: string }) {
  useEffect(() => {
    const key = `db-view:${kind}:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* private mode: still count */
    }
    const body = JSON.stringify({ kind, slug });
    if (!navigator.sendBeacon?.("/api/v1/views", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/v1/views", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
    }
  }, [kind, slug]);
  return null;
}
