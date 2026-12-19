"use client";

import { AnimatedStats } from "@/components/marketing/home-motion/animated-stats";
import { useCmsText } from "./cms-text";

/** Typed-in figures with localized labels. */
export function ManualStats({ items }: { items: Array<Record<string, unknown>> }) {
  const pick = useCmsText();
  return (
    <AnimatedStats
      items={items.map((it, i) => ({
        key: typeof it._id === "string" ? it._id : String(i),
        value: typeof it.value === "number" ? it.value : 0,
        label: { text: pick(it.label) },
        exact: true,
        suffix: typeof it.suffix === "string" ? it.suffix : "",
      }))}
    />
  );
}
