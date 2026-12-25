"use client";

import { useEffect, useRef } from "react";

/**
 * A muted background video that loads nothing until the page is shown, and
 * stays on its poster with reduced motion, data saver or a 2G connection (Plan H3).
 */
export function BgVideo({
  src,
  poster,
  className,
}: {
  src: string;
  poster?: string;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.documentElement.dataset.lite === "1") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.preload = "auto";
    void el.play().catch(() => null);
  }, []);
  return (
    <video
      ref={ref}
      aria-hidden
      className={className}
      src={src}
      poster={poster}
      preload="none"
      muted
      loop
      playsInline
    />
  );
}
