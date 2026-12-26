import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Circle,
  CircleAlert,
  Clock,
  FileText,
  Footprints,
  ChevronRight,
  HandHeart,
  MapPin,
  Pill,
  Video,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  caringCheckin,
  caringFalls,
  caringView,
  type CaringView,
} from "@docbook/business-logic";
import { CheckinPanel } from "@/components/checkin/checkin-panel";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PlainSummaryCard } from "@/components/engagement/plain-summary-card";
import { DoseAlertsToggle } from "@/components/engagement/dose-alerts-toggle";
import { SimpleModeParentToggle } from "@/components/engagement/simple-mode-parent-toggle";
import { formatDate, formatDateKey, formatIstDateTime } from "@/lib/format-ist";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ booked?: string }>;
};

const DOSE: Record<
  CaringView["doses"][number]["status"],
  { icon: typeof Circle; tone: string; label: string }
> = {
  taken: { icon: CheckCircle2, tone: "text-hue-mint", label: "Taken" },
  skipped: { icon: Circle, tone: "text-muted-foreground", label: "Skipped" },
  due: { icon: Clock, tone: "text-hue-amber", label: "Due now" },
  upcoming: { icon: Circle, tone: "text-hue-sky", label: "Later today" },
  missed: { icon: CircleAlert, tone: "text-hue-rose", label: "Not marked" },
};

