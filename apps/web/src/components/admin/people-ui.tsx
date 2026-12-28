import type { ReactNode } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Ban,
  CircleDashed,
  CircleX,
  Clock,
  FileClock,
  Link2,
  Mail,
  PauseCircle,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { HUE_INK, HUE_TILE, hueFor, type Hue } from "@/lib/hues";
import { humanizeEnum } from "@/lib/status";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/format-ist";

/**
 * Shared colour language for the admin people pages (patients, doctors,
 * clinics). See docs/plans/admin-people-colour-plan.md.
 */
export type EntityKind = "patient" | "doctor" | "clinic" | "admin" | "staff";

export const KIND_HUE: Record<EntityKind, Hue> = {
  patient: "sky",
  doctor: "teal",
  clinic: "lavender",
  admin: "peach",
  staff: "mint",
};

export const ROLE_KIND: Record<string, EntityKind> = {
  PATIENT: "patient",
  DOCTOR: "doctor",
  CLINIC_OWNER: "clinic",
  CLINIC_STAFF: "staff",
  DOCTOR_ASSISTANT: "staff",
  TOURISM_COORDINATOR: "staff",
  TOURISM_PARTNER: "staff",
  SUPER_ADMIN: "admin",
};

const ROLE_LABEL: Record<string, string> = {
  PATIENT: "Patient",
  DOCTOR: "Doctor",
  CLINIC_OWNER: "Clinic owner",
  CLINIC_STAFF: "Clinic staff",
  DOCTOR_ASSISTANT: "Doctor's assistant",
  TOURISM_COORDINATOR: "Tourism coordinator",
  TOURISM_PARTNER: "Travel partner",
  SUPER_ADMIN: "Super admin",
};

export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").replace(/^dr\.?\s+/i, "").split(/[\s@._-]+/).filter(Boolean);
  return (parts.slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?").slice(0, 2);
}

const AVATAR_SIZE = {
  sm: "size-8 rounded-lg text-xs",
  md: "size-10 rounded-xl text-sm",
  lg: "size-14 rounded-2xl text-lg",
} as const;

/** Initials (or photo) in a tile coloured by what the entity is. */
export function EntityAvatar({
  name,
  kind,
  hue,
  src,
  size = "md",
  className,
}: {
  name: string | null | undefined;
  kind?: EntityKind;
  /** Overrides the kind colour. */
  hue?: Hue;
  src?: string | null;
  size?: keyof typeof AVATAR_SIZE;
  className?: string;
}) {
  const tone = hue ?? (kind ? KIND_HUE[kind] : hueFor(name ?? ""));
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- small avatar from storage
    return <img src={src} alt="" className={cn("shrink-0 object-cover", AVATAR_SIZE[size], className)} />;
  }
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center font-semibold", AVATAR_SIZE[size], HUE_TILE[tone], className)}
    >
      {initialsOf(name)}
    </span>
  );
}

type StatusLook = { hue: Hue | "muted"; icon: LucideIcon; label?: string };

/** Verification, association and account states → hue and icon. */
const STATUS_LOOK: Record<string, StatusLook> = {
  APPROVED: { hue: "mint", icon: BadgeCheck },
  ACTIVE: { hue: "mint", icon: BadgeCheck },
  VERIFIED: { hue: "mint", icon: BadgeCheck },
  PENDING: { hue: "amber", icon: Clock, label: "Awaiting review" },
  UNDER_REVIEW: { hue: "amber", icon: FileClock, label: "In review" },
  REQUESTED: { hue: "amber", icon: Clock },
  INVITED: { hue: "sky", icon: Mail },
  DRAFT: { hue: "muted", icon: CircleDashed },
  REJECTED: { hue: "rose", icon: CircleX },
  SUSPENDED: { hue: "rose", icon: PauseCircle },
  BANNED: { hue: "rose", icon: Ban },
  ENDED: { hue: "muted", icon: Link2 },
  CANCELLED: { hue: "muted", icon: CircleX },
  EXPIRED: { hue: "muted", icon: Clock },
};

