"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Baby,
  CalendarHeart,
  Check,
  ClipboardList,
  Footprints,
  HeartPulse,
  Hospital,
  Pill,
  Phone,
  ScanLine,
  Stethoscope,
  Syringe,
  TestTube,
  Timer,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { PregnancyView } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { formatDateKey, istDateKey } from "@/lib/format-ist";
import { askConfirm } from "@/components/ui/ask";

type Data = {
  pregnancies: PregnancyView[];
  people: { key: string; name: string }[];
};
type Item = PregnancyView["items"][number];

const KIND: Record<
  Item["kind"],
  { icon: LucideIcon; tone: string; label: string }
> = {
  visit: {
    icon: Stethoscope,
    tone: "bg-hue-teal-soft text-hue-teal",
    label: "Check-up",
  },
  test: { icon: TestTube, tone: "bg-hue-sky-soft text-hue-sky", label: "Test" },
  scan: {
    icon: ScanLine,
    tone: "bg-hue-lavender-soft text-hue-lavender",
    label: "Scan",
  },
  vaccine: {
    icon: Syringe,
    tone: "bg-hue-mint-soft text-hue-mint",
    label: "Vaccine",
  },
  plan: {
    icon: Hospital,
    tone: "bg-hue-peach-soft text-hue-peach",
    label: "Plan",
  },
  habit: {
    icon: Pill,
    tone: "bg-hue-amber-soft text-hue-amber",
    label: "Every day",
  },
};

const TRIMESTER = [
  "",
  "First trimester",
  "Second trimester",
  "Third trimester",
];

async function send(
  url: string,
  method: string,
  body?: unknown,
): Promise<Data> {
  const res = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => null)) as
    (Data & { message?: string }) | null;
  if (!res.ok)
    throw new Error(data?.message ?? "Something went wrong. Please try again.");
  return data as Data;
}

