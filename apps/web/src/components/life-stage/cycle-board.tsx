"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  Droplet,
  Info,
  Lock,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { CycleView } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDateKey, istDateKey } from "@/lib/format-ist";
import { askConfirm } from "@/components/ui/ask";

const DAY = 86_400_000;
const keyOf = (d: Date) => d.toISOString().slice(0, 10);
const parse = (k: string) => new Date(`${k}T00:00:00Z`);
const between = (a: string, b: string) =>
  Math.round((parse(b).getTime() - parse(a).getTime()) / DAY);

async function send(
  url: string,
  method: string,
  body?: unknown,
): Promise<CycleView> {
  const res = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => null)) as
    (CycleView & { message?: string }) | null;
  if (!res.ok)
    throw new Error(data?.message ?? "Something went wrong. Please try again.");
  return data as CycleView;
}

function Stat({
  icon: Icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="uv-panel flex items-center gap-3 p-3">
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-xs text-muted-foreground">{label}</span>
        <span className="font-heading text-lg font-semibold leading-tight tabular-nums">
          {value}
        </span>
        {hint ? (
          <span className="truncate text-xs text-muted-foreground">{hint}</span>
        ) : null}
      </div>
    </div>
  );
}

/** Three months: logged period days, predicted ones, and the fertile-window estimate. */
export function CycleCalendar({
  view,
}: {
  view: Pick<CycleView, "summary" | "logs">;
}) {
  const today = istDateKey();
  const { logged, predicted, fertile } = useMemo(() => {
    const logged = new Set<string>();
    for (const l of view.logs) {
      const days = l.endOn
        ? between(l.startOn, l.endOn) + 1
        : Math.min(view.summary.periodDays, between(l.startOn, today) + 1);
      for (let i = 0; i < Math.max(1, days); i++)
        logged.add(keyOf(new Date(parse(l.startOn).getTime() + i * DAY)));
    }
    const predicted = new Set<string>();
    for (const s of view.summary.upcoming) {
      for (let i = 0; i < view.summary.periodDays; i++)
        predicted.add(keyOf(new Date(parse(s).getTime() + i * DAY)));
    }
    const fertile = new Set<string>();
    const fw = view.summary.fertileWindow;
    if (fw)
      for (let i = 0; i <= between(fw.from, fw.to); i++)
        fertile.add(keyOf(new Date(parse(fw.from).getTime() + i * DAY)));
    return { logged, predicted, fertile };
  }, [view, today]);

  const base = parse(today);
  const months = [-1, 0, 1].map(
    (o) => new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + o, 1)),
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-3">
        {months.map((m) => {
          const first = (m.getUTCDay() + 6) % 7;
          const count = new Date(
            Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0),
          ).getUTCDate();
          return (
            <div key={keyOf(m)} className="mx-auto flex w-full max-w-64 flex-col gap-1.5 sm:max-w-none">
              <span className="text-sm font-medium">
                {m.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </span>
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted-foreground">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <span key={i}>{d}</span>
                ))}
                {Array.from({ length: first }).map((_, i) => (
                  <span key={`b${i}`} />
                ))}
                {Array.from({ length: count }).map((_, i) => {
                  const k = keyOf(
                    new Date(
                      Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), i + 1),
                    ),
                  );
                  const cls = logged.has(k)
                    ? "bg-hue-rose text-white"
                    : predicted.has(k)
                      ? "border border-dashed border-hue-rose text-hue-rose"
                      : fertile.has(k)
                        ? "bg-hue-teal-soft text-hue-teal"
                        : "text-foreground";
                  return (
                    <span
                      key={k}
                      className={`grid aspect-square place-items-center rounded-md text-xs tabular-nums ${cls} ${k === today ? "ring-2 ring-brand ring-offset-1 ring-offset-background" : ""}`}
                    >
                      {i + 1}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-hue-rose" aria-hidden /> Period
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="size-3 rounded-sm border border-dashed border-hue-rose"
            aria-hidden
          />{" "}
          Expected
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-hue-teal-soft" aria-hidden />{" "}
          Fertile days (estimate)
        </span>
      </div>
    </div>
  );
}

export function CycleNotes({
  notes,
  doctor,
}: {
  notes: string[];
  doctor?: boolean;
}) {
  if (!notes.length) return null;
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-hue-amber-soft p-4">
      <TriangleAlert
        className="mt-0.5 size-5 shrink-0 text-hue-amber"
        aria-hidden
      />
      <div className="flex flex-col gap-1 text-sm">
        <ul className="flex flex-col gap-0.5">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        {doctor ? null : (
          <p className="text-muted-foreground">
            Cycles change for many reasons, like stress or travel. Worth
            mentioning to a gynaecologist if it keeps happening.
          </p>
        )}
      </div>
    </div>
  );
}

