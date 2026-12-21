"use client";

/** First-party analytics from the browser (Admin → Analytics). Fire-and-forget. */

const SID_KEY = "docbook_sid";

function sessionId(): string | null {
  try {
    let sid = sessionStorage.getItem(SID_KEY);
    if (!sid) {
      sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
      sessionStorage.setItem(SID_KEY, sid);
    }
    return sid;
  } catch {
    return null;
  }
}

function send(body: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  if ((window as Window & { __docbookTrack?: boolean }).__docbookTrack === false) return;
  const json = JSON.stringify({ ...body, sessionId: sessionId() });
  try {
    if (navigator.sendBeacon?.("/api/v1/public/track", new Blob([json], { type: "application/json" }))) return;
  } catch {
    // fall through
  }
  void fetch("/api/v1/public/track", { method: "POST", body: json, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => null);
}

/** One page view; the referrer and campaign tags are sent on the first page of a visit only. */
let lastView = { path: "", at: 0 };

export function trackPageView(path: string) {
  // One view per route change, even when an effect runs twice.
  const now = Date.now();
  if (lastView.path === path && now - lastView.at < 1500) return;
  lastView = { path, at: now };
  let first = false;
  try {
    first = !sessionStorage.getItem(SID_KEY);
  } catch {
    // ignore
  }
  const q = new URLSearchParams(window.location.search);
  let city: string | null = null;
  try {
    city = localStorage.getItem("docbook_city");
  } catch {
    // ignore
  }
  send({
    type: "pageview",
    path,
    referrer: first ? document.referrer || null : null,
    utm: q.get("utm_source") ? { source: q.get("utm_source"), medium: q.get("utm_medium"), campaign: q.get("utm_campaign") } : undefined,
    city,
    locale: document.documentElement.lang || null,
  });
}

/** A funnel step: search, doctor_view, book_start, book_done, location_shared, question_asked, app_link. */
export function trackEvent(name: string, props?: Record<string, string | number | boolean | null | undefined>) {
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props ?? {})) if (v !== null && v !== undefined) clean[k] = v;
  send({ type: "event", name, path: window.location.pathname, props: clean });
}
