"use client";

import type { ReactNode } from "react";

type Props = {
  steps: readonly string[];
  current: string;
  statusLabel?: string;
  error?: string | null;
  children: ReactNode;
};

/** Compact mobile-first onboarding chrome: progress + step label. */
export function WizardShell({
  steps,
  current,
  statusLabel,
  error,
  children,
}: Props) {
  const index = Math.max(0, steps.indexOf(current));
  const progress = ((index + 1) / steps.length) * 100;

  return (
    <div className="flex flex-col gap-5 pb-8">
      <div className="sticky top-0 z-20 -mx-1 bg-background/95 px-1 pb-3 pt-1 backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="font-medium uppercase tracking-wide text-foreground">
            {current.replaceAll("_", " ").toLowerCase()}
          </span>
          <span>
            Step {index + 1} of {steps.length}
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
        <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">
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
