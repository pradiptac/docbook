import Link from "next/link";
import {
  Bone,
  Activity,
  ArrowRight,
  CalendarCheck,
  CigaretteOff,
  Wind,
  Leaf,
  Droplet,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileText,
  FlaskConical,
  Gift,
  MessageSquareHeart,
  Package,
  Repeat,
  ShieldCheck,
  Star,
  Stethoscope,
  Syringe,
  UserX,
  UsersRound,
  Waypoints,
  type LucideIcon,
} from "lucide-react";
import type { NextStep, YearStat } from "@docbook/business-logic";

const LOOK: Record<string, { icon: LucideIcon; tone: string }> = {
  visits: { icon: CalendarCheck, tone: "bg-hue-sky-soft text-hue-sky" },
  family: { icon: UsersRound, tone: "bg-hue-lavender-soft text-hue-lavender" },
  readings: { icon: Activity, tone: "bg-hue-rose-soft text-hue-rose" },
  labs: { icon: FlaskConical, tone: "bg-hue-teal-soft text-hue-teal" },
  vaccines: { icon: Syringe, tone: "bg-hue-mint-soft text-hue-mint" },
  rx: { icon: FileText, tone: "bg-hue-peach-soft text-hue-peach" },
  programmes: { icon: ClipboardList, tone: "bg-hue-sky-soft text-hue-sky" },
  points: { icon: Gift, tone: "bg-hue-amber-soft text-hue-amber" },
  tobacco: { icon: CigaretteOff, tone: "bg-hue-mint-soft text-hue-mint" },
  breathing: { icon: Wind, tone: "bg-hue-sky-soft text-hue-sky" },
  mind: { icon: Leaf, tone: "bg-hue-mint-soft text-hue-mint" },
  sugar: { icon: Droplet, tone: "bg-hue-rose-soft text-hue-rose" },
  joints: { icon: Bone, tone: "bg-hue-teal-soft text-hue-teal" },
  patients: {
    icon: Stethoscope,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
  rating: { icon: Star, tone: "bg-hue-amber-soft text-hue-amber" },
  referrals: { icon: Waypoints, tone: "bg-hue-teal-soft text-hue-teal" },
  noshow: { icon: UserX, tone: "bg-hue-rose-soft text-hue-rose" },
  kept: { icon: ShieldCheck, tone: "bg-hue-mint-soft text-hue-mint" },
  recall: { icon: Repeat, tone: "bg-hue-peach-soft text-hue-peach" },
  feedback: {
    icon: MessageSquareHeart,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
  stock: { icon: Package, tone: "bg-hue-teal-soft text-hue-teal" },
};
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Year selector, stat tiles, visits by month, a highlight line and an optional next step. */
export function YearReview({
  base,
  year,
  years,
  stats,
  monthly,
  highlight,
  next,
  cardHref,
  emptyText,
  hasData,
}: {
  base: string;
  year: number;
  years: number[];
  stats: YearStat[];
  monthly: number[];
  highlight: string | null;
  next?: NextStep;
  cardHref: string;
  emptyText: string;
  hasData: boolean;
}) {
  const max = Math.max(1, ...monthly);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Year"
          className="inline-flex gap-1 rounded-xl bg-muted p-1"
        >
          {years.map((y) => (
            <Link
              key={y}
              href={`${base}?y=${y}`}
              aria-current={y === year ? "page" : undefined}
              className={`inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium tabular-nums ${
                y === year
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {y}
            </Link>
          ))}
        </nav>
        {hasData ? (
          <a
            href={cardHref}
            download={`year-${year}.png`}
            className="uv-btn-secondary h-9 text-sm"
          >
            <Download className="size-4" aria-hidden />
            Download card
          </a>
        ) : null}
      </div>

      {!hasData ? (
        <p className="uv-panel p-5 text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <>
          {highlight ? (
            <p className="flex items-center gap-2 rounded-2xl bg-hue-teal-soft px-4 py-3 text-sm font-medium text-hue-teal">
              <ClipboardCheck className="size-4 shrink-0" aria-hidden />
              {highlight}
            </p>
          ) : null}
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {stats.map((s) => {
              const look = LOOK[s.key] ?? LOOK.visits!;
              return (
                <li
                  key={s.key}
                  className="uv-panel flex items-center gap-3 p-4"
                >
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-xl ${look.tone}`}
                  >
                    <look.icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="font-heading text-2xl font-semibold tabular-nums">
                      {s.value}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {s.label}
                    </span>
                    {s.hint ? (
                      <span className="text-xs text-muted-foreground/80">
                        {s.hint}
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
          <figure className="uv-panel flex flex-col gap-2 p-4">
            <figcaption className="text-sm font-semibold">
              Visits by month
            </figcaption>
            <div
              className="flex h-28 items-end gap-1.5"
              role="img"
              aria-label={`Visits by month: ${monthly.map((v, i) => `${MONTH_SHORT[i]} ${v}`).join(", ")}`}
            >
              {monthly.map((v, i) => (
                <div
                  key={i}
                  className="flex flex-1 flex-col items-center gap-1"
                >
                  <div
                    className={`w-full rounded-md ${v === max && v > 0 ? "bg-hue-teal" : "bg-hue-teal-soft"}`}
                    style={{ height: `${Math.max(4, (v / max) * 88)}px` }}
                  />
                  <span className="text-[10px] text-muted-foreground">
                    {MONTH_SHORT[i]}
                  </span>
                </div>
              ))}
            </div>
          </figure>
        </>
      )}

      {next ? (
        <Link
          href={next.href}
          className="uv-panel flex items-center gap-3 p-4 transition-colors hover:bg-muted/50"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-peach-soft text-hue-peach">
            <CalendarCheck className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">{next.title}</span>
            <span className="text-xs text-muted-foreground">{next.body}</span>
          </span>
          <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

/** ?y= from the URL, limited to this year and the two before; default is the recap year. */
export function pickYear(
  raw: string | string[] | undefined,
  current: number,
  fallback: number,
) {
  const years = [current, current - 1, current - 2];
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return { year: years.includes(n) ? n : fallback, years };
}