/** Status chip with an icon, in the people-pages palette. */
export function PeopleStatus({ status, label }: { status: string; label?: string }) {
  const look = STATUS_LOOK[status] ?? { hue: "muted" as const, icon: CircleDashed };
  const Icon = look.icon;
  return (
    <Badge tone={look.hue} data-status={status} className="h-6 gap-1 px-2">
      <Icon className="size-3.5" aria-hidden />
      {label ?? look.label ?? humanizeEnum(status)}
    </Badge>
  );
}

/** Coloured role chips (Patient, Doctor, Clinic owner …). */
export function RoleChips({ roles, className }: { roles: readonly string[]; className?: string }) {
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {roles.map((r) => {
        const kind = ROLE_KIND[r];
        return (
          <Badge key={r} tone={kind ? KIND_HUE[kind] : "neutral"}>
            {ROLE_LABEL[r] ?? humanizeEnum(r)}
          </Badge>
        );
      })}
    </span>
  );
}

/** Chips coloured by their own text, so a name always gets the same colour. */
export function ChipList({
  items,
  max = 3,
  empty = "—",
  className,
}: {
  items: readonly string[];
  max?: number;
  empty?: ReactNode;
  className?: string;
}) {
  if (items.length === 0) return <span className="text-muted-foreground">{empty}</span>;
  const shown = items.slice(0, max);
  const rest = items.length - shown.length;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {shown.map((it) => (
        <Badge key={it} tone={hueFor(it)}>
          {it}
        </Badge>
      ))}
      {rest > 0 ? (
        <Badge tone="neutral" title={items.slice(max).join(", ")}>
          +{rest}
        </Badge>
      ) : null}
    </span>
  );
}

/** A small icon + number for table cells (appointments, clinics, staff). */
export function MiniStat({
  icon: Icon,
  value,
  label,
  hue = "teal",
}: {
  icon: LucideIcon;
  value: ReactNode;
  label?: string;
  hue?: Hue;
}) {
  const zero = value === 0 || value === "0";
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums" title={label}>
      <span className={cn("inline-flex size-6 items-center justify-center rounded-md", zero ? "bg-muted text-muted-foreground" : HUE_TILE[hue])}>
        <Icon className="size-3.5" aria-hidden />
      </span>
      <span className={cn("font-medium", zero && "text-muted-foreground")}>{value}</span>
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}

const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "3 days ago", with the full date on hover. `now` comes from the caller to keep renders pure. */
export function RelativeDate({ date, now }: { date: string | Date; now: number }) {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = (d.getTime() - now) / 1000;
  const abs = Math.abs(diff);
  const [n, unit]: [number, Intl.RelativeTimeFormatUnit] =
    abs < 3600 ? [Math.round(diff / 60), "minute"]
    : abs < 86400 ? [Math.round(diff / 3600), "hour"]
    : abs < 86400 * 30 ? [Math.round(diff / 86400), "day"]
    : abs < 86400 * 365 ? [Math.round(diff / (86400 * 30)), "month"]
    : [Math.round(diff / (86400 * 365)), "year"];
  return (
    <time dateTime={d.toISOString()} title={formatDate(d)} className="whitespace-nowrap text-muted-foreground">
      {rtf.format(n, unit)}
    </time>
  );
}

/** Money in amber ink, rupees from paise. */
export function Money({ paise, className }: { paise: number | null | undefined; className?: string }) {
  if (paise == null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn("font-medium tabular-nums", HUE_INK.amber, className)}>
      ₹{Math.round(paise / 100).toLocaleString("en-IN")}
    </span>
  );
}

/** Filter pills with counts, coloured per option. Plain links so they work without JS. */
export function FilterPills({
  options,
  active,
  hrefFor,
}: {
  options: Array<{ value: string; label: string; count?: number; hue?: Hue }>;
  active: string;
  hrefFor: (value: string) => string;
}) {
  return (
    <nav aria-label="Filter" className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.value === active;
        const hue = o.hue ?? "teal";
        return (
          <Link
            key={o.value}
            href={hrefFor(o.value)}
            aria-current={on ? "page" : undefined}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors",
              on ? cn("border-transparent", HUE_TILE[hue]) : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
            {o.count != null ? (
              <span className={cn("rounded-full px-1.5 text-xs tabular-nums", on ? "bg-background/60" : "bg-muted")}>{o.count}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
