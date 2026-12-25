import Link from "next/link";
import {
  Activity,
  CalendarCheck,
  Droplet,
  HeartPulse,
  Info,
  Scale,
} from "lucide-react";
import type { CampReadingView } from "@docbook/business-logic";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { Chip } from "./event-bits";

/** Plan K2: a person's camp readings as small coloured tiles, with gentle flags. */
export function CampReadingTiles({
  r,
  compact = false,
}: {
  r: CampReadingView;
  compact?: boolean;
}) {
  const flagged = (kind: string) => r.flags.find((f) => f.kind === kind);
  const tiles = [
    r.systolic != null
      ? {
          key: "bp",
          icon: HeartPulse,
          hue: "rose" as const,
          label: "BP",
          value: `${r.systolic}/${r.diastolic}`,
          unit: "mmHg",
        }
      : null,
    r.sugar != null
      ? {
          key: "sugar",
          icon: Droplet,
          hue: "sky" as const,
          label: `Sugar${r.sugarContextLabel ? ` · ${r.sugarContextLabel.toLowerCase()}` : ""}`,
          value: String(r.sugar),
          unit: "mg/dL",
        }
      : null,
    r.bmi != null
      ? {
          key: "bmi",
          icon: Scale,
          hue: "lavender" as const,
          label: "BMI",
          value: String(r.bmi),
          unit: r.weightKg != null ? `${r.weightKg} kg` : "",
        }
      : r.weightKg != null
        ? {
            key: "weight",
            icon: Scale,
            hue: "lavender" as const,
            label: "Weight",
            value: String(r.weightKg),
            unit: "kg",
          }
        : null,
  ].filter((t): t is NonNullable<typeof t> => t != null);
  return (
    <div
      className={cn(
        "grid gap-2",
        compact ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-3",
      )}
    >
      {tiles.map((t) => {
        const f = flagged(t.key === "weight" ? "bmi" : t.key);
        return (
          <div
            key={t.key}
            className="flex items-center gap-2.5 rounded-2xl border border-border/70 bg-card px-3 py-2"
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl",
                HUE_TILE[t.hue],
              )}
            >
              <t.icon className="size-4" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-xs text-muted-foreground">
                {t.label}
              </span>
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {t.value}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  {t.unit}
                </span>
              </span>
              {f ? (
                <span
                  className={cn(
                    "text-xs",
                    f.tone === 2 ? "text-hue-peach" : "text-hue-amber",
                  )}
                >
                  {f.label}
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Plan K2: the patient's view of camp readings, with a follow-up nudge when a reading is outside the usual range. */
export function CampReadingPanel({
  r,
  hostName,
  hostPath,
}: {
  r: CampReadingView;
  hostName: string;
  hostPath: string;
}) {
  const flagged = r.flags.length > 0;
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl bg-muted/40 p-3">
      <p className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Activity className="size-4 text-hue-teal" aria-hidden />
        Readings at the camp
      </p>
      <CampReadingTiles r={r} />
      {flagged ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-hue-amber-soft px-3 py-2.5 text-sm text-foreground sm:flex-row sm:items-center">
          <Info className="size-4 shrink-0 text-hue-amber" aria-hidden />
          <p className="flex-1">
            {r.flags.map((f) => f.label).join(", ")}. This is common and often
            easy to manage. A check with a doctor soon is a good idea.
          </p>
          <Link
            href={hostPath}
            className="uv-btn-primary h-9 w-fit shrink-0 gap-2 rounded-xl px-3 text-sm font-semibold"
          >
            <CalendarCheck className="size-4" aria-hidden />
            Book a follow-up
          </Link>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-sm text-foreground/80">
          <Chip hue="mint">In the usual range</Chip>
          Keep it up.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Taken by {r.takenByName}.{" "}
        {r.savedToRecord ? (
          <>
            Saved to your{" "}
            <Link
              href="/patient/health"
              className="font-medium text-brand hover:underline"
            >
              health record
            </Link>
            .
          </>
        ) : (
          "Not saved to your health record."
        )}
        {flagged ? ` You can book with ${hostName} or your own doctor.` : ""}
      </p>
    </div>
  );
}
