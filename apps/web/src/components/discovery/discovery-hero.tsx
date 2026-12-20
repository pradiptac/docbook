import type { ReactNode } from "react";
import { MedicalArt, type MedicalArtName } from "@/components/illustrations/medical-art";
import { MedicalMotion, type MotionName } from "@/components/illustrations/medical-motion";

/** Calm page header for public directory pages, with an optional medical illustration on the right. */
export function DiscoveryHero({
  eyebrow,
  title,
  subtitle,
  children,
  art,
  motion,
}: {
  art?: MedicalArtName;
  /** Looping motion graphic; takes the place of `art`. */
  motion?: MotionName;
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="uv-fade-up relative overflow-hidden rounded-3xl border border-border bg-card px-5 py-7 sm:px-8 sm:py-9">
      <div className={art || motion ? "grid items-center gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]" : undefined}>
      <div className="relative flex min-w-0 flex-col gap-3">
        {eyebrow ? (
          <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-ink">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="max-w-3xl font-sans text-[28px] font-semibold leading-tight tracking-[-0.02em] text-balance text-foreground sm:text-4xl">
          {title}
        </h1>
        {subtitle ? <p className="max-w-2xl text-pretty text-[15px] text-muted-foreground sm:text-base">{subtitle}</p> : null}
        {children ? <div className="mt-2">{children}</div> : null}
      </div>
      {motion ? (
        <MedicalMotion name={motion} className="order-first mx-auto max-w-[11rem] sm:order-none sm:max-w-none" />
      ) : art ? (
        <MedicalArt name={art} className="order-first mx-auto max-w-[11rem] sm:order-none sm:max-w-none" />
      ) : null}
      </div>
    </header>
  );
}
