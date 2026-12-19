"use client";

import { useRef, type ReactNode } from "react";

/**
 * Pointer-following glow on the borders of every tile in a grid (the light
 * spills onto neighbours, too). Purely decorative: CSS reads --mx/--my on
 * each `.db-flash` child; touch and keyboard users see the plain tiles.
 */
export function FlashlightGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  return (
    <div
      ref={ref}
      className={className}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const { clientX, clientY } = e;
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          ref.current
            ?.querySelectorAll<HTMLElement>(".db-flash")
            .forEach((el) => {
              const r = el.getBoundingClientRect();
              el.style.setProperty("--mx", `${clientX - r.left}px`);
              el.style.setProperty("--my", `${clientY - r.top}px`);
            });
        });
      }}
      onPointerLeave={() => {
        cancelAnimationFrame(frame.current);
        ref.current
          ?.querySelectorAll<HTMLElement>(".db-flash")
          .forEach((el) => {
            el.style.removeProperty("--mx");
            el.style.removeProperty("--my");
          });
      }}
    >
      {children}
    </div>
  );
}
