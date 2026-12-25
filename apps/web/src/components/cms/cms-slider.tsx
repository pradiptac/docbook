"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

/**
 * Scroll-snap slider for the CMS "Slider" section. Swipe, arrows and dots
 * all move the same native scroller, so it works without JS too. Autoplay
 * waits while the pointer or focus is inside, while it is off screen, when
 * the visitor paused it, and never runs with reduced motion.
 */
export function CmsSlider({
  children,
  layout,
  autoplay,
  interval,
  label,
}: {
  children: ReactNode;
  layout: "single" | "cards";
  autoplay: boolean;
  interval: number;
  label?: string;
}) {
  const t = useT();
  const slides = Children.toArray(children);
  const count = slides.length;
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Plan H3: no auto-advance on data saver or a 2G connection either.
    const sync = () => setReduced(mq.matches || document.documentElement.dataset.lite === "1");
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const go = useCallback(
    (i: number) => {
      const el = track.current;
      if (!el || !count) return;
      const next = ((i % count) + count) % count;
      const item = el.children[next] as HTMLElement | undefined;
      if (!item) return;
      // At the end of a card row the scroller cannot move further: wrap.
      const max = el.scrollWidth - el.clientWidth;
      const left = Math.min(item.offsetLeft - (el.children[0] as HTMLElement).offsetLeft, max);
      el.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
    },
    [count, reduced],
  );

  const onScroll = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const first = el.children[0] as HTMLElement | undefined;
    if (!first) return;
    const step = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
    const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
    setIndex(atEnd && layout === "cards" ? count - 1 : Math.round(el.scrollLeft / step));
  }, [count, layout]);

  const running = autoplay && !paused && !holding && visible && !reduced && count > 1;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      go(index + 1);
    }, Math.max(3, interval) * 1000);
    return () => window.clearInterval(id);
  }, [running, interval, index, go]);

  if (!count) return null;

  return (
    <div
      className="relative"
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onPointerEnter={() => setHolding(true)}
      onPointerLeave={() => setHolding(false)}
      onFocusCapture={() => setHolding(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHolding(false);
      }}
    >
      <ul
        ref={track}
        onScroll={onScroll}
        className={cn(
          "db-slider-track flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain",
          layout === "single" ? "gap-4" : "-mx-4 gap-4 scroll-px-4 px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6",
        )}
      >
        {slides.map((slide, i) => (
          <li
            key={i}
            aria-roledescription="slide"
            aria-label={`${i + 1} / ${count}`}
            className={cn(
              "shrink-0 snap-start",
              layout === "single" ? "w-full" : "w-[84%] sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.7rem)]",
            )}
          >
            {slide}
          </li>
        ))}
      </ul>

      {count > 1 ? (
        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label={t("home.prevItem")}
            className="inline-flex size-9 items-center justify-center rounded-full bg-white text-[var(--cms-ink)] ring-1 ring-black/10 transition-colors hover:bg-[var(--cms-accent-soft)]"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <div className="flex items-center gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => go(i)}
                aria-label={t("home.goToSlide", { n: i + 1 })}
                aria-current={i === index ? "true" : undefined}
                className="group inline-flex h-6 items-center px-0.5"
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-colors duration-200",
                    i === index ? "w-6 bg-[var(--cms-accent)]" : "w-1.5 bg-[var(--cms-ink)]/20 group-hover:bg-[var(--cms-ink)]/40",
                  )}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label={t("home.nextItem")}
            className="inline-flex size-9 items-center justify-center rounded-full bg-white text-[var(--cms-ink)] ring-1 ring-black/10 transition-colors hover:bg-[var(--cms-accent-soft)]"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
          {autoplay && !reduced ? (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? t("home.playSlides") : t("home.pauseSlides")}
              className="inline-flex size-9 items-center justify-center rounded-full text-[var(--cms-muted)] transition-colors hover:text-[var(--cms-ink)]"
            >
              {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
