import Link from "next/link";
import {
  Activity,
  FileText,
  FlaskConical,
  FolderOpen,
  HeartPulse,
  MessageCircle,
  Stethoscope,
  Syringe,
  type LucideIcon,
} from "lucide-react";
import { HUE_BAR, HUE_TILE, hueAt, type Hue } from "@/lib/hues";

export type TimelineType = "visit" | "consult" | "prescription" | "record" | "lab" | "vital" | "vaccine";

export type TimelineEntry = {
  id: string;
  at: string;
  type: TimelineType;
  title: string;
  subtitle: string | null;
  href: string | null;
  upcoming?: boolean;
};

export type LatestVital = { type: string; label: string; value: string; takenAt: string };

/** Each type keeps its own hue and icon everywhere. */
export const TYPE_META: Record<TimelineType, { label: string; hue: Hue; icon: LucideIcon }> = {
  visit: { label: "Visits", hue: "teal", icon: Stethoscope },
  consult: { label: "Online consults", hue: "sky", icon: MessageCircle },
  prescription: { label: "Prescriptions", hue: "lavender", icon: FileText },
  record: { label: "Records", hue: "peach", icon: FolderOpen },
  lab: { label: "Lab tests", hue: "amber", icon: FlaskConical },
  vital: { label: "Vitals", hue: "rose", icon: HeartPulse },
  vaccine: { label: "Vaccines", hue: "mint", icon: Syringe },
};

const IST = "Asia/Kolkata";

function monthKey(iso: string) {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: IST });
}

function dayLabel(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: IST });
}

/** Latest reading per vital type as small colourful cards. */
export function VitalCards({ vitals }: { vitals: LatestVital[] }) {
  if (!vitals.length) return null;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {vitals.map((v, i) => {
        const hue = hueAt(i + 1);
        return (
          <li key={v.type} className="uv-panel flex flex-col gap-1 p-3">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={`grid size-5 place-items-center rounded-md ${HUE_TILE[hue]}`}>
                <Activity className="size-3" aria-hidden />
              </span>
              {v.label}
            </span>
            <span className="text-base font-semibold tabular-nums">{v.value}</span>
            <span className="text-[11px] text-muted-foreground">{dayLabel(v.takenAt)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Chronological list grouped by month, newest first. */
export function TimelineMonths({ items }: { items: TimelineEntry[] }) {
  const groups: { month: string; items: TimelineEntry[] }[] = [];
  for (const it of items) {
    const key = monthKey(it.at);
    const last = groups[groups.length - 1];
    if (last && last.month === key) last.items.push(it);
    else groups.push({ month: key, items: [it] });
  }
  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <section key={g.month} className="flex flex-col gap-2 break-inside-avoid">
          <h3 className="text-sm font-semibold text-muted-foreground">{monthLabel(g.month)}</h3>
          <ol className="relative flex flex-col gap-1.5 border-l border-border pl-4">
            {g.items.map((it) => {
              const meta = TYPE_META[it.type];
              const Icon = meta.icon;
              const body = (
                <>
                  <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${HUE_TILE[meta.hue]}`}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{it.title}</span>
                    {it.subtitle ? <span className="block truncate text-xs text-muted-foreground">{it.subtitle}</span> : null}
                  </span>
                  <span className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                    {it.upcoming ? <span className="mr-1 font-medium text-hue-teal">Upcoming</span> : null}
                    {dayLabel(it.at)}
                  </span>
                </>
              );
              return (
                <li key={it.id} className="relative">
                  <span className={`absolute -left-[1.3rem] top-3.5 size-2 rounded-full ${HUE_BAR[meta.hue]}`} aria-hidden />
                  {it.href ? (
                    it.href.startsWith("/api/") ? (
                      <a
                        href={it.href}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 transition-colors hover:border-hue-teal/40"
                      >
                        {body}
                      </a>
                    ) : (
                      <Link
                        href={it.href}
                        className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 transition-colors hover:border-hue-teal/40"
                      >
                        {body}
                      </Link>
                    )
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2">{body}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
