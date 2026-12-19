"use client";

import { useEffect } from "react";

type Ev = { sectionId: string; kind: "view" | "click" };

/**
 * Counts which sections visitors see and click (aggregate counters only,
 * no cookies or ids). In an A/B test it also remembers the visitor's
 * variant so they keep seeing the same version.
 */
export function CmsTracker({ slug, variant, remember }: { slug: string; variant: "a" | "b"; remember: boolean }) {
  useEffect(() => {
    if (remember) {
      document.cookie = `cms_ab_${slug}=${variant}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
    }
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;

    let queue: Ev[] = [{ sectionId: "__page", kind: "view" }];
    const seen = new Set<string>();
    const flush = () => {
      if (!queue.length) return;
      const body = JSON.stringify({ slug, variant, events: queue });
      queue = [];
      const ok = navigator.sendBeacon?.("/api/v1/cms/events", new Blob([body], { type: "text/plain" }));
      if (!ok) void fetch("/api/v1/cms/events", { method: "POST", body, keepalive: true }).catch(() => undefined);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.cmsSid;
          if (!e.isIntersecting || !id || seen.has(id)) continue;
          seen.add(id);
          queue.push({ sectionId: id, kind: "view" });
          io.unobserve(e.target);
        }
      },
      { threshold: 0.35 },
    );
    document.querySelectorAll<HTMLElement>(`[data-cms-sid]`).forEach((el) => io.observe(el));

    const onClick = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      const hit = target?.closest("a,button,summary");
      const section = hit?.closest<HTMLElement>("[data-cms-sid]");
      if (section?.dataset.cmsSid) queue.push({ sectionId: section.dataset.cmsSid, kind: "click" });
      if (hit?.tagName === "A") flush();
    };
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    const timer = window.setInterval(flush, 8000);
    const first = window.setTimeout(flush, 1500);
    return () => {
      flush();
      io.disconnect();
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      window.clearInterval(timer);
      window.clearTimeout(first);
    };
  }, [slug, variant, remember]);
  return null;
}
