"use client";

import { useLayoutEffect, useRef } from "react";
import { animate, useInView } from "motion/react";
import { useReducedMotionSafe } from "./use-reduced-motion";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import type { MessageKey } from "@docbook/i18n";

export type StatItem = {
  key: string;
  value: number;
  label: MessageKey | { text: string };
  /** Typed-in figures keep their exact value and own suffix. */
  exact?: boolean;
  suffix?: string;
};

/** Rounds down to a tidy figure ("1,200+") so the count never overstates. */
function tidy(value: number): { n: number; plus: boolean } {
  if (value >= 1000)
    return { n: Math.floor(value / 100) * 100, plus: value % 100 !== 0 };
  if (value >= 100)
    return { n: Math.floor(value / 10) * 10, plus: value % 10 !== 0 };
  return { n: value, plus: false };
}

function Counter({
  value,
  label,
  exact,
  suffix,
}: {
  value: number;
  label: string;
  exact?: boolean;
  suffix?: string;
}) {
  const { locale } = useLocale();
  const ref = useRef<HTMLSpanElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduced = useReducedMotionSafe();
  const tidied = tidy(value);
  const n = exact ? value : tidied.n;
  const plus = exact ? false : tidied.plus;
  const tail = exact ? (suffix ?? "") : plus ? "+" : "";
  const started = useRef(false);
  const text = `${new Intl.NumberFormat(`${locale}-IN`).format(n)}${tail}`;

  // Server HTML holds the final number; with JS, count up once in view.
  // Writes go straight to the text node so each frame skips a React render.
  useLayoutEffect(() => {
    const el = numRef.current;
    if (!el || reduced || started.current) return;
    const fmt = new Intl.NumberFormat(`${locale}-IN`);
    if (!inView) {
      el.textContent = "0";
      return;
    }
    started.current = true;
    const controls = animate(0, n, {
      duration: Math.min(2.2, 0.9 + Math.log10(n + 1) * 0.4),
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        el.textContent = fmt.format(Math.round(v));
      },
      onComplete: () => {
        el.textContent = `${fmt.format(n)}${tail}`;
      },
    });
    return () => controls.stop();
  }, [inView, n, tail, reduced, locale]);

  return (
    <div className="flex flex-col gap-1">
      <span
        ref={ref}
        className="font-sans text-4xl font-semibold tracking-[-0.03em] text-[var(--cms-ink,#0a0a0a)] tabular-nums sm:text-5xl"
      >
        <span aria-hidden ref={numRef}>
          {text}
        </span>
        <span className="sr-only">{text}</span>
      </span>
      <span className="text-[15px] text-[var(--cms-muted,#525252)]">{label}</span>
    </div>
  );
}

export function AnimatedStats({ items }: { items: StatItem[] }) {
  const t = useT();
  const labelOf = (s: StatItem) =>
    typeof s.label === "string" ? t(s.label) : s.label.text;
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
      {items.map((s) => (
        <div key={s.key} className="rounded-2xl bg-[var(--cms-accent,#1F4FB8)]/[0.07] px-4 py-3">
          <dt className="sr-only">{labelOf(s)}</dt>
          <dd>
            <Counter value={s.value} label={labelOf(s)} exact={s.exact} suffix={s.suffix} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
