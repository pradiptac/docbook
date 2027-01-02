"use client";

import { useState } from "react";
import { BedDouble, CalendarCheck, Footprints, HeartPulse, Lock, Target, Timer, TriangleAlert, type LucideIcon } from "lucide-react";
import type { DoctorActivity } from "@docbook/business-logic";
import { formatDateKey, formatDate } from "@/lib/format-ist";

const num = (n: number) => n.toLocaleString("en-IN");
/** "+600 from the week before" */
const change = (now: number | null, before: number | null, unit = "") => {
  if (now == null || before == null) return null;
  const d = Math.round((now - before) * 10) / 10;
  return d ? `${d > 0 ? "+" : "−"}${num(Math.abs(d))}${unit} from the week before` : "Same as the week before";
};

/** Health tracker: the patient's week when they share it, and the doctor's activity target. */
export function PatientActivityCard({ patientKey, initial }: { patientKey: string; initial: DoctorActivity }) {
  const [target, setTarget] = useState(initial.target);
  const [form, setForm] = useState({
    steps: String(initial.target?.steps ?? ""),
    active: String(initial.target?.active ?? ""),
    note: initial.target?.note ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const s = initial.summary;

  async function save(body: { steps: string; active: string; note: string }) {
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/v1/doctors/me/patients/${encodeURIComponent(patientKey)}/activity`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const j = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) return setMsg({ text: j?.message ?? "Could not save. Please try again.", ok: false });
    setTarget(j.target);
    setForm(body);
    setMsg({ text: j.target ? "Saved. The patient has been told." : "Target removed.", ok: true });
  }

  const stats: Array<{ icon: LucideIcon; tone: string; name: string; value: string; sub: string | null }> = s
    ? [
        {
          icon: Footprints,
          tone: "bg-hue-teal-soft text-hue-teal",
          name: "Average steps a day",
          value: s.week.avgSteps == null ? "–" : num(s.week.avgSteps),
          sub: change(s.week.avgSteps, s.before.avgSteps),
        },
        {
          icon: Timer,
          tone: "bg-hue-peach-soft text-hue-peach",
          name: "Active minutes",
          value: num(s.week.totalMinutes),
          sub: change(s.week.totalMinutes, s.before.totalMinutes),
        },
        { icon: CalendarCheck, tone: "bg-hue-mint-soft text-hue-mint", name: "Active days", value: `${s.week.activeDays} of 7`, sub: null },
        ...(s.week.resting == null
          ? []
          : [
              {
                icon: HeartPulse,
                tone: "bg-hue-rose-soft text-hue-rose",
                name: "Resting heart rate",
                value: `${s.week.resting} bpm`,
                sub: change(s.week.resting, s.before.resting, " bpm"),
              },
            ]),
        ...(s.week.sleepHours == null
          ? []
          : [
              {
                icon: BedDouble,
                tone: "bg-hue-lavender-soft text-hue-lavender",
                name: "Sleep a night",
                value: `${s.week.sleepHours} h`,
                sub: change(s.week.sleepHours, s.before.sleepHours, " h"),
              },
            ]),
        ...(s.readings
          ? [
              {
                icon: TriangleAlert,
                tone: s.readings.outside ? "bg-hue-amber-soft text-hue-amber" : "bg-hue-mint-soft text-hue-mint",
                name: "Readings outside targets",
                value: `${s.readings.outside} of ${s.readings.total}`,
                sub: s.readings.targets === "doctor" ? "Sugar and BP, targets set by a doctor" : "Sugar and BP, the patient's targets",
              },
            ]
          : []),
      ]
    : [];
  const field = "uv-input h-10 w-full";

  return (
    <section className="uv-panel flex flex-col gap-4 p-4 sm:p-5" aria-labelledby="activity-h">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-teal-soft text-hue-teal">
          <Footprints className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="activity-h" className="text-base font-semibold">
            Activity this week
          </h2>
          <p className="text-xs text-muted-foreground">
            {s
              ? `${formatDateKey(s.from)} to ${formatDateKey(s.to)}. Shared by the patient, from their phone or typed. Not for monitoring or emergencies.`
              : "The patient has not shared their activity with you. They can turn it on from their Activity page."}
          </p>
        </div>
      </div>

      {s ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((x) => (
            <li key={x.name} className="flex items-start gap-3 rounded-2xl bg-muted/40 p-3">
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${x.tone}`}>
                <x.icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{x.name}</p>
                <p className="text-lg font-semibold tabular-nums">{x.value}</p>
                {x.sub ? <p className="text-xs text-muted-foreground">{x.sub}</p> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <form
        className="flex flex-col gap-3 border-t border-border pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save(form);
        }}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
            {initial.canSetTarget ? <Target className="size-4" aria-hidden /> : <Lock className="size-4" aria-hidden />}
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold">Activity target</h3>
            <p className="text-xs text-muted-foreground">
              {target
                ? `Set on ${formatDate(target.setAt)}. The patient sees it with your name.`
                : initial.canSetTarget
                  ? "For example after surgery. The patient sees it with your name."
                  : "Targets are part of a care plan. This patient has none."}
            </p>
          </div>
        </div>
        {initial.canSetTarget ? (
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_2fr]">
            <label className="flex flex-col gap-1 text-xs font-medium">
              Steps a day
              <input
                type="number"
                min={1000}
                max={40000}
                value={form.steps}
                onChange={(e) => setForm({ ...form, steps: e.target.value })}
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Active minutes a week
              <input
                type="number"
                min={10}
                max={2000}
                value={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.value })}
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Note for the patient (optional)
              <input maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={field} />
            </label>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          {initial.canSetTarget ? (
            <button type="submit" disabled={busy || (!form.steps && !form.active)} className="uv-btn-primary h-9 px-4 text-sm disabled:opacity-50">
              Save target
            </button>
          ) : null}
          {target ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void save({ steps: "", active: "", note: "" })}
              className="uv-btn-ghost h-9 px-4 text-sm"
            >
              Remove target
            </button>
          ) : null}
          {msg ? (
            <p role="status" className={`text-sm ${msg.ok ? "text-hue-mint" : "text-destructive"}`}>
              {msg.text}
            </p>
          ) : null}
        </div>
      </form>
    </section>
  );
}
