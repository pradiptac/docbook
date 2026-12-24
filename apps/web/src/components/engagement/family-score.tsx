import Link from "next/link";
import {
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Activity,
  FlaskConical,
  HeartPulse,
  Pill,
  Syringe,
  ArrowRight,
} from "lucide-react";
import type { PersonScore, ScoreCheck } from "@docbook/business-logic";

const BAND = {
  good: {
    ring: "text-hue-mint",
    chip: "bg-hue-mint-soft text-hue-mint",
    label: "Up to date",
  },
  fair: {
    ring: "text-hue-amber",
    chip: "bg-hue-amber-soft text-hue-amber",
    label: "A few things due",
  },
  low: {
    ring: "text-hue-rose",
    chip: "bg-hue-rose-soft text-hue-rose",
    label: "Needs attention",
  },
} as const;

const ICON: Record<ScoreCheck["key"], typeof Activity> = {
  checkup: CalendarCheck,
  vaccines: Syringe,
  programme: Activity,
  labs: FlaskConical,
  readings: HeartPulse,
  medicines: Pill,
};

function Ring({ score, cls }: { score: number; cls: string }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <span
      className={`relative grid size-14 shrink-0 place-items-center ${cls}`}
    >
      <svg
        viewBox="0 0 52 52"
        className="absolute inset-0 -rotate-90"
        aria-hidden
      >
        <circle
          cx="26"
          cy="26"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.15"
          strokeWidth="5"
        />
        <circle
          cx="26"
          cy="26"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`}
        />
      </svg>
      <span className="text-base font-semibold tabular-nums text-foreground">
        {score}
      </span>
    </span>
  );
}

/** One card per person: score ring, band, and the checks with what to do next. */
export function FamilyScoreBoard({ people }: { people: PersonScore[] }) {
  if (!people.length) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="family-score">
      <div className="flex flex-col gap-0.5">
        <h2 id="family-score" className="text-base font-semibold">
          Family health score
        </h2>
        <p className="text-xs text-muted-foreground">
          How up to date each person&apos;s care is: visits, vaccines, readings
          and lab results. It is not a diagnosis.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {people.map((p) => {
          const b = BAND[p.band];
          const todo = p.checks.filter((c) => c.tip);
          return (
            <li
              key={p.key}
              className="uv-panel flex min-w-0 flex-col gap-3 p-4"
            >
              <div className="flex items-center gap-3">
                <Ring score={p.score} cls={b.ring} />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate font-semibold">
                    {p.isSelf ? `${p.name} (you)` : p.name}
                  </span>
                  <span
                    className={`w-fit rounded-full px-2 py-0.5 text-xs font-medium ${b.chip}`}
                  >
                    {p.band === "good" && todo.length
                      ? "Nearly up to date"
                      : b.label}
                  </span>
                </div>
              </div>
              {todo.length ? (
                <ul className="flex flex-col gap-1.5">
                  {todo.slice(0, 3).map((c) => {
                    const Icon = ICON[c.key];
                    return (
                      <li key={c.key}>
                        <Link
                          href={c.href}
                          className="flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm transition-colors hover:bg-brand-soft"
                        >
                          <Icon
                            className="size-4 shrink-0 text-brand"
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">{c.tip}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {c.detail}
                            </span>
                          </span>
                          <ArrowRight
                            className="size-4 shrink-0 text-muted-foreground"
                            aria-hidden
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="flex items-center gap-2 rounded-xl bg-hue-mint-soft px-3 py-2 text-sm text-hue-mint">
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                  Nothing due. Keep it up.
                </p>
              )}
              <details className="group text-sm">
                <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-muted-foreground hover:text-brand">
                  <ChevronDown
                    className="size-3.5 transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                  How it&apos;s worked out
                </summary>
                <ul className="mt-2 flex flex-col gap-1">
                  {p.checks.map((c) => {
                    const Icon = ICON[c.key];
                    return (
                      <li
                        key={c.key}
                        className="flex items-center gap-2 text-xs"
                      >
                        <Icon
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {c.label} ·{" "}
                          <span className="text-muted-foreground">
                            {c.detail}
                          </span>
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {Math.round(c.weight * c.earned)}/{c.weight}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
