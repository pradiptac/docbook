"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { motion, useAnimationFrame, useMotionValue } from "motion/react";
import { useReducedMotionSafe } from "./use-reduced-motion";
import { Pause, Play } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

type Item = { id: string; name: string; slug: string };

/** Pixels per second at full speed. */
const SPEED = 36;

/**
 * Endless strip of speciality links. Eases to a stop on hover or keyboard
 * focus, has a pause button (WCAG 2.2.2), and is a plain scrollable row for
 * visitors who prefer reduced motion.
 */
export function SpecialityTicker({ items }: { items: Item[] }) {
  const t = useT();
  const reduced = useReducedMotionSafe();
  const trackRef = useRef<HTMLUListElement>(null);
  const x = useMotionValue(0);
  const speed = useRef(1);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);
  const animate = !reduced;

  useAnimationFrame((_, delta) => {
    if (!animate) return;
    const track = trackRef.current;
    if (!track) return;
    const target = hovered || focused || paused ? 0 : 1;
    // Ease speed toward its target so stops and starts feel physical.
    speed.current += (target - speed.current) * Math.min(1, delta / 220);
    if (target === 0 && speed.current < 0.02) {
      speed.current = 0;
      return;
    }
    const half = track.scrollWidth / 2;
    if (half <= 0) return;
    let next = x.get() - (SPEED * speed.current * delta) / 1000;
    if (next <= -half) next += half;
    x.set(next);
  });

  if (items.length === 0) return null;

  const chip =
    "inline-flex h-10 shrink-0 items-center rounded-full border border-black/10 bg-white/80 px-4 text-sm font-medium whitespace-nowrap text-neutral-800 transition-colors hover:border-black/25 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950";

  if (!animate) {
    return (
      <nav
        aria-label={t("home.moreSpecialities")}
        className="mx-auto w-full max-w-6xl px-4 sm:px-6"
      >
        <ul className="flex gap-2 overflow-x-auto pb-2">
          {items.map((s) => (
            <li key={s.id}>
              <Link
                href={`/search?speciality=${encodeURIComponent(s.slug)}`}
                className={chip}
              >
                {s.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <nav
      aria-label={t("home.moreSpecialities")}
      className="relative mx-auto flex w-full max-w-6xl items-center gap-2 px-4 sm:px-6"
    >
      <div
        className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null))
            setFocused(false);
        }}
      >
        <motion.ul
          ref={trackRef}
          style={{ x }}
          className="flex w-max gap-2 py-1"
        >
          {[0, 1].map((copy) =>
            items.map((s) => (
              <li key={`${copy}-${s.id}`} aria-hidden={copy === 1 || undefined}>
                <Link
                  href={`/search?speciality=${encodeURIComponent(s.slug)}`}
                  className={chip}
                  tabIndex={copy === 1 ? -1 : undefined}
                >
                  {s.name}
                </Link>
              </li>
            )),
          )}
        </motion.ul>
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? t("home.playTicker") : t("home.pauseTicker")}
        title={paused ? t("home.playTicker") : t("home.pauseTicker")}
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-neutral-700 hover:border-black/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
      >
        {paused ? (
          <Play aria-hidden className="size-4" />
        ) : (
          <Pause aria-hidden className="size-4" />
        )}
      </button>
    </nav>
  );
}
