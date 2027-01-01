import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  Flame,
  NotebookPen,
  Target,
} from "lucide-react";
import type { TodayHealth } from "@docbook/business-logic";

const BAR: Record<string, string> = {
  weight: "bg-hue-sky",
  bp: "bg-hue-rose",
  sugar: "bg-hue-amber",
  diary: "bg-hue-lavender",
  steps: "bg-hue-teal",
  active: "bg-hue-peach",
};

/** Home card: today's diary nudge with the streak, and progress on up to two goals. */
export function TodayHealthCard({ data }: { data: TodayHealth }) {
  return (
    <section className="uv-fade-up-delay grid gap-3 sm:grid-cols-2">
      <Link
        href="/patient/diary"
        className="uv-panel flex items-center gap-3 p-4 transition-colors hover:bg-muted/50"
      >
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-2xl ${
            data.loggedToday
              ? "bg-hue-mint-soft text-hue-mint"
              : "bg-hue-teal-soft text-hue-teal"
          }`}
        >
          {data.loggedToday ? (
            <CheckCircle2 className="size-5" aria-hidden />
          ) : (
            <NotebookPen className="size-5" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {data.loggedToday ? "Diary done for today" : "How are you today?"}
          </p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            {data.streak ? (
              <>
                <Flame className="size-3.5 text-hue-peach" aria-hidden />{" "}
                {data.streak}-day streak
              </>
            ) : (
              "A 20-second check-in for your health diary"
            )}
          </p>
        </div>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
      <Link
        href="/patient/goals"
        className="uv-panel flex items-center gap-3 p-4 transition-colors hover:bg-muted/50"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-mint-soft text-hue-mint">
          <Target className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          {data.goals.length ? (
            <div className="flex flex-col gap-1.5">
              {data.goals.map((g) => (
                <div key={g.id} className="flex flex-col gap-1">
                  <p className="truncate text-sm font-medium">{g.label}</p>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${BAR[g.kind] ?? "bg-hue-teal"}`}
                      style={{ width: `${Math.max(3, g.progress)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              <p className="font-semibold">Set a health goal</p>
              <p className="text-xs text-muted-foreground">
                Weight, BP, sugar or a diary habit
              </p>
            </>
          )}
        </div>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </section>
  );
}
