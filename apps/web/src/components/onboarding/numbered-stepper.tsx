"use client";

import { Check } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

/**
 * Numbered progress for multi-step forms. Phones show the current step name;
 * wider screens label every step.
 */
export function NumberedStepper({
  labels,
  current,
}: {
  labels: readonly string[];
  current: number;
}) {
  const t = useT();
  const index = Math.min(Math.max(0, current), Math.max(0, labels.length - 1));
  return (
    <nav aria-label="Progress" className="flex flex-col gap-3">
      <p className="text-sm text-neutral-700 sm:hidden">
        <span className="font-semibold text-neutral-950 capitalize">{labels[index]}</span>
        <span className="text-neutral-500">
          {" "}
          ({t("auth.stepOf", { current: index + 1, total: labels.length })})
        </span>
      </p>
      <ol className="flex items-start">
        {labels.map((label, i) => {
          const done = i < index;
          const active = i === index;
          return (
            <li
              key={`${i}-${label}`}
              className="relative flex flex-1 flex-col items-center gap-2 last:flex-none sm:last:flex-1"
              aria-current={active ? "step" : undefined}
            >
              {i < labels.length - 1 ? (
                <span
                  aria-hidden
                  className={`absolute left-[calc(50%+1.125rem)] right-[calc(-50%+1.125rem)] top-4 h-px ${
                    done ? "bg-neutral-950" : "bg-black/15"
                  } max-sm:left-9 max-sm:right-1`}
                />
              ) : null}
              <span
                className={`relative inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                  active
                    ? "bg-neutral-950 text-white"
                    : done
                      ? "bg-neutral-950 text-white"
                      : "border border-black/20 bg-white text-neutral-600"
                } max-sm:self-start`}
              >
                {done ? <Check className="size-4" aria-hidden /> : i + 1}
                <span className="sr-only">
                  {done ? " (done)" : active ? " (current)" : ""}
                </span>
              </span>
              <span
                className={`hidden px-1 text-center text-sm leading-tight capitalize sm:block ${
                  active ? "font-semibold text-neutral-950" : "text-neutral-600"
                }`}
              >
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
