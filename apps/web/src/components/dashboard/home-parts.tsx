import type { ReactNode } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  Clock,
  Hash,
  type LucideIcon,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDate, fmtTime } from "@/lib/status";
import { HUE_TILE, hueAt, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

export type QuickAction = {
  href: string;
  label: string;
  icon: LucideIcon;
  hue: Hue;
};

/** Up to two initials for a person's name ("Asha Rao" -> "AR"). */
export function initialsOf(
  name: string | null | undefined,
  fallback = "P",
): string {
  return (
    (name ?? "")
      .replace(/^dr\.?\s+/i, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || fallback
  );
}

/** Rounded initials tile in a calm hue, picked from the name. */
export function InitialsAvatar({
  name,
  size = "md",
  className,
}: {
  name: string | null | undefined;
  size?: "md" | "lg";
  className?: string;
}) {
  const seed = [...(name ?? "")].reduce((n, c) => n + c.charCodeAt(0), 0);
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center font-semibold",
        size === "lg"
          ? "size-14 rounded-2xl text-lg"
          : "size-10 rounded-xl text-sm",
        HUE_TILE[hueAt(seed)],
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

/** Teal pill with a date or time ("27/12/2026", "10:30 am"). */
export function TimePill({
  kind,
  value,
}: {
  kind: "date" | "time";
  value: Date | string;
}) {
  const Icon = kind === "date" ? CalendarDays : Clock;
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-[13px] font-medium text-brand-ink tabular-nums">
      <Icon className="size-3.5" aria-hidden />
      {kind === "date" ? fmtDate(value) : fmtTime(value)}
    </span>
  );
}

/** The next patient in today's queue: avatar, name, date and time pills, status. */
export function NextUpCard({
  title,
  href,
  linkLabel,
  emptyText,
  next,
  className,
}: {
  title: string;
  href: string;
  linkLabel: string;
  emptyText: string;
  next: {
    name: string;
    startsAt: Date | string;
    status: string;
    detail?: string | null;
    tokenNumber?: number | null;
  } | null;
  className?: string;
}) {
  return (
    <section
      className={cn("uv-panel flex flex-col gap-4 p-4 sm:p-5", className)}
      aria-label={title}
    >
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <Link href={href} className="text-sm font-medium text-brand">
          {linkLabel}
        </Link>
      </div>
      {next ? (
        <>
          <div className="flex items-center gap-3.5">
            <InitialsAvatar name={next.name} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold">{next.name}</p>
              {next.detail ? (
                <p className="truncate text-sm text-muted-foreground">
                  {next.detail}
                </p>
              ) : null}
            </div>
            <StatusBadge status={next.status} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <TimePill kind="date" value={next.startsAt} />
            <TimePill kind="time" value={next.startsAt} />
            {next.tokenNumber != null ? (
              <span className="inline-flex h-8 items-center gap-1 rounded-full bg-muted px-3 text-[13px] font-medium tabular-nums">
                <Hash className="size-3.5" aria-hidden />
                {next.tokenNumber}
              </span>
            ) : null}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      )}
    </section>
  );
}

/** Grid of coloured quick-action tiles: icon tile beside the label. */
export function QuickActionsGrid({
  title,
  items,
  className,
  footer,
}: {
  title: string;
  items: QuickAction[];
  className?: string;
  footer?: ReactNode;
}) {
  return (
    <section
      className={cn("flex min-w-0 flex-col gap-3", className)}
      aria-label={title}
    >
      <h2 className="text-base font-semibold">{title}</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                className="uv-panel flex h-full min-h-16 min-w-0 items-center gap-3 p-3 transition-shadow hover:shadow-med"
              >
                <span
                  className={`inline-flex size-10 shrink-0 items-center justify-center rounded-2xl ${HUE_TILE[item.hue]}`}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 text-sm leading-5 font-medium">
                  {item.label}
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground max-sm:hidden"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ul>
      {footer}
    </section>
  );
}
