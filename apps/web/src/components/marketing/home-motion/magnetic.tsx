"use client";

import { useRef, type ReactNode } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { useReducedMotionSafe } from "./use-reduced-motion";

/** How far (px) the content may drift toward the pointer. */
const PULL = 10;

/**
 * Wraps a button or link so it leans toward a mouse pointer and springs
 * back on leave. Touch, keyboard and reduced-motion users get it still.
 */
export function Magnetic({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotionSafe();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 170, damping: 14, mass: 0.6 });
  const y = useSpring(my, { stiffness: 170, damping: 14, mass: 0.6 });

  return (
    <motion.span
      ref={ref}
      className={`inline-flex ${className ?? ""}`}
      style={!reduced ? { x, y } : undefined}
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== "mouse" || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        mx.set(Math.max(-1, Math.min(1, dx)) * PULL);
        my.set(Math.max(-1, Math.min(1, dy)) * PULL * 0.6);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      {children}
    </motion.span>
  );
}
