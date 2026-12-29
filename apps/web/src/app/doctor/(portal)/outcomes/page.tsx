import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CalendarCheck,
  ChevronRight,
  Frown,
  Info,
  Lock,
  Meh,
  MessageSquareText,
  Smile,
  Users,
} from "lucide-react";
import { prisma } from "@docbook/database";
import {
  doctorOutcomes,
  requireRoles,
  type OutcomeShares,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { FeelingSeenButton } from "@/components/doctor-tools/feeling-seen-button";
import { formatDate } from "@/lib/format-ist";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "visit", header: "Visit" },
  { id: "answered", header: "Answered" },
  { id: "note", header: "Note" },
  { id: "status", header: "Status" },
  { id: "actions", header: "Actions", actions: true },
];

type Props = { searchParams: Promise<{ days?: string }> };

const MONTH = (key: string) => {
  const [y, m] = key.split("-");
  return new Intl.DateTimeFormat("en-GB", { month: "short" }).format(
    new Date(Number(y), Number(m) - 1, 1),
  );
};

function ShareBar({ s }: { s: OutcomeShares }) {
  if (!s.answered) return <div className="h-3 rounded-full bg-muted" />;
  return (
    <div
      className="flex h-3 overflow-hidden rounded-full"
      role="img"
      aria-label={`Better ${s.betterPct}%, same ${s.samePct}%, worse ${s.worsePct}%`}
    >
      <span className="bg-hue-mint" style={{ width: `${s.betterPct}%` }} />
      <span className="bg-hue-amber" style={{ width: `${s.samePct}%` }} />
      <span className="bg-hue-rose" style={{ width: `${s.worsePct}%` }} />
    </div>
  );
}

