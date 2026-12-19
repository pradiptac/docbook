"use client";

import { useRef, useState, type ReactNode } from "react";
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
} from "motion/react";
import { useReducedMotionSafe } from "./use-reduced-motion";

/**
 * "How it works" stepper: a line draws from step 1 to step 3 as the section
 * scrolls through the viewport, and each step's number lights up once the
 * line reaches it. Without JS or with reduced motion, all steps show as done.
 */
export function StepsProgress({
  steps,
}: {
  steps: Array<{ key: string; content: ReactNode }>;
}) {
  const ref = useRef<HTMLOListElement>(null);
  const reduced = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 85%", "end 55%"],
  });
  const progress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 30,
    mass: 0.4,
  });
  const [reached, setReached] = useState(steps.length);
  const animate = !reduced;

  useMotionValueEvent(progress, "change", (p) => {
    if (!animate) return;
    const n = steps.length;
    // Step i is reached when the line gets to its column (0, 0.5, 1 for three).
    let count = 0;
    for (let i = 0; i < n; i++)
      if (p >= (n === 1 ? 0 : i / (n - 1)) - 0.02) count = i + 1;
    setReached(Math.max(1, count));
  });

  return (
    <ol ref={ref} className="relative grid gap-8 sm:grid-cols-3 sm:gap-6">
      <div
        aria-hidden
        className="pointer-events-none absolute top-4 left-4 hidden h-0.5 w-[calc((100%-3rem)*2/3+3rem)] -translate-y-1/2 rounded-full bg-black/10 sm:block"
      >
        <motion.div
          className="h-full origin-left rounded-full bg-[var(--cms-accent,#0a0a0a)]"
          style={{ scaleX: animate ? progress : 1 }}
        />
      </div>
      {steps.map((step, i) => {
        const done = !animate || i < reached;
        return (
          <li key={step.key} className="relative flex flex-col gap-3">
            <span
              className={`relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-500 ${
                done
                  ? "scale-100 bg-[var(--cms-accent,#0a0a0a)] text-white shadow-[0_0_0_6px_var(--cms-canvas,#F8F4ED)]"
                  : "scale-90 bg-white text-neutral-500 shadow-[0_0_0_6px_var(--cms-canvas,#F8F4ED)] ring-1 ring-black/15"
              }`}
            >
              {i + 1}
            </span>
            <div
              className={`flex flex-col gap-3 transition-opacity duration-500 ${done ? "opacity-100" : "opacity-55"}`}
            >
              {step.content}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
