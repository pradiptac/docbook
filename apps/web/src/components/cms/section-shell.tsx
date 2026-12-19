import type { ReactNode } from "react";
import type { Section } from "@docbook/business-logic/page-builder";
import type { MessageKey } from "@docbook/i18n";
import { cn } from "@/lib/utils";
import { CmsText } from "./cms-text";

const SPACING = {
  compact: "py-8 sm:py-10",
  normal: "py-12 sm:py-16",
  spacious: "py-20 sm:py-28",
} as const;

export const WIDTH = {
  narrow: "max-w-3xl",
  normal: "max-w-6xl",
  wide: "max-w-7xl",
} as const;

const DEVICE = {
  all: "",
  desktop: "hidden md:block",
  mobile: "md:hidden",
} as const;

export type RenderCtx = {
  brand: string;
  preview: boolean;
  /** Section ids that are hidden or outside their schedule (preview only). */
  inactive: Set<string>;
  /** Page slug (lead forms post it back). */
  slug?: string;
  /** Template values for city × speciality pages. */
  vars?: { city?: string; speciality?: string; citySlug?: string; specialitySlug?: string };
};

/** Outer wrapper: background, spacing, anchor, device visibility and reveal. */
export function SectionShell({
  section,
  ctx,
  children,
  className,
  bleed,
}: {
  section: Section;
  ctx: RenderCtx;
  children: ReactNode;
  className?: string;
  /** Skip the inner width container (section handles its own layout). */
  bleed?: boolean;
}) {
  const d = section.design;
  const anim = d.animation !== "none";
  return (
    <section
      id={section.anchor || undefined}
      data-section-id={ctx.preview ? section.id : undefined}
      data-cms-sid={ctx.preview ? undefined : section.id}
      data-section-hidden={ctx.preview && ctx.inactive.has(section.id) ? "true" : undefined}
      data-reveal={anim ? "" : undefined}
      className={cn(
        "relative scroll-mt-20",
        d.background !== "page" && `cms-bg-${d.background}`,
        SPACING[d.spacing],
        DEVICE[section.visibility.device],
        className,
      )}
    >
      {bleed ? (
        children
      ) : (
        <div
          className={cn(
            "mx-auto w-full px-4 sm:px-6",
            WIDTH[d.width],
            d.align === "center" && "text-center",
          )}
        >
          {children}
        </div>
      )}
    </section>
  );
}

function hasText(v: unknown): boolean {
  return (
    !!v &&
    typeof v === "object" &&
    Object.values(v as Record<string, unknown>).some(
      (x) => typeof x === "string" && x.trim().length > 0,
    )
  );
}

export { hasText };

/** Eyebrow, heading and supporting text; renders nothing when all are empty. */
export function SectionHeading({
  section,
  ctx,
  titleKey = "title",
  fallbackKey,
  subtitleFallbackKey,
  action,
  className,
}: {
  section: Section;
  ctx: RenderCtx;
  titleKey?: string;
  fallbackKey?: MessageKey;
  subtitleFallbackKey?: MessageKey;
  action?: ReactNode;
  className?: string;
}) {
  const p = section.props;
  const center = section.design.align === "center";
  const showTitle = hasText(p[titleKey]) || !!fallbackKey;
  const showSubtitle = hasText(p.subtitle) || !!subtitleFallbackKey;
  if (!showTitle && !hasText(p.eyebrow) && !showSubtitle) return null;
  return (
    <div
      className={cn(
        "mb-8 flex gap-4",
        center ? "flex-col items-center text-center" : "items-end justify-between",
        className,
      )}
    >
      <div className={cn("flex flex-col gap-3", center && "items-center")}>
        {hasText(p.eyebrow) ? (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--cms-accent-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--cms-accent-ink)]">
            <CmsText value={p.eyebrow} />
          </span>
        ) : null}
        {showTitle ? (
          <h2 className="max-w-3xl font-sans text-2xl font-semibold tracking-[-0.02em] text-balance text-[var(--cms-ink)] sm:text-[32px] sm:leading-tight">
            <CmsText value={p[titleKey]} fallbackKey={fallbackKey} brand={ctx.brand} emphasis strongClassName="text-[var(--cms-accent)] font-semibold" />
          </h2>
        ) : null}
        {showSubtitle ? (
          <p className="max-w-2xl text-base text-pretty text-[var(--cms-muted)] sm:text-lg">
            <CmsText value={p.subtitle} fallbackKey={subtitleFallbackKey} brand={ctx.brand} />
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