async function Content({ searchParams }: Props) {
  const sp = await searchParams;
  const days = [30, 90, 180].includes(Number(sp.days)) ? Number(sp.days) : 90;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/outcomes");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const o = await doctorOutcomes(
    prisma,
    ctx.me.user.id,
    new Date(),
        days,
    1000,
  ).catch(() => null);
  if (!o) redirect("/register/doctor");
  const small = o.overall.answered < o.minSample;
  const open = o.needsLook.filter((n) => !n.seen && !n.followUpBooked).length;

  const kpis = [
    {
      icon: Smile,
      tone: "bg-hue-mint-soft text-hue-mint",
      value: o.overall.betterPct == null ? "–" : `${o.overall.betterPct}%`,
      label: "Felt better by day 3",
    },
    {
      icon: Meh,
      tone: "bg-hue-amber-soft text-hue-amber",
      value: o.overall.samePct == null ? "–" : `${o.overall.samePct}%`,
      label: "About the same",
    },
    {
      icon: Frown,
      tone: "bg-hue-rose-soft text-hue-rose",
      value: o.overall.worsePct == null ? "–" : `${o.overall.worsePct}%`,
      label: "Felt worse",
    },
    {
      icon: Users,
      tone: "bg-hue-sky-soft text-hue-sky",
      value: String(o.overall.answered),
      label:
        o.responseRate == null
          ? "Answers"
          : `Answers · ${o.responseRate}% of those asked`,
    },
  ];
  const maxMonth = Math.max(1, ...o.months.map((m) => m.answered));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          className="inline-flex gap-1 rounded-xl bg-muted p-1"
        >
          {[30, 90, 180].map((d) => (
            <Link
              key={d}
              role="tab"
              aria-selected={days === d}
              href={`/doctor/outcomes${d === 90 ? "" : `?days=${d}`}`}
              className={`inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium ${
                days === d
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {d} days
            </Link>
          ))}
        </div>
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" aria-hidden />
          Only you see this. It never shows on your profile.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="uv-panel flex items-center gap-3 p-3">
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-xl ${k.tone}`}
            >
              <k.icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xl font-semibold tabular-nums">{k.value}</p>
              <p className="text-xs text-muted-foreground">{k.label}</p>
            </div>
          </div>
        ))}
      </section>

      {small ? (
        <p className="flex items-start gap-2 rounded-xl bg-hue-sky-soft px-3 py-2 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
          {o.overall.answered === 0
            ? "No answers yet. Three days after each completed visit, patients are asked how they feel."
            : `Only ${o.overall.answered} answer${o.overall.answered === 1 ? "" : "s"} so far. Percentages settle once about ${o.minSample} patients have answered.`}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
          <h2 className="font-semibold">Felt better, month by month</h2>
          <div
            className="flex items-end gap-3"
            role="img"
            aria-label="Share who felt better, last 6 months"
          >
            {o.months.map((m) => (
              <div
                key={m.month}
                className="flex flex-1 flex-col items-center gap-1"
              >
                <span className="text-xs tabular-nums text-muted-foreground">
                  {m.betterPct == null ? "" : `${m.betterPct}%`}
                </span>
                <div className="flex h-24 w-full items-end">
                  <span
                    className={`w-full rounded-t-md ${m.betterPct == null ? "bg-muted" : "bg-hue-mint"}`}
                    style={{
                      height: `${m.betterPct == null ? 4 : Math.max(6, m.betterPct)}%`,
                    }}
                  />
                </div>
                <span className="text-xs text-muted-foreground">
                  {MONTH(m.month)}
                </span>
                <span
                  className="text-[10px] tabular-nums text-muted-foreground"
                  title="Answers"
                >
                  {m.answered ? `${m.answered}` : "–"}
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Bars show the share who felt better; the small number under each
            month is how many answered (busiest month: {maxMonth}).
          </p>
        </section>

        <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
          <h2 className="font-semibold">All answers, last {days} days</h2>
          <ShareBar s={o.overall} />
          <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <li className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-hue-mint" aria-hidden />{" "}
              Better {o.overall.better}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-full bg-hue-amber"
                aria-hidden
              />{" "}
              Same {o.overall.same}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-hue-rose" aria-hidden />{" "}
              Worse {o.overall.worse}
            </li>
          </ul>
          {o.byType.length > 1 ? (
            <div className="flex flex-col gap-2 border-t border-border pt-3">
              {o.byType.map((t) => (
                <div key={t.label} className="flex flex-col gap-1">
                  <p className="flex justify-between text-sm">
                    <span>{t.label}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {t.shares.betterPct}% better · {t.shares.answered} answers
                    </span>
                  </p>
                  <ShareBar s={t.shares} />
                </div>
              ))}
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {o.completed} completed visit{o.completed === 1 ? "" : "s"} in this
            period; {o.asked} patient{o.asked === 1 ? " was" : "s were"} asked.
          </p>
        </section>
      </div>

      <section
        id="needs-look"
        className="uv-panel flex scroll-mt-24 flex-col gap-3 p-4 sm:p-5"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hue-rose-soft text-hue-rose">
            <Frown className="size-4" aria-hidden />
          </span>
          <div>
            <h2 className="font-semibold">
              Not feeling better{" "}
              {open ? (
                <span className="font-normal text-muted-foreground">
                  ({open} open)
                </span>
              ) : null}
            </h2>
            <p className="text-xs text-muted-foreground">
              Last 30 days. Reach out, then mark it handled.
            </p>
          </div>
        </div>
        {o.needsLook.length === 0 ? (
          <p className="rounded-xl bg-hue-mint-soft px-3 py-2 text-sm">
            No one said they feel worse in the last 30 days.
          </p>
        ) : (
          <DataList
            listId="doctor-not-better"
            label="Not feeling better"
            columns={COLUMNS}
            cardsClassName="flex flex-col gap-2"
            rows={o.needsLook.map((n) => ({
              id: n.appointmentId,
              cells: {
                patient: {
                  v: n.patient,
                  node: (
                    <Link href={`/doctor/patients/${encodeURIComponent(n.patientKey)}`} className="font-medium hover:underline">
                      {n.patient}
                    </Link>
                  ),
                },
                visit: { v: formatDate(n.visitAt), sort: new Date(n.visitAt).getTime() },
                answered: { v: formatDate(n.answeredAt), sort: new Date(n.answeredAt).getTime() },
                note: { v: n.note },
                status: { v: n.seen ? "Handled" : n.followUpBooked ? "Booked again" : "Open" },
                actions: { v: null, node: <FeelingSeenButton appointmentId={n.appointmentId} initial={n.seen} /> },
              },
              card: (
                <div
                  className={`flex flex-col gap-3 rounded-xl border border-border p-3 sm:flex-row sm:items-start ${n.seen ? "opacity-70" : ""}`}
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/doctor/patients/${encodeURIComponent(n.patientKey)}`}
                      className="inline-flex items-center gap-1 text-sm font-semibold hover:underline"
                    >
                      {n.patient}
                      <ChevronRight className="size-3.5" aria-hidden />
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      Visit {formatDate(n.visitAt)} · answered {formatDate(n.answeredAt)}
                    </p>
                    {n.note ? (
                      <p className="mt-1 flex items-start gap-1.5 text-sm">
                        <MessageSquareText className="mt-0.5 size-3.5 shrink-0 text-hue-sky" aria-hidden />“{n.note}”
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {n.followUpBooked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-hue-mint-soft px-2 py-1 text-xs font-medium text-hue-mint">
                        <CalendarCheck className="size-3.5" aria-hidden />
                        Booked again
                      </span>
                    ) : null}
                    <Link href="/doctor/recall" className="uv-btn-ghost h-8 text-xs">
                      Send a reminder
                    </Link>
                    <FeelingSeenButton appointmentId={n.appointmentId} initial={n.seen} />
                  </div>
                </div>
              ),
            }))}
          />
        )}
      </section>
    </div>
  );
}

export default function OutcomesPage(props: Props) {
  return (
    <>
      <PageHeader
        title="Patient outcomes"
        description="Three days after each visit, patients are asked how they feel. This is what they said."
      />
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content {...props} />
      </Suspense>
    </>
  );
}
