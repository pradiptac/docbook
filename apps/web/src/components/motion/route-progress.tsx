"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Thin top progress bar for App Router navigations.
 * Starts on internal link clicks; completes when the URL settles.
 */
export function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() ?? ""}`;
  const [active, setActive] = useState(false);
  const [done, setDone] = useState(false);
  const [width, setWidth] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedFor = useRef<string | null>(null);

  function clearTimers() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (hideRef.current) {
      clearTimeout(hideRef.current);
      hideRef.current = null;
    }
  }

  function start() {
    clearTimers();
    setDone(false);
    setActive(true);
    setWidth(12);
    timerRef.current = setInterval(() => {
      setWidth((w) => {
        if (w >= 88) return w;
        const step = w < 40 ? 8 : w < 70 ? 4 : 1.5;
        return Math.min(88, w + step);
      });
    }, 200);
  }

  function complete() {
    clearTimers();
    setWidth(100);
    setDone(true);
    hideRef.current = setTimeout(() => {
      setActive(false);
      setDone(false);
      setWidth(0);
    }, 280);
  }

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }
      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      const nextKey = `${url.pathname}?${url.searchParams.toString()}`;
      const currentKey = `${window.location.pathname}?${window.location.search.slice(1)}`;
      if (nextKey === currentKey) return;
      startedFor.current = nextKey;
      start();
    };

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimers();
    };
    // Listener is attached once; start/clearTimers only touch refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!active && !startedFor.current) return;
    startedFor.current = null;
    complete();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- complete on route settle only
  }, [routeKey]);

  if (!active && width === 0) return null;

  return (
    <div
      className="db-route-progress"
      data-active={active || undefined}
      data-done={done || undefined}
      style={{ ["--db-route-progress" as string]: `${width}%` }}
      aria-hidden
    />
  );
}
