"use client";

import type { ReactNode } from "react";
import { useT } from "@/components/i18n/locale-provider";

type Props = {
  /** Localized step labels in order (same length/order as step ids). */
  stepLabels: readonly string[];
  /** Zero-based index of the current step. */
  stepIndex: number;
  statusLabel?: string;
  error?: string | null;
  children: ReactNode;
};

/** Compact mobile-first onboarding chrome: progress + step label. */
export function WizardShell({
  stepLabels,
  stepIndex,
  statusLabel,
  error,
  children,
}: Props) {
  const t = useT();
  const index = Math.min(Math.max(0, stepIndex), Math.max(0, stepLabels.length - 1));
  const progress =
    stepLabels.length > 0 ? ((index + 1) / stepLabels.length) * 100 : 0;
  const currentLabel = stepLabels[index] ?? "";

  return (
    <div className="flex flex-col gap-5 pb-8">
      <div className="sticky top-0 z-20 -mx-1 bg-background/95 px-1 pb-3 pt-1 backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="font-medium uppercase tracking-wide text-foreground">
            {currentLabel}
          </span>
          <span>
            {t("auth.stepOf", {
              current: index + 1,
              total: stepLabels.length,
            })}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-border/70">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        {statusLabel ? (
          <p className="mt-2 text-xs text-muted-foreground">{statusLabel}</p>
        ) : null}
      </div>

      {error ? (
        <p
          className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {children}
    </div>
  );
}

export function WizardActions({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="sticky bottom-0 z-20 -mx-1 border-t border-border/60 bg-background/95 px-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}
