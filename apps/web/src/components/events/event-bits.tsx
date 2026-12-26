import Link from "next/link";
import {
  CalendarDays,
  GraduationCap,
  HeartPulse,
  MapPin,
  Megaphone,
  Ticket,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  EventKind,
  EventTopic,
  PublicEventCard,
} from "@docbook/business-logic";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";

/** Plan K1: small shared pieces for health camps, talks and classes. */

export const KIND_ICON: Record<EventKind, LucideIcon> = {
  camp: HeartPulse,
  talk: Megaphone,
  class: GraduationCap,
};

export const KIND_HUE: Record<EventKind, Hue> = {
  camp: "teal",
  talk: "sky",
  class: "lavender",
};

export const TOPIC_HUE: Record<EventTopic, Hue> = {
  general: "teal",
  diabetes: "amber",
  heart: "rose",
  pregnancy: "lavender",
  child: "mint",
  eyes: "sky",
  dental: "sky",
  bones: "peach",
  women: "lavender",
  mind: "mint",
  skin: "peach",
  tobacco: "mint",
  breathing: "sky",
  other: "teal",
};

export function feeLabel(feeInr: number): string {
  return feeInr
    ? `₹${feeInr.toLocaleString("en-IN")}, paid at the venue`
    : "Free";
}

export function seatsLabel(
  seatsLeft: number,
  seats: number,
  waitlist: number,
): string {
  if (seatsLeft <= 0)
    return waitlist ? `Full · ${waitlist} waiting` : "Full · join the waitlist";
  if (seatsLeft <= Math.max(3, Math.ceil(seats * 0.15)))
    return `Only ${seatsLeft} place${seatsLeft === 1 ? "" : "s"} left`;
  return `${seatsLeft} of ${seats} places left`;
}

export function Chip({
  hue,
  children,
  className,
}: {
  hue: Hue | "grey";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        hue === "grey" ? "bg-muted text-muted-foreground" : HUE_TILE[hue],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function KindTile({
  kind,
  className,
}: {
  kind: EventKind;
  className?: string;
}) {
  const Icon = KIND_ICON[kind] ?? CalendarDays;
  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-2xl",
        HUE_TILE[KIND_HUE[kind] ?? "teal"],
        className,
      )}
    >
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

/** A public event as a card: icon beside the text, then when, where, seats and fee. */
export function EventCard({ e }: { e: PublicEventCard }) {
  const full = e.seatsLeft <= 0;
  return (
    <Link
      href={e.path}
      className="group flex h-full flex-col gap-3 rounded-3xl border border-border bg-card p-5 transition-colors hover:border-brand/40"
    >
      <div className="flex items-start gap-3">
        <KindTile kind={e.kind} />
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap gap-1.5">
            <Chip hue={KIND_HUE[e.kind]}>{e.kindLabel}</Chip>
            <Chip hue={TOPIC_HUE[e.topic]}>{e.topicLabel}</Chip>
          </div>
          <h3 className="font-heading text-lg font-semibold leading-snug text-foreground group-hover:text-brand">
            {e.title}
          </h3>
          <p className="text-sm text-muted-foreground">{e.summary}</p>
        </div>
      </div>
      <ul className="mt-auto flex flex-col gap-1.5 text-sm">
        <li className="flex items-start gap-2">
          <CalendarDays
            className="mt-0.5 size-4 shrink-0 text-hue-sky"
            aria-hidden
          />
          <span>{e.whenLabel}</span>
        </li>
        <li className="flex items-start gap-2">
          <MapPin
            className="mt-0.5 size-4 shrink-0 text-hue-peach"
            aria-hidden
          />
          <span className="min-w-0">
            {e.venue}, {e.city}
          </span>
        </li>
        <li className="flex items-start gap-2">
          <Users
            className="mt-0.5 size-4 shrink-0 text-hue-lavender"
            aria-hidden
          />
          <span>By {e.hostName}</span>
        </li>
      </ul>
      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
        <Chip hue={full ? "amber" : "mint"}>
          <Ticket className="size-3.5" aria-hidden />
          {seatsLabel(e.seatsLeft, e.seats, e.waitlist)}
        </Chip>
        <Chip hue={e.feeInr ? "peach" : "teal"}>{feeLabel(e.feeInr)}</Chip>
      </div>
    </Link>
  );
}
