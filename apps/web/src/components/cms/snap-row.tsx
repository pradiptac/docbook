"use client";

import { useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";

/** Horizontal scroll-snap row with previous/next buttons (swipe on phones). */
export function SnapRow({ children, labelKey, brand }: { children: ReactNode; labelKey: MessageKey; brand: string }) {
  const t = useT();
  const label = t(labelKey, { brand });
  const ref = useRef<HTMLDivElement>(null);
  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.8), behavior: "smooth" });
  };
  const btn =
    "inline-flex size-10 items-center justify-center rounded-full bg-white text-[var(--cms-ink)] shadow-sm ring-1 ring-black/10 transition hover:text-[var(--cms-accent)] hover:ring-[var(--cms-accent)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cms-accent)]";
  return (
    <div className="relative">
      <div
        ref={ref}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="cms-snap -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth scroll-px-4 px-4 pb-4 focus-visible:outline-none"
      >
        {children}
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className={btn} onClick={() => go(-1)} aria-label={t("home.prevItem")}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button type="button" className={btn} onClick={() => go(1)} aria-label={t("home.nextItem")}>
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