export function CycleBoard({ initial }: { initial: CycleView }) {
  const [view, setView] = useState(initial);
  const [form, setForm] = useState({
    startOn: istDateKey(),
    endOn: "",
    flow: "",
    symptoms: [] as string[],
    note: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const s = view.summary;
  const today = istDateKey();
  const ongoing = view.logs.find(
    (l) => !l.endOn && between(l.startOn, today) <= 14,
  );

  async function run(fn: () => Promise<CycleView>) {
    setBusy(true);
    setError(null);
    try {
      setView(await fn());
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const nextText = !s.nextStart
    ? "Log a period"
    : s.lateDays
      ? `${s.lateDays} ${s.lateDays === 1 ? "day" : "days"} late`
      : between(today, s.nextStart) === 0
        ? "Today"
        : `In ${between(today, s.nextStart)} days`;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={Droplet}
          tone="bg-hue-rose-soft text-hue-rose"
          label="Next period"
          value={nextText}
          hint={
            s.nextStart ? `Expected ${formatDateKey(s.nextStart)}` : undefined
          }
        />
        <Stat
          icon={CalendarDays}
          tone="bg-hue-sky-soft text-hue-sky"
          label="Cycle day"
          value={s.cycleDay ? `Day ${s.cycleDay}` : "—"}
          hint={
            s.lastStart ? `Started ${formatDateKey(s.lastStart)}` : undefined
          }
        />
        <Stat
          icon={RefreshCw}
          tone="bg-hue-lavender-soft text-hue-lavender"
          label="Average cycle"
          value={`${s.cycleDays} days`}
          hint={
            s.cyclesCounted
              ? `From ${s.cyclesCounted} ${s.cyclesCounted === 1 ? "cycle" : "cycles"}${s.shortest != null && s.longest != null && s.shortest !== s.longest ? ` (${s.shortest}–${s.longest})` : ""}`
              : "Usual starting value"
          }
        />
        <Stat
          icon={Sparkles}
          tone="bg-hue-peach-soft text-hue-peach"
          label="Average period"
          value={`${s.periodDays} days`}
          hint={s.cyclesCounted ? "From your logs" : "Usual starting value"}
        />
      </div>

      <CycleNotes notes={s.notes} />

      {ongoing ? (
        <div className="uv-panel flex flex-wrap items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-rose-soft text-hue-rose">
            <Droplet className="size-5" aria-hidden />
          </span>
          <p className="min-w-0 flex-1 text-sm">
            Period started {formatDateKey(ongoing.startOn)}, day{" "}
            {between(ongoing.startOn, today) + 1}.
          </p>
          <button
            type="button"
            disabled={busy}
            className="uv-btn-secondary h-9 px-4 text-sm"
            onClick={() =>
              void run(() =>
                send(`/api/v1/me/cycle/periods/${ongoing.id}`, "PATCH", {
                  endOn: today,
                }),
              )
            }
          >
            It ended today
          </button>
        </div>
      ) : null}

      <section
        className="uv-panel flex flex-col gap-4 p-4"
        aria-labelledby="cal-h"
      >
        <h2 id="cal-h" className="font-heading text-base font-medium">
          Calendar
        </h2>
        <CycleCalendar view={view} />
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {s.reliable
            ? "Predictions come from your own cycles. The fertile days are a rough estimate and not a way to avoid pregnancy."
            : "Log two or three periods and the predictions will follow your own cycle."}
        </p>
      </section>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(() =>
            send("/api/v1/me/cycle/periods", "POST", {
              startOn: form.startOn,
              endOn: form.endOn || null,
              flow: form.flow || null,
              symptoms: form.symptoms,
              note: form.note,
            }),
          ).then(
            (ok) =>
              ok &&
              setForm({
                startOn: istDateKey(),
                endOn: "",
                flow: "",
                symptoms: [],
                note: "",
              }),
          );
        }}
        className="uv-panel flex flex-col gap-3 p-4"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-rose-soft text-hue-rose">
            <Droplet className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col">
            <h2 className="font-heading text-base font-medium">Log a period</h2>
            <p className="text-xs text-muted-foreground">
              Leave the end empty if it hasn&apos;t ended yet.
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium">
            Started on
            <DateField
              value={form.startOn}
              onChange={(v) => setForm((f) => ({ ...f, startOn: v }))}
              max={today}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Ended on (optional)
            <DateField
              value={form.endOn}
              onChange={(v) => setForm((f) => ({ ...f, endOn: v }))}
              max={today}
              min={form.startOn}
            />
          </label>
        </div>
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          Flow
          <div className="flex flex-wrap gap-2">
            {view.flows.map((fl) => (
              <button
                key={fl}
                type="button"
                aria-pressed={form.flow === fl}
                onClick={() =>
                  setForm((f) => ({ ...f, flow: f.flow === fl ? "" : fl }))
                }
                className={`h-8 rounded-full border px-3 text-sm font-normal first-letter:uppercase transition-colors ${
                  form.flow === fl
                    ? "border-hue-rose bg-hue-rose-soft text-hue-rose"
                    : "border-border hover:border-hue-rose"
                }`}
              >
                {fl}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          How you felt
          <div className="flex flex-wrap gap-2">
            {view.symptoms.map((sy) => {
              const on = form.symptoms.includes(sy);
              return (
                <button
                  key={sy}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      symptoms: on
                        ? f.symptoms.filter((x) => x !== sy)
                        : [...f.symptoms, sy],
                    }))
                  }
                  className={`h-8 rounded-full border px-3 text-sm font-normal first-letter:uppercase transition-colors ${
                    on
                      ? "border-hue-lavender bg-hue-lavender-soft text-hue-lavender"
                      : "border-border hover:border-hue-lavender"
                  }`}
                >
                  {sy}
                </button>
              );
            })}
          </div>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Note (only you see it)
          <input
            className="uv-field"
            maxLength={300}
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
          />
        </label>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy || !form.startOn}
          className="uv-btn-primary h-10 w-fit px-4 text-sm"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </form>

      {view.logs.length ? (
        <section
          className="uv-panel flex flex-col p-0"
          aria-labelledby="hist-h"
        >
          <h2
            id="hist-h"
            className="px-4 pt-4 font-heading text-base font-medium"
          >
            Past periods
          </h2>
          <DataList
            listId="patient-cycle-history"
            label="Past periods"
            className="p-4"
            cardsClassName="-mx-4 flex flex-col divide-y divide-border"
            columns={[
              { id: "start", header: "Started" },
              { id: "end", header: "Ended" },
              { id: "days", header: "Days", align: "right" },
              { id: "flow", header: "Flow" },
              { id: "symptoms", header: "Symptoms" },
              { id: "note", header: "Note" },
              { id: "actions", header: "Actions", actions: true },
            ]}
            rows={view.logs.map((l) => {
              const remove = (
                <button
                  type="button"
                  aria-label={`Remove the period from ${formatDateKey(l.startOn)}`}
                  disabled={busy}
                  onClick={async () => {
                    if (!(await askConfirm("Remove this period?", { confirmLabel: "Remove", destructive: true }))) return;
                    void run(() =>
                      send(`/api/v1/me/cycle/periods/${l.id}`, "DELETE"),
                    );
                  }}
                  className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-hue-rose-soft hover:text-hue-rose"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              );
              return {
                id: l.id,
                cells: {
                  start: { v: formatDateKey(l.startOn), sort: l.startOn },
                  end: { v: l.endOn ? formatDateKey(l.endOn) : "Ongoing", sort: l.endOn },
                  days: { v: l.days },
                  flow: { v: l.flow },
                  symptoms: { v: l.symptoms.join(", ") || null },
                  note: { v: l.note },
                  actions: { v: null, node: remove },
                },
                card: (
              <div
                className="flex items-center gap-3 px-4 py-2.5 text-sm"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full bg-hue-rose"
                  aria-hidden
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="tabular-nums">
                    {formatDateKey(l.startOn)}
                    {l.endOn ? ` to ${formatDateKey(l.endOn)}` : " · ongoing"}
                    {l.days ? (
                      <span className="text-muted-foreground">
                        {" "}
                        · {l.days} days
                      </span>
                    ) : null}
                  </span>
                  {l.flow || l.symptoms.length || l.note ? (
                    <span className="truncate text-xs text-muted-foreground first-letter:uppercase">
                      {[l.flow, ...l.symptoms].filter(Boolean).join(", ")}
                      {l.note ? (
                        <span className="normal-case"> · {l.note}</span>
                      ) : null}
                    </span>
                  ) : null}
                </span>
                {remove}
              </div>
                ),
              };
            })}
          />
        </section>
      ) : null}

      <section className="uv-panel flex flex-wrap items-center gap-3 p-4">
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${view.shareWithDoctors ? "bg-hue-teal-soft text-hue-teal" : "bg-muted text-muted-foreground"}`}
        >
          {view.shareWithDoctors ? (
            <Share2 className="size-5" aria-hidden />
          ) : (
            <Lock className="size-5" aria-hidden />
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium">
            {view.shareWithDoctors
              ? "Shared with doctors you've visited"
              : "Private to you"}
          </span>
          <span className="text-xs text-muted-foreground">
            Turn on to let doctors you have a visit with see your cycle dates,
            averages and symptoms before the visit. Your notes stay private.
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={view.shareWithDoctors}
          aria-label="Share with doctors"
          disabled={busy}
          onClick={() =>
            void run(() =>
              send("/api/v1/me/cycle", "PATCH", {
                shareWithDoctors: !view.shareWithDoctors,
              }),
            )
          }
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${view.shareWithDoctors ? "bg-hue-teal" : "bg-muted-foreground/30"}`}
        >
          <span
            className={`absolute left-0 top-1 size-5 rounded-full bg-white shadow transition-transform ${view.shareWithDoctors ? "translate-x-6" : "translate-x-1"}`}
          />
        </button>
      </section>
    </div>
  );
}