export function WarningSigns({ signs }: { signs: string[] }) {
  return (
    <section
      className="flex items-start gap-3 rounded-2xl border border-hue-rose/30 bg-hue-rose-soft p-4"
      aria-labelledby="warn-h"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-background text-hue-rose">
        <Phone className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-col gap-2">
        <h2 id="warn-h" className="font-heading text-base font-medium">
          Call your doctor or go to the hospital now if you have
        </h2>
        <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {signs.map((s) => (
            <li key={s} className="flex items-start gap-2">
              <TriangleAlert
                className="mt-0.5 size-3.5 shrink-0 text-hue-rose"
                aria-hidden
              />
              {s}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function StartForm({
  people,
  onStarted,
}: {
  people: Data["people"];
  onStarted: (d: Data) => void;
}) {
  const [member, setMember] = useState(people[0]?.key ?? "self");
  const [mode, setMode] = useState<"lmp" | "due">("lmp");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onStarted(
        await send("/api/v1/me/pregnancy", "POST", {
          member,
          ...(mode === "lmp" ? { lmpDate: date } : { dueDate: date }),
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={start} className="uv-panel flex flex-col gap-4 p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-rose-soft text-hue-rose">
          <CalendarHeart className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col">
          <h2 className="font-heading text-lg font-medium">
            Start following a pregnancy
          </h2>
          <p className="text-sm text-muted-foreground">
            See the week, what to plan next, and a kick counter from 28 weeks.
          </p>
        </div>
      </div>
      {people.length > 1 ? (
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          For
          <div className="flex flex-wrap gap-2">
            {people.map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={member === p.key}
                onClick={() => setMember(p.key)}
                className={`h-9 rounded-full border px-4 text-sm font-normal transition-colors ${
                  member === p.key
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-border hover:border-brand"
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5 text-sm font-medium">
        I know
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["lmp", "First day of the last period"],
              ["due", "The due date"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={mode === k}
              onClick={() => setMode(k)}
              className={`h-9 rounded-full border px-4 text-sm font-normal transition-colors ${
                mode === k
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-border hover:border-brand"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <label className="flex max-w-xs flex-col gap-1.5 text-sm font-medium">
        {mode === "lmp" ? "Last period started on" : "Due date"}
        <DateField
          value={date}
          onChange={setDate}
          max={mode === "lmp" ? istDateKey() : undefined}
          min={mode === "due" ? istDateKey() : undefined}
        />
      </label>
      <p className="text-xs text-muted-foreground">
        This also marks the health profile as pregnant, so doctors writing a
        prescription see it without having to ask.
      </p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy || !date}
        className="uv-btn-primary h-10 w-fit px-4 text-sm"
      >
        {busy ? "Starting…" : "Start"}
      </button>
    </form>
  );
}

function KickCounter({
  p,
  onSaved,
}: {
  p: PregnancyView;
  onSaved: (d: Data) => void;
}) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [kicks, setKicks] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (startedAt === null) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [startedAt]);

  const elapsed = startedAt
    ? Math.max(0, Math.floor((now - startedAt) / 1000))
    : 0;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  async function save() {
    if (startedAt === null) return;
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await send(`/api/v1/me/pregnancy/${p.id}/kicks`, "POST", {
          kicks,
          minutes: Math.max(1, Math.ceil((Date.now() - startedAt) / 60_000)),
        }),
      );
      setStartedAt(null);
      setKicks(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4"
      aria-labelledby="kick-h"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-peach-soft text-hue-peach">
          <Footprints className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col">
          <h2 id="kick-h" className="font-heading text-base font-medium">
            Kick counter
          </h2>
          <p className="text-xs text-muted-foreground">
            Once a day, when the baby is usually active: count kicks, rolls or
            flutters until you reach 10. Most babies get there within 2 hours.
          </p>
        </div>
      </div>
      {!p.kickCounterOpen ? (
        <p className="text-sm text-muted-foreground">
          The kick counter opens at 28 weeks.
        </p>
      ) : startedAt === null ? (
        <button
          type="button"
          onClick={() => {
            setStartedAt(Date.now());
            setNow(Date.now());
            setKicks(0);
          }}
          className="uv-btn-primary h-10 w-fit px-4 text-sm"
        >
          <Timer className="size-4" aria-hidden /> Start counting
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setKicks((k) => Math.min(100, k + 1))}
            className="grid size-28 place-items-center rounded-full bg-hue-peach text-white shadow-sm transition-transform active:scale-95"
            aria-label={`Kick felt. ${kicks} so far`}
          >
            <span className="flex flex-col items-center">
              <span className="font-heading text-4xl font-semibold tabular-nums">
                {kicks}
              </span>
              <span className="text-xs">Tap for each kick</span>
            </span>
          </button>
          <div className="flex flex-col gap-2">
            <span className="text-sm text-muted-foreground">
              Time{" "}
              <span className="font-medium tabular-nums text-foreground">
                {mm}:{ss}
              </span>
            </span>
            {kicks >= 10 ? (
              <span className="inline-flex items-center gap-1 text-sm text-hue-mint">
                <Check className="size-4" aria-hidden /> 10 kicks reached
              </span>
            ) : elapsed > 7200 ? (
              <span className="text-sm text-hue-rose">
                Over 2 hours. Call your doctor today.
              </span>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void save()}
                disabled={busy}
                className="uv-btn-primary h-9 px-4 text-sm"
              >
                {busy ? "Saving…" : "Stop and save"}
              </button>
              <button
                type="button"
                onClick={() => setStartedAt(null)}
                className="uv-btn-ghost h-9 px-3 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {p.kicks.length ? (
        <ul className="flex flex-col divide-y divide-border text-sm">
          {p.kicks.slice(0, 7).map((k) => (
            <li key={k.id} className="flex items-center gap-3 py-2">
              <span
                className={`size-2.5 shrink-0 rounded-full ${k.needsDoctor ? "bg-hue-rose" : "bg-hue-mint"}`}
                aria-hidden
              />
              <span className="tabular-nums">
                {formatDateKey(k.startedAt.slice(0, 10))}
              </span>
              <span className="flex-1 text-muted-foreground">
                {k.kicks} kicks in {k.minutes} min
              </span>
              {k.needsDoctor ? (
                <span className="text-xs text-hue-rose">Call your doctor</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function ItemRow({
  i,
  onToggle,
  busy,
  readOnly,
}: {
  i: Item;
  onToggle?: () => void;
  busy?: boolean;
  readOnly?: boolean;
}) {
  const k = KIND[i.kind];
  const done = i.state === "done";
  return (
    <li className="flex items-center gap-3 rounded-xl p-2">
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-lg ${k.tone}`}
      >
        <k.icon className="size-4" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium">{i.label}</span>
        <span className="text-xs text-muted-foreground">
          {i.kind === "habit"
            ? `Weeks ${i.fromWeek}–${i.toWeek}`
            : `Weeks ${i.fromWeek}–${i.toWeek} · ${formatDateKey(i.fromDate)} to ${formatDateKey(i.toDate)}`}
          {done && i.doneOn ? ` · done ${formatDateKey(i.doneOn)}` : ""}
        </span>
        <span className="text-xs text-muted-foreground">{i.hint}</span>
      </span>
      {i.kind === "habit" || readOnly ? null : (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${i.label}: ${done ? "done" : "not done"}`}
          disabled={busy}
          onClick={onToggle}
          className={`grid size-8 shrink-0 place-items-center rounded-lg border transition-colors ${
            done
              ? "border-hue-mint bg-hue-mint text-white"
              : "border-border hover:border-brand"
          }`}
        >
          {done ? <Check className="size-4" aria-hidden /> : null}
        </button>
      )}
    </li>
  );
}

export function PregnancySchedule({
  p,
  onToggle,
  busy,
  readOnly,
}: {
  p: PregnancyView;
  onToggle?: (i: Item) => void;
  busy?: boolean;
  readOnly?: boolean;
}) {
  const groups: { key: Item["state"]; title: string; tone: string }[] = [
    { key: "now", title: "Now", tone: "text-hue-sky" },
    {
      key: "missed",
      title: "Missed? Ask your doctor if it can still be done",
      tone: "text-hue-amber",
    },
    { key: "later", title: "Coming up", tone: "text-muted-foreground" },
    { key: "habit", title: "Every day", tone: "text-muted-foreground" },
    { key: "done", title: "Done", tone: "text-hue-mint" },
  ];
  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => {
        const items = p.items.filter(
          (i) => i.state === g.key && (g.key !== "habit" || (p.week >= i.fromWeek && p.week <= i.toWeek)),
        );
        if (!items.length) return null;
        return (
          <section key={g.key} className="uv-panel flex flex-col gap-1 p-3">
            <h3 className={`px-2 text-sm font-medium ${g.tone}`}>
              {readOnly && g.key === "missed" ? "Not marked done" : g.title}
            </h3>
            <ul className="flex flex-col">
              {items.map((i) => (
                <ItemRow
                  key={i.key}
                  i={i}
                  busy={busy}
                  readOnly={readOnly}
                  onToggle={onToggle ? () => onToggle(i) : undefined}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function PregnancyBoard({ initial }: { initial: Data }) {
  const [data, setData] = useState(initial);
  const [activeId, setActiveId] = useState(initial.pregnancies[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editDue, setEditDue] = useState<string | null>(null);
  const [ended, setEnded] = useState<"born" | "ended" | null>(null);
  const p = useMemo(
    () =>
      data.pregnancies.find((x) => x.id === activeId) ??
      data.pregnancies[0] ??
      null,
    [data, activeId],
  );

  async function run(fn: () => Promise<Data>) {
    setBusy(true);
    setError(null);
    try {
      const d = await fn();
      setData(d);
      return d;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  if (!p) {
    return (
      <div className="flex flex-col gap-4">
        {ended ? (
          <div className="uv-panel flex items-start gap-3 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
              {ended === "born" ? (
                <Baby className="size-5" aria-hidden />
              ) : (
                <HeartPulse className="size-5" aria-hidden />
              )}
            </span>
            <div className="flex flex-col gap-2 text-sm">
              {ended === "born" ? (
                <>
                  <p className="font-medium">
                    Congratulations. The profile now says breastfeeding, so
                    prescriptions stay safe for the baby.
                  </p>
                  <Link
                    href="/patient/family"
                    className="text-brand underline-offset-2 hover:underline"
                  >
                    Add the baby to your family to start the vaccine schedule
                    and growth chart
                  </Link>
                </>
              ) : (
                <p>
                  We&apos;re sorry. The pregnancy is closed and the profile no
                  longer says pregnant. Your doctor is there if you want to
                  talk.
                </p>
              )}
            </div>
          </div>
        ) : null}
        <StartForm
          people={data.people}
          onStarted={(d) => {
            setData(d);
            setActiveId(d.pregnancies[d.pregnancies.length - 1]?.id ?? null);
            setEnded(null);
          }}
        />
      </div>
    );
  }

  const label = p.name ? `${p.name}'s pregnancy` : "Your pregnancy";
  return (
    <div className="flex flex-col gap-4">
      {data.pregnancies.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {data.pregnancies.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === p.id}
              onClick={() => setActiveId(x.id)}
              className={`h-9 rounded-full border px-4 text-sm ${x.id === p.id ? "border-brand bg-brand-soft text-brand" : "border-border"}`}
            >
              {x.name ?? "Me"}
            </button>
          ))}
        </div>
      ) : null}

      <section className="uv-panel flex flex-col gap-4 p-5" aria-label={label}>
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
            <Baby className="size-7" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className="font-heading text-2xl font-semibold tabular-nums">
              Week {p.week}
              {p.day ? (
                <span className="text-base font-normal text-muted-foreground">
                  {" "}
                  + {p.day} {p.day === 1 ? "day" : "days"}
                </span>
              ) : null}
            </span>
            <span className="text-sm text-muted-foreground">
              {TRIMESTER[p.trimester]}
              {p.babySize ? ` · baby is ${p.babySize}` : ""}
            </span>
          </div>
          <div className="flex flex-col items-start gap-0.5 text-sm sm:items-end">
            <span className="text-muted-foreground">Due date</span>
            <span className="font-medium tabular-nums">
              {formatDateKey(p.dueDate)}
            </span>
            <span className="text-xs text-muted-foreground">
              {p.daysLeft > 0
                ? `${p.daysLeft} days to go`
                : p.daysLeft === 0
                  ? "Today"
                  : `${-p.daysLeft} days past`}
            </span>
          </div>
        </div>
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={p.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="How far along"
        >
          <div
            className="h-full rounded-full bg-hue-rose"
            style={{ width: `${p.progress}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <ClipboardList className="size-4 text-hue-teal" aria-hidden />{" "}
            {p.counts.done} of {p.counts.total} check-ups, scans and tests done
          </span>
          {editDue === null ? (
            <button
              type="button"
              onClick={() => setEditDue(p.dueDate)}
              className="text-brand underline-offset-2 hover:underline"
            >
              Doctor changed the due date?
            </button>
          ) : (
            <span className="flex flex-wrap items-center gap-2">
              <DateField value={editDue} onChange={setEditDue} />
              <button
                type="button"
                disabled={busy}
                className="uv-btn-secondary h-9 px-3 text-sm"
                onClick={() =>
                  void run(() =>
                    send(`/api/v1/me/pregnancy/${p.id}`, "PATCH", {
                      dueDate: editDue,
                    }),
                  ).then((d) => d && setEditDue(null))
                }
              >
                Save
              </button>
              <button
                type="button"
                className="uv-btn-ghost h-9 px-3 text-sm"
                onClick={() => setEditDue(null)}
              >
                Cancel
              </button>
            </span>
          )}
        </div>
      </section>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <WarningSigns signs={p.warningSigns} />

      <KickCounter p={p} onSaved={setData} />

      <PregnancySchedule
        p={p}
        busy={busy}
        onToggle={(i) =>
          void run(() =>
            send(`/api/v1/me/pregnancy/${p.id}/items`, "PUT", {
              itemKey: i.key,
              done: i.state !== "done",
            }),
          )
        }
      />
      <p className="text-xs text-muted-foreground">
        A guide based on usual practice in India. Your doctor may plan things
        differently, and their advice comes first.
      </p>

      <section className="uv-panel flex flex-wrap items-center gap-3 p-4">
        <span className="flex-1 text-sm text-muted-foreground">
          When the pregnancy ends, close it here.
        </span>
        <button
          type="button"
          disabled={busy}
          className="uv-btn-secondary h-9 px-4 text-sm"
          onClick={async () => {
            if (
              !(await askConfirm(
                "Mark the baby as born? This closes the pregnancy.",
              ))
            )
              return;
            void run(() =>
              send(`/api/v1/me/pregnancy/${p.id}`, "PATCH", {
                outcome: "born",
              }),
            ).then((d) => d && setEnded("born"));
          }}
        >
          Baby is born
        </button>
        <button
          type="button"
          disabled={busy}
          className="uv-btn-ghost h-9 px-4 text-sm"
          onClick={async () => {
            if (!(await askConfirm("Close this pregnancy?", { confirmLabel: "Close" }))) return;
            void run(() =>
              send(`/api/v1/me/pregnancy/${p.id}`, "PATCH", {
                outcome: "ended",
              }),
            ).then((d) => d && setEnded("ended"));
          }}
        >
          Pregnancy ended
        </button>
      </section>
    </div>
  );
}
