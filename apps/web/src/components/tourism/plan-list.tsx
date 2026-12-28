import type { ReactNode } from "react";
import { AlarmClock, BedDouble, Car, Handshake, Languages, MapPin, NotebookPen, Pin, Plane, Stethoscope, type LucideIcon } from "lucide-react";
import type { TourismPlanEntry, TourismPlanMoment } from "@docbook/business-logic";
import type { TourismItineraryStatus, TourismItineraryType } from "@docbook/database";
import { Badge } from "@/components/ui/badge";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { planDay, planTime, zoneName } from "@/lib/zone-time";
import { BookingStatus, type T } from "./request-parts";

export const PLAN_LOOK: Record<TourismItineraryType, { icon: LucideIcon; hue: Hue }> = {
  TRAVEL: { icon: Plane, hue: "sky" },
  STAY: { icon: BedDouble, hue: "lavender" },
  TRANSPORT: { icon: Car, hue: "amber" },
  APPOINTMENT: { icon: Stethoscope, hue: "teal" },
  HELPER: { icon: Languages, hue: "mint" },
  OTHER: { icon: Pin, hue: "peach" },
};

const TONE: Record<TourismItineraryStatus, "muted" | "success" | "lavender" | "danger"> = {
  PLANNED: "muted",
  CONFIRMED: "success",
  DONE: "lavender",
  CANCELLED: "danger",
};

function Moment({ m, day, zone = true }: { m: TourismPlanMoment; day: boolean; zone?: boolean }) {
  return (
    <>
      {day ? `${planDay(m.local)}, ` : ""}
      <span className="font-medium text-foreground">{planTime(m.local)}</span>
      {zone ? ` (${zoneName(m.at, m.zone)})` : ""}
    </>
  );
}

/** Days in order; each entry on the day and clocks of the place where it starts. */
export function PlanList({ entries, t, actions }: { entries: TourismPlanEntry[]; t: T; actions?: (entry: TourismPlanEntry) => ReactNode }) {
  const days: { day: string; entries: TourismPlanEntry[] }[] = [];
  for (const e of entries) {
    const day = e.start.local.slice(0, 10);
    const last = days[days.length - 1];
    // Going east to west can put a later moment on an earlier date: that is a new group, in the order it happens.
    if (last?.day === day) last.entries.push(e);
    else days.push({ day, entries: [e] });
  }
  return (
    <ol className="flex flex-col gap-4">
      {days.map((d, i) => (
        <li key={`${d.day}-${i}`} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold tabular-nums">{planDay(d.day)}</h3>
          <ul className="flex flex-col gap-2">
            {d.entries.map((e) => (
              <PlanEntry key={e.id} e={e} t={t} actions={actions?.(e)} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function PlanEntry({ e, t, actions }: { e: TourismPlanEntry; t: T; actions?: ReactNode }) {
  const { icon: Icon, hue } = PLAN_LOOK[e.type];
  const kind = t(`tourism.plan.type.${e.type}`);
  // The zone is named once when both ends are on the same clocks.
  const sameZone = e.end !== null && zoneName(e.start.at, e.start.zone) === zoneName(e.end.at, e.end.zone);
  const cancelled = e.status === "CANCELLED";
  return (
    <li className="flex break-inside-avoid items-start gap-3 rounded-2xl border border-border bg-card p-3 sm:p-3.5">
      <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-xl", HUE_TILE[hue])}>
        <Icon className="size-4.5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className={cn("min-w-0 text-sm font-semibold break-words", cancelled && "line-through")}>{e.title ?? kind}</p>
          {e.status ? <Badge tone={TONE[e.status]}>{t(`tourism.plan.status.${e.status}`)}</Badge> : null}
          {e.booking ? <BookingStatus booking={e.booking} t={t} /> : null}
          {e.source === "booking" ? <Badge tone="brand">{t("tourism.plan.live")}</Badge> : null}
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">
          <Moment m={e.start} day={false} zone={!sameZone} />
          {e.end ? (
            <>
              {" - "}
              <Moment m={e.end} day={e.end.local.slice(0, 10) !== e.start.local.slice(0, 10)} />
            </>
          ) : null}
        </p>
        {e.place ? (
          <p className="flex items-start gap-1.5 text-sm">
            <MapPin className="mt-0.5 size-4 shrink-0 text-hue-rose" aria-hidden />
            <span className="min-w-0 break-words">{e.place}</span>
          </p>
        ) : null}
        {e.service ? (
          <p className="flex items-start gap-1.5 text-sm">
            <Handshake className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
            <span className="min-w-0 break-words">
              {e.service.name ?? t(`tourism.partner.type.${e.service.type}`)}
              {e.service.active ? (
                e.service.progress ? (
                  ` · ${t(`tourism.partner.progress.${e.service.progress}`)}`
                ) : null
              ) : (
                <span className="text-destructive"> · {t("tourism.plan.serviceGone")}</span>
              )}
            </span>
          </p>
        ) : null}
        {e.note ? (
          <p className="flex items-start gap-1.5 text-sm">
            <NotebookPen className="mt-0.5 size-4 shrink-0 text-hue-peach" aria-hidden />
            <span className="min-w-0 break-words whitespace-pre-line">{e.note}</span>
          </p>
        ) : null}
        {e.overlaps ? (
          <p className="flex items-center gap-1.5 text-xs text-hue-amber">
            <AlarmClock className="size-3.5 shrink-0" aria-hidden />
            {t("tourism.plan.overlap")}
          </p>
        ) : null}
        {actions}
      </div>
    </li>
  );
}
