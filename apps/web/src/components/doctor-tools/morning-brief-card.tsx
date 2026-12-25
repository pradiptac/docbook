import Link from "next/link";
import {
  Frown,
  ChevronRight,
  ClipboardCheck,
  Inbox,
  MessageSquareText,
  Pill,
  Star,
  Sunrise,
  TriangleAlert,
  UserPlus,
  Video,
  FileSearch,
} from "lucide-react";
import type { MorningBrief } from "@docbook/business-logic";
import { MorningBriefToggle } from "./morning-brief-toggle";

const clock = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));

const INBOX = {
  worse: { icon: Frown, tone: "bg-hue-rose-soft text-hue-rose" },
  messages: { icon: MessageSquareText, tone: "bg-hue-sky-soft text-hue-sky" },
  reports: { icon: FileSearch, tone: "bg-hue-teal-soft text-hue-teal" },
  refills: { icon: Pill, tone: "bg-hue-mint-soft text-hue-mint" },
  opinions: {
    icon: ClipboardCheck,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
  reviews: { icon: Star, tone: "bg-hue-amber-soft text-hue-amber" },
} as const;

/** "Your day" on the doctor's home: who is coming, who needs a look first, what is waiting. */
export function MorningBriefCard({ brief }: { brief: MorningBrief }) {
  const facts = [
    {
      icon: Sunrise,
      tone: "bg-hue-peach-soft text-hue-peach",
      text: brief.firstAt
        ? `First at ${clock(brief.firstAt)}`
        : "No visits today",
    },
    brief.lastAt && brief.visits > 1
      ? {
          icon: Sunrise,
          tone: "bg-hue-sky-soft text-hue-sky",
          text: `Last at ${clock(brief.lastAt)}`,
        }
      : null,
    brief.newPatients
      ? {
          icon: UserPlus,
          tone: "bg-hue-mint-soft text-hue-mint",
          text: `${brief.newPatients} new patient${brief.newPatients === 1 ? "" : "s"}`,
        }
      : null,
    brief.video
      ? {
          icon: Video,
          tone: "bg-hue-lavender-soft text-hue-lavender",
          text: `${brief.video} video`,
        }
      : null,
  ].filter((f): f is NonNullable<typeof f> => f !== null);

  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      aria-labelledby="brief-h"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-peach-soft text-hue-peach">
            <Sunrise className="size-5" aria-hidden />
          </span>
          <div>
            <h2 id="brief-h" className="text-base font-semibold">
              Your day: {brief.visits} visit{brief.visits === 1 ? "" : "s"}
            </h2>
            <p className="text-xs text-muted-foreground">
              What to know before you start
            </p>
          </div>
        </div>
        <MorningBriefToggle initial={brief.enabled} />
      </div>

      {facts.length ? (
        <ul className="flex flex-wrap gap-2">
          {facts.map((f) => (
            <li
              key={f.text}
              className="inline-flex items-center gap-2 rounded-lg bg-muted/50 px-2.5 py-1.5 text-xs"
            >
              <span
                className={`grid size-6 place-items-center rounded-md ${f.tone}`}
              >
                <f.icon className="size-3.5" aria-hidden />
              </span>
              {f.text}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <h3 className="inline-flex items-center gap-2 text-sm font-semibold">
            <TriangleAlert className="size-4 text-hue-amber" aria-hidden />
            Look first{" "}
            {brief.attention.length ? (
              <span className="font-normal text-muted-foreground">
                ({brief.attention.length})
              </span>
            ) : null}
          </h3>
          {brief.attention.length ? (
            <ul className="flex flex-col gap-2">
              {brief.attention.map((a) => (
                <li key={a.appointmentId}>
                  <Link
                    href={`/doctor/prep#${a.appointmentId}`}
                    className="flex items-start gap-3 rounded-xl border border-border px-3 py-2 transition-colors hover:bg-muted/60"
                  >
                    <span className="mt-0.5 w-16 shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                      {clock(a.at)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">
                        {a.patient}
                      </span>
                      {a.reasons.map((r) => (
                        <span
                          key={r}
                          className="block text-xs text-muted-foreground"
                        >
                          {r}
                        </span>
                      ))}
                    </span>
                    <ChevronRight
                      className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-hue-mint-soft px-3 py-2 text-sm">
              {brief.visits
                ? "No warnings for today's patients."
                : "Nothing booked yet today."}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="inline-flex items-center gap-2 text-sm font-semibold">
            <Inbox className="size-4 text-hue-sky" aria-hidden />
            Waiting for you
          </h3>
          {brief.inbox.length ? (
            <ul className="flex flex-col gap-2">
              {brief.inbox.map((i) => {
                const m = INBOX[i.key];
                return (
                  <li key={i.key}>
                    <Link
                      href={i.href}
                      className="flex items-center gap-3 rounded-xl border border-border px-3 py-2 transition-colors hover:bg-muted/60"
                    >
                      <span
                        className={`grid size-8 shrink-0 place-items-center rounded-lg ${m.tone}`}
                      >
                        <m.icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="font-semibold tabular-nums">
                          {i.count}
                        </span>{" "}
                        {i.label}
                      </span>
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-xl bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              All caught up.
            </p>
          )}
        </div>
      </div>
      {brief.visits ? (
        <Link
          href="/doctor/prep"
          className="inline-flex w-fit items-center gap-1 text-sm font-medium text-brand hover:underline"
        >
          Open today&apos;s prep for every patient
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : null}
    </section>
  );
}
