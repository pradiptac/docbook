"use client";

import type { ReactNode } from "react";
import { NumberedStepper } from "./numbered-stepper";

type Props = {
  /** Localized step labels in order (same length/order as step ids). */
  stepLabels: readonly string[];
  /** Zero-based index of the current step. */
  stepIndex: number;
  statusLabel?: string;
  error?: string | null;
  children: ReactNode;
};

/** Onboarding chrome: numbered stepper, status line and inline error. */
export function WizardShell({
  stepLabels,
  stepIndex,
  statusLabel,
  error,
  children,
}: Props) {
  return (
    <div className="flex flex-col gap-5 pb-8">
      <div className="sticky top-0 z-20 -mx-1 border-b border-black/5 bg-white/95 px-1 pb-4 pt-1 backdrop-blur-md">
        <NumberedStepper labels={stepLabels} current={stepIndex} />
        {statusLabel ? (
          <p className="mt-3 text-sm text-neutral-600">{statusLabel}</p>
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
    <div className="sticky bottom-0 z-20 -mx-1 border-t border-black/5 bg-white/95 px-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}