async function Content({ params, searchParams }: Props) {
  const { id } = await params;
  const { booked } = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/caring/${id}`);
  const v = await caringView(prisma, ctx.me.user.id, id).catch(() => null);
  if (!v) notFound();
  const [checkin, falls] = await Promise.all([
    caringCheckin(prisma, ctx.me.user.id, id),
    caringFalls(prisma, ctx.me.user.id, id),
  ]);
  const first = v.name.split(/\s+/)[0];
  const doctors = [
    ...new Map(
      [...v.upcoming, ...v.visits].map((x) => [x.doctorSlug, x.doctor]),
    ).entries(),
  ].slice(0, 3);
  const missed = v.doses.filter((d) => d.status === "missed").length;

  return (
    <div className="flex flex-col gap-4">
      <header className="uv-fade-up flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
            <HandHeart className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              {v.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              You help as: {v.relationLabel.toLowerCase()}
            </p>
          </div>
        </div>
        <Link href="/patient/caregivers" className="uv-btn-ghost h-10 text-sm">
          Family care
        </Link>
      </header>

      {booked ? (
        <p className="flex items-center gap-2 rounded-xl bg-hue-mint-soft px-4 py-3 text-sm">
          <CheckCircle2 className="size-4 shrink-0 text-hue-mint" aria-hidden />
          Visit booked for {first}. They got a notice too.
        </p>
      ) : null}

      {/* Plan M1: the daily "I'm okay" check-in. */}
      <CheckinPanel initial={checkin} mode="helper" linkId={v.linkId} />

      {/* Plan M2: falls and home safety. */}
      <Link
        href={`/patient/caring/${encodeURIComponent(v.linkId)}/falls`}
        className="uv-panel flex items-center gap-3 p-4 transition-colors hover:bg-muted/40"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
          <Footprints className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold">
            Falls and home safety
          </span>
          <span className="block text-sm text-muted-foreground">
            {falls.fallsYear
              ? `${falls.fallsYear} fall${falls.fallsYear > 1 ? "s" : ""} in the last year`
              : "No falls noted"}
            {" · "}
            {`Home ${falls.safety.safe} of ${falls.safety.of} safe`}
            {" · "}
            {falls.risk.last
              ? `Fall-risk ${falls.risk.last.score} of 14${falls.risk.last.atRisk ? " (higher)" : ""}`
              : "Fall-risk check not done"}
          </span>
        </span>
        {falls.risk.due ? (
          <span className="hidden shrink-0 rounded-full bg-hue-amber-soft px-2.5 py-1 text-xs font-semibold text-hue-amber sm:inline">
            Check due
          </span>
        ) : null}
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: CalendarClock,
            tone: "bg-hue-sky-soft text-hue-sky",
            value: String(v.upcoming.length),
            label: "Upcoming visits",
          },
          {
            icon: Pill,
            tone: missed
              ? "bg-hue-rose-soft text-hue-rose"
              : "bg-hue-mint-soft text-hue-mint",
            value: `${v.doses.filter((d) => d.status === "taken").length}/${v.doses.length}`,
            label: missed
              ? `Doses today · ${missed} not marked`
              : "Doses taken today",
          },
          {
            icon: CheckCircle2,
            tone: "bg-hue-lavender-soft text-hue-lavender",
            value: v.adherence7d == null ? "–" : `${v.adherence7d}%`,
            label: "Doses taken, 7 days",
          },
        ].map((s) => (
          <div key={s.label} className="uv-panel flex items-center gap-3 p-3">
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-xl ${s.tone}`}
            >
              <s.icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-semibold tabular-nums">{s.value}</p>
              <p className="truncate text-xs text-muted-foreground">
                {s.label}
              </p>
            </div>
          </div>
        ))}
      </div>

      <section className="uv-panel flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold">
            <CalendarClock className="size-4 text-hue-sky" aria-hidden />
            Visits coming up
          </h2>
          <div className="flex flex-wrap gap-2">
            {doctors.map(([slug, name]) => (
              <Link
                key={slug}
                href={`/book/${slug}?for=${v.linkId}`}
                className="uv-btn-secondary h-9 text-sm"
              >
                <CalendarPlus className="size-4" aria-hidden />
                Book {name}
              </Link>
            ))}
            <Link href="/search" className="uv-btn-ghost h-9 text-sm">
              Find a doctor
            </Link>
          </div>
        </div>
        {v.upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No visits booked. On any doctor&apos;s booking page, choose {first}{" "}
            under Patient to book for them.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {v.upcoming.map((a) => (
              <li
                key={a.id}
                className="flex items-start gap-3 rounded-xl border border-border px-3 py-2.5"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hue-sky-soft text-hue-sky">
                  {a.video ? (
                    <Video className="size-4" aria-hidden />
                  ) : (
                    <MapPin className="size-4" aria-hidden />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{a.doctor}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatIstDateTime(a.startsAt)}
                    {a.video
                      ? " · Video visit"
                      : a.place
                        ? ` · ${a.place}`
                        : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="uv-panel flex flex-col gap-3 p-4">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold">
          <Pill className="size-4 text-hue-mint" aria-hidden />
          Today&apos;s doses
        </h2>
        {v.doses.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No medicine reminders for today.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {v.doses.map((d) => {
              const m = DOSE[d.status];
              return (
                <li
                  key={`${d.reminderId}-${d.time}`}
                  className="flex items-center gap-3 rounded-xl border border-border px-3 py-2"
                >
                  <m.icon className={`size-5 shrink-0 ${m.tone}`} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {d.medicineName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {d.time} · {m.label}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <DoseAlertsToggle linkId={v.linkId} initial={v.doseAlerts} />
        <SimpleModeParentToggle linkId={v.linkId} name={first} initial={v.simpleMode} />
      </section>

      {v.visits.length ? (
        <section className="uv-panel flex flex-col gap-4 p-4">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold">
            <FileText className="size-4 text-hue-lavender" aria-hidden />
            Recent visits, in short
          </h2>
          {v.visits.map((x) => (
            <div
              key={x.id}
              className="flex flex-col gap-2 border-t border-border pt-3 first:border-t-0 first:pt-0"
            >
              <p className="text-sm font-semibold">
                {x.doctor}{" "}
                <span className="font-normal text-muted-foreground">
                  · {formatDate(x.startsAt)}
                </span>
              </p>
              {x.summary.empty ? (
                <p className="text-sm text-muted-foreground">
                  The doctor did not add notes for this visit.
                </p>
              ) : (
                <PlainSummaryCard summary={x.summary} compact />
              )}
            </div>
          ))}
        </section>
      ) : null}

      {v.medicines.length || v.records.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {v.medicines.length ? (
            <section className="uv-panel flex flex-col gap-2 p-4">
              <h2 className="inline-flex items-center gap-2 text-base font-semibold">
                <Pill className="size-4 text-hue-peach" aria-hidden />
                Medicines
              </h2>
              <ul className="flex flex-col gap-1.5 text-sm">
                {v.medicines.map((m, i) => (
                  <li
                    key={i}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <span className="font-medium">
                      {m.name}
                      {m.dosage && !m.name.includes(m.dosage)
                        ? ` ${m.dosage}`
                        : ""}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {m.times.join(", ")}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {v.records.length ? (
            <section className="uv-panel flex flex-col gap-2 p-4">
              <h2 className="inline-flex items-center gap-2 text-base font-semibold">
                <FileText className="size-4 text-hue-sky" aria-hidden />
                Latest reports
              </h2>
              <ul className="flex flex-col gap-1.5 text-sm">
                {v.records.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-baseline justify-between gap-3"
                  >
                    <span className="truncate font-medium">{r.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDateKey(r.date)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function Page(props: Props) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content {...props} />
      </Suspense>
    </PageShell>
  );
}
