import Link from "next/link";
import { ArrowRight, Gift, Sparkles } from "lucide-react";

/** Home strip: the year-in-review card (December and January) and the care points balance. */
export function YearPointsStrip({
  year,
  showYear,
  points,
  redeemAt,
}: {
  year: number;
  showYear: boolean;
  points: number | null;
  redeemAt: number;
}) {
  if (!showYear && points == null) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {showYear ? (
        <Link
          href={`/patient/year?y=${year}`}
          className="uv-panel flex items-center gap-3 p-4 transition-colors hover:bg-muted/50"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-teal-soft text-hue-teal">
            <Sparkles className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">Your {year} in health</span>
            <span className="text-xs text-muted-foreground">
              Visits, readings and points this year
            </span>
          </span>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}
      {points != null ? (
        <Link
          href="/patient/points"
          className="uv-panel flex items-center gap-3 p-4 transition-colors hover:bg-muted/50"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-amber-soft text-hue-amber">
            <Gift className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold tabular-nums">
              {points} care points
            </span>
            <span className="text-xs text-muted-foreground">
              {points >= redeemAt
                ? "Ready to turn into a discount"
                : `${redeemAt - points} more for a reward`}
            </span>
          </span>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
