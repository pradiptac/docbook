"use client";

import { useState, type ReactNode } from "react";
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
  const [prevStep, setPrevStep] = useState(stepIndex);
  const [direction, setDirection] = useState<"db-step-forward" | "db-step-back">("db-step-forward");
  if (stepIndex !== prevStep) {
    setDirection(stepIndex > prevStep ? "db-step-forward" : "db-step-back");
    setPrevStep(stepIndex);
  }

  return (
    <div className="flex flex-col gap-5 pb-8">
      <div className="sticky top-0 z-20 -mx-1 border-b border-foreground/5 bg-background/95 px-1 pb-4 pt-1 backdrop-blur-md">
        <NumberedStepper labels={stepLabels} current={stepIndex} />
        {statusLabel ? (
          <p className="mt-3 text-sm text-muted-foreground">{statusLabel}</p>
        ) : null}
        <div
          className="mt-3 h-1 overflow-hidden rounded-full bg-foreground/6"
          aria-hidden
        >
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-[310ms] ease-[var(--ease-move)]"
            style={{
              width: `${((stepIndex + 1) / Math.max(stepLabels.length, 1)) * 100}%`,
            }}
          />
        </div>
      </div>

      <div className={`db-collapse ${error ? "is-open" : ""}`} data-open={Boolean(error)}>
        <div className="db-collapse-inner">
          {error ? (
            <p
              key={error}
              className="db-shake mb-0 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>
      </div>

      <div key={stepIndex} className={direction}>
        {children}
      </div>
    </div>
  );
}

export function WizardActions({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="sticky bottom-0 z-20 -mx-1 border-t border-foreground/5 bg-background/95 px-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
      <div className="flex flex-col gap-2">{children}</div>
    </div>
  );
}
