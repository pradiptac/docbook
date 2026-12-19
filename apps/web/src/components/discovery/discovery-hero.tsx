import type { ReactNode } from "react";

/** Calm page header for public directory pages: soft brand wash, no imagery. */
export function DiscoveryHero({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="uv-fade-up relative overflow-hidden rounded-3xl border border-border bg-card px-5 py-7 sm:px-8 sm:py-9">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand-soft blur-2xl"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-28 left-1/3 size-64 rounded-full bg-info-soft opacity-70 blur-2xl"
      />
      <div className="relative flex flex-col gap-3">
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
    </header>
  );
}
