"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Paid listing views and clicks. A card counts as seen once half of it has
 * been on screen for a second; events are batched and sent as a beacon.
 * The server keeps one view per person per day and skips bots.
 */
type Placement = "sponsored" | "featured";
type Event = { d: string; c?: string; p: Placement; t: "i" | "c" };

const queue: Event[] = [];
const seen = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;

function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  while (queue.length) {
    const events = queue.splice(0, 50);
    const body = JSON.stringify({ events });
    const sent = typeof navigator !== "undefined" && navigator.sendBeacon?.("/api/v1/reach/events", new Blob([body], { type: "application/json" }));
    if (!sent) void fetch("/api/v1/reach/events", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => null);
  }
}

function push(e: Event) {
  queue.push(e);
  if (queue.length >= 20) flush();
  else if (!timer) timer = setTimeout(flush, 2500);
}

export function trackListingClick(d: string, p: Placement, c?: string | null) {
  push({ d, p, t: "c", ...(c ? { c } : {}) });
  flush();
}

/** Returns a ref callback for a paid card; unpaid cards pass `placement` null. */
export function useListingImpression(d: string, placement: Placement | null | undefined, c?: string | null) {
  const node = useRef<Element | null>(null);
  useEffect(() => {
    const el = node.current;
    if (!el || !placement || typeof IntersectionObserver === "undefined") return;
    const key = `${placement}:${d}:${c ?? ""}`;
    if (seen.has(key)) return;
    let dwell: ReturnType<typeof setTimeout> | null = null;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          dwell ??= setTimeout(() => {
            if (seen.has(key)) return;
            seen.add(key);
            push({ d, p: placement, t: "i", ...(c ? { c } : {}) });
            io.disconnect();
          }, 1000);
        } else if (dwell) {
          clearTimeout(dwell);
          dwell = null;
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (dwell) clearTimeout(dwell);
    };
  }, [d, placement, c]);
  return useCallback((el: Element | null) => {
    node.current = el;
  }, []);
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}
