"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Runs inside the builder's preview iframe. Clicking a section tells the
 * builder which one to edit; the builder asks it to refresh after saves and
 * to highlight / scroll to the selected section. Links don't navigate here.
 */
export function PreviewBridge() {
  const router = useRouter();
  useEffect(() => {
    const parent = window.parent;
    if (parent === window) return;
    const origin = window.location.origin;
    let selected: string | null = null;

    const mark = (id: string | null, scroll: boolean) => {
      selected = id;
      document.querySelectorAll<HTMLElement>("[data-section-id]").forEach((el) => {
        el.dataset.selected = el.dataset.sectionId === id ? "true" : "false";
        if (scroll && el.dataset.sectionId === id) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const section = target.closest<HTMLElement>("[data-section-id]");
      const interactive = target.closest("a, button, input, select, textarea, summary, label, video, iframe");
      if (target.closest("a")) e.preventDefault();
      if (section && (!interactive || target.closest("a"))) {
        parent.postMessage({ type: "cms:select", id: section.dataset.sectionId }, origin);
        mark(section.dataset.sectionId ?? null, false);
      }
    };
    const onSubmit = (e: Event) => e.preventDefault();

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== parent) return;
      const data = e.data as { type?: string; id?: string | null; scroll?: boolean };
      if (data?.type === "cms:refresh") router.refresh();
      if (data?.type === "cms:highlight") mark(data.id ?? null, data.scroll !== false);
    };

    // Keep the outline after a refresh re-renders the sections.
    const mo = new MutationObserver(() => {
      if (selected) {
        const el = document.querySelector<HTMLElement>(`[data-section-id="${CSS.escape(selected)}"]`);
        if (el && el.dataset.selected !== "true") el.dataset.selected = "true";
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("message", onMessage);
    parent.postMessage({ type: "cms:ready" }, origin);
    return () => {
      mo.disconnect();
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("message", onMessage);
    };
  }, [router]);
  return null;
}
