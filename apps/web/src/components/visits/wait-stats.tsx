import { prisma } from "@docbook/database";
import { consultMinutesFor, waitStats } from "@docbook/business-logic";
import {
  Hourglass,
  Stethoscope,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { HUE_TILE, type Hue } from "@/lib/hues";

/**
 * Plan G1: how long patients waited today against the last 7 days (in-person
 * visits, from arrival or slot time to being called), for a doctor or a clinic.
 */
export async function WaitStatsStrip({
  scope,
}: {
  scope: { doctorProfileId: string } | { clinicId: string };
}) {
  const s = await waitStats(prisma, scope).catch(() => null);
  if (!s || (!s.today.seen && !s.lastWeek.seen)) return null;
  const consult =
    "doctorProfileId" in scope
      ? await consultMinutesFor(prisma, scope.doctorProfileId).catch(() => null)
      : null;
  const better = s.change != null && s.change < 0;
  const tiles: {
    icon: typeof Users;
    hue: Hue;
    label: string;
    value: string;
    hint?: string;
  }[] = [
    {
      icon: Hourglass,
      hue: "teal",
      label: "Average wait today",
      value:
        s.today.avgMinutes != null ? `${s.today.avgMinutes} min` : "None yet",
      hint:
        s.change != null
          ? `${Math.abs(s.change)} min ${better ? "shorter" : s.change === 0 ? "same as" : "longer"} than last 7 days`
          : undefined,
    },
    {
      icon: Hourglass,
      hue: "lavender",
      label: "Last 7 days",
      value:
        s.lastWeek.avgMinutes != null
          ? `${s.lastWeek.avgMinutes} min`
          : "No data",
    },
    {
      icon: Users,
      hue: "sky",
      label: "Seen today",
      value: String(s.today.seen),
    },
  ];
  if (consult)
    tiles.push({
      icon: Stethoscope,
      hue: "peach",
      label: "Usual visit length",
      value: `about ${consult} min`,
    });
  return (
    <section
      aria-label="Waiting times"
      className="grid grid-cols-2 gap-2 lg:grid-cols-4"
    >
      {tiles.map((t) => (
        <div key={t.label} className="uv-panel flex items-center gap-3 p-3">
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-xl",
              HUE_TILE[t.hue],
            )}
          >
            <t.icon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{t.label}</p>
            <p className="text-lg font-semibold tabular-nums leading-tight">
              {t.value}
            </p>
            {t.hint ? (
              <p
                className={cn(
                  "inline-flex items-center gap-1 text-[11px]",
                  better ? "text-hue-mint" : "text-hue-amber",
                )}
              >
                {better ? (
                  <TrendingDown className="size-3" aria-hidden />
                ) : (
                  <TrendingUp className="size-3" aria-hidden />
                )}
                {t.hint}
              </p>
            ) : null}
          </div>
        </div>
      ))}
    </section>
  );
}
