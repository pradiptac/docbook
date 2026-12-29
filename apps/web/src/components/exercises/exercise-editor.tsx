"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarRange,
  CheckCheck,
  Dumbbell,
  Plus,
  Send,
  Square,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import type {
  ExerciseItem,
  ExerciseLibraryView,
  ExercisePlanDoctorView,
} from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { ExercisePicture } from "./exercise-picture";
import { askConfirm } from "@/components/ui/ask";

type Draft = {
  templateKey: string;
  title: string;
  titleHi: string | null;
  startsOn: string;
  weeks: number;
  daysPerWeek: number;
  items: ExerciseItem[];
  note: string;
  noteHi: string;
};

function todayKey() {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
}

function fromTemplate(
  lib: ExerciseLibraryView,
  key: string,
  prev?: Draft,
): Draft {
  const t = lib.templates.find((x) => x.key === key);
  if (!t)
    return {
      templateKey: "custom",
      title: "",
      titleHi: null,
      startsOn: prev?.startsOn ?? todayKey(),
      weeks: 4,
      daysPerWeek: 7,
      items: [],
      note: "",
      noteHi: "",
    };
  return {
    templateKey: t.key,
    title: t.title,
    titleHi: t.titleHi,
    startsOn: prev?.startsOn ?? todayKey(),
    weeks: t.weeks,
    daysPerWeek: t.daysPerWeek,
    items: t.items.map((it, i) => {
      const e = lib.exercises.find((x) => x.key === it.key)!;
      return {
        id: `${it.key}-${i + 1}`,
        key: it.key,
        reps: it.reps ?? e.reps,
        sets: it.sets ?? e.sets,
        holdSec: it.holdSec ?? e.holdSec,
        perDay: it.perDay ?? e.perDay,
        note: null,
      };
    }),
    note: t.note,
    noteHi: t.noteHi,
  };
}

function fromPlan(p: ExercisePlanDoctorView): Draft {
  return {
    templateKey: p.templateKey,
    title: p.title,
    titleHi: p.titleHi,
    startsOn: p.startsOn,
    weeks: p.weeks,
    daysPerWeek: p.daysPerWeek,
    items: p.items,
    note: p.note ?? "",
    noteHi: p.noteHi ?? "",
  };
}

function NumberBox({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="flex flex-col gap-0.5 text-[11px] font-medium text-muted-foreground">
      {label}
      <input
        type="number"
        inputMode="numeric"
        className="uv-input h-8 w-16 text-xs tabular-nums text-foreground"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

/** Plan L1: set or edit a home exercise plan. */
export function ExerciseEditor({
  library,
  appointmentId,
  plan,
  onSaved,
  onClose,
}: {
  library: ExerciseLibraryView;
  appointmentId?: string;
  plan?: ExercisePlanDoctorView;
  onSaved: (p: ExercisePlanDoctorView) => void;
  onClose: () => void;
}) {
  const [d, setD] = useState<Draft>(() =>
    plan
      ? fromPlan(plan)
      : fromTemplate(library, library.templates[0]?.key ?? "custom"),
  );
  const [adding, setAdding] = useState("");
  const [hindi, setHindi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sent = !!plan?.sentAt;
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  const setItem = (i: number, patch: Partial<ExerciseItem>) =>
    setD((x) => ({
      ...x,
      items: x.items.map((it, j) => (j === i ? { ...it, ...patch } : it)),
    }));
  const byKey = useMemo(
    () => new Map(library.exercises.map((e) => [e.key, e])),
    [library.exercises],
  );

  function add(key: string) {
    const e = byKey.get(key);
    if (!e) return;
    setD((x) => ({
      ...x,
      items: [
        ...x.items,
        {
          id: `${key}-${Date.now().toString(36)}`,
          key,
          reps: e.reps,
          sets: e.sets,
          holdSec: e.holdSec,
          perDay: e.perDay,
          note: null,
        },
      ],
    }));
    setAdding("");
  }

  async function save(send: boolean) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(
        plan
          ? `/api/v1/doctors/me/exercises/${plan.id}`
          : "/api/v1/doctors/me/exercises",
        {
          method: plan ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ appointmentId, ...d, send }),
        },
      );
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.message ?? "Could not save the plan.");
      onSaved(j.plan);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the plan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-background p-4">
      {!plan ? (
        <label className="flex flex-col gap-1 text-xs font-medium">
          Start from
          <select
            className="uv-input h-10"
            value={d.templateKey}
            onChange={(e) => setD(fromTemplate(library, e.target.value, d))}
          >
            {library.templates.map((t) => (
              <option key={t.key} value={t.key}>
                {t.title}
              </option>
            ))}
            <option value="custom">Blank plan</option>
          </select>
        </label>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-4">
          Plan name
          <input
            className="uv-input h-10"
            value={d.title}
            maxLength={120}
            placeholder="For example, Knee pain"
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
          Starts on
          <DateField
            value={d.startsOn}
            min={todayKey()}
            onChange={(v) => set({ startsOn: v })}
            aria-label="Starts on"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Weeks
          <input
            type="number"
            className="uv-input h-10 tabular-nums"
            min={1}
            max={26}
            value={d.weeks}
            onChange={(e) => set({ weeks: Number(e.target.value) })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Days a week
          <select
            className="uv-input h-10"
            value={d.daysPerWeek}
            onChange={(e) => set({ daysPerWeek: Number(e.target.value) })}
          >
            {[7, 6, 5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n === 7 ? "Every day" : `${n} days`}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium">Exercises</p>
        {d.items.map((it, i) => {
          const e = byKey.get(it.key);
          return (
            <div
              key={it.id}
              className="flex flex-col gap-2.5 rounded-xl bg-muted/40 p-3"
            >
              <div className="flex items-start gap-3">
                <ExercisePicture
                  pose={e?.pose ?? "stand"}
                  focus={e?.focus ?? "knee"}
                  className="w-20 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{e?.title ?? it.key}</p>
                  <p className="text-xs text-muted-foreground">
                    {library.areas.find((a) => a.key === e?.area)?.label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setD((x) => ({
                      ...x,
                      items: x.items.filter((_, j) => j !== i),
                    }))
                  }
                  className="grid size-8 shrink-0 place-items-center rounded-lg bg-hue-rose-soft text-hue-rose transition-colors hover:bg-hue-rose hover:text-white"
                  aria-label={`Remove ${e?.title ?? "exercise"}`}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <NumberBox
                  label="Times"
                  value={it.reps}
                  min={1}
                  max={50}
                  onChange={(n) => setItem(i, { reps: n })}
                />
                <NumberBox
                  label="Sets"
                  value={it.sets}
                  min={1}
                  max={5}
                  onChange={(n) => setItem(i, { sets: n })}
                />
                <NumberBox
                  label="Hold (s)"
                  value={it.holdSec}
                  min={0}
                  max={120}
                  onChange={(n) => setItem(i, { holdSec: n })}
                />
                <NumberBox
                  label="A day"
                  value={it.perDay}
                  min={1}
                  max={6}
                  onChange={(n) => setItem(i, { perDay: n })}
                />
                <input
                  className="uv-input h-8 min-w-48 flex-1 text-xs"
                  placeholder="Note for this exercise (optional)"
                  aria-label={`Note for ${e?.title ?? "this exercise"}`}
                  maxLength={200}
                  value={it.note ?? ""}
                  onChange={(ev) =>
                    setItem(i, { note: ev.target.value || null })
                  }
                />
              </div>
            </div>
          );
        })}
        <label className="flex flex-col gap-1 text-xs font-medium sm:max-w-sm">
          <span className="inline-flex items-center gap-1">
            <Plus className="size-3.5" aria-hidden />
            Add an exercise
          </span>
          <select
            className="uv-input h-10"
            value={adding}
            onChange={(e) => add(e.target.value)}
          >
            <option value="">Choose from the library</option>
            {library.areas.map((a) => (
              <optgroup key={a.key} label={a.label}>
                {library.exercises
                  .filter((e) => e.area === a.key)
                  .map((e) => (
                    <option key={e.key} value={e.key}>
                      {e.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1 text-xs font-medium">
        Advice for the patient
        <textarea
          className="uv-input min-h-20 py-2 text-sm"
          maxLength={1000}
          value={d.note}
          placeholder="For example, when to stop and when to call"
          onChange={(e) => set({ note: e.target.value })}
        />
      </label>
      <button
        type="button"
        onClick={() => setHindi((h) => !h)}
        className="w-fit text-xs font-medium text-primary underline-offset-2 hover:underline"
      >
        {hindi ? "Hide Hindi version" : "Hindi version of the name and advice"}
      </button>
      {hindi ? (
        <div className="grid gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Plan name in Hindi
            <input
              className="uv-input h-10"
              lang="hi"
              value={d.titleHi ?? ""}
              onChange={(e) => set({ titleHi: e.target.value || null })}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Advice in Hindi
            <textarea
              className="uv-input min-h-20 py-2 text-sm"
              lang="hi"
              value={d.noteHi}
              onChange={(e) => set({ noteHi: e.target.value })}
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Exercise steps come in Hindi from the library. If you change the
            English advice, update the Hindi too, or it is left out.
          </p>
        </div>
      ) : null}

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => save(true)}
          disabled={busy}
          className="uv-btn-primary inline-flex h-10 items-center gap-1.5 text-sm"
        >
          {sent ? (
            <CheckCheck className="size-4" aria-hidden />
          ) : (
            <Send className="size-4" aria-hidden />
          )}
          {sent ? "Save and update patient" : "Send to patient"}
        </button>
        {!sent ? (
          <button
            type="button"
            onClick={() => save(false)}
            disabled={busy}
            className="uv-btn-secondary inline-flex h-10 items-center gap-1.5 text-sm"
          >
            Save draft
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="uv-btn-secondary inline-flex h-10 items-center gap-1.5 text-sm"
        >
          <X className="size-4" aria-hidden />
          Close
        </button>
      </div>
    </div>
  );
}

export function statusOf(p: ExercisePlanDoctorView): [string, Hue] {
  if (p.status === "done") return ["Completed", "mint"];
  if (p.status === "stopped") return ["Stopped", "rose"];
  if (!p.sentAt) return ["Draft", "amber"];
  if (p.finished) return ["Finished, not closed", "lavender"];
  return ["Active", "teal"];
}

function painHue(n: number): Hue {
  return n <= 3 ? "mint" : n <= 6 ? "amber" : "rose";
}

/** One plan as a row: dates, how well it is being followed, pain trend, alerts and actions. */
export function ExercisePlanRow({
  p,
  showPatient,
  onEdit,
  onStatus,
}: {
  p: ExercisePlanDoctorView;
  showPatient?: boolean;
  onEdit?: () => void;
  onStatus?: (s: "done" | "stopped") => void;
}) {
  const [label, hue] = statusOf(p);
  const open = p.status === "active";
  const pr = p.progress;
  const trend =
    pr.firstPain != null && pr.lastPain != null && pr.pains.length > 1
      ? pr.lastPain - pr.firstPain
      : null;
  return (
    <div
      id={p.id}
      className="flex scroll-mt-24 flex-col gap-2 rounded-xl bg-muted/40 p-3"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl",
            HUE_TILE.mint,
          )}
        >
          <Dumbbell className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold">{p.title}</p>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                HUE_TILE[hue],
              )}
            >
              {label}
            </span>
          </div>
          {showPatient ? (
            <p className="text-xs text-muted-foreground">
              {p.forName
                ? `${p.forName} (account of ${p.patientName})`
                : p.patientName}
            </p>
          ) : null}
          <p className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
            <CalendarRange className="size-3" aria-hidden />
            {p.startsLabel} to {p.endsLabel} ·{" "}
            {p.daysPerWeek === 7 ? "every day" : `${p.daysPerWeek} days a week`}{" "}
            · {p.items.length} exercise{p.items.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {p.sentAt && pr.elapsed > 0 ? (
        <div className="ms-13 flex flex-wrap items-center gap-1.5 text-xs">
          <span
            className={cn(
              "rounded-full px-2 py-0.5 font-medium tabular-nums",
              HUE_TILE.sky,
            )}
          >
            Followed {pr.full} of {pr.target || pr.elapsed} days
          </span>
          {pr.partly ? (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 font-medium tabular-nums",
                HUE_TILE.amber,
              )}
            >
              {pr.partly} partly
            </span>
          ) : null}
          {open && !p.finished ? (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 font-medium tabular-nums",
                HUE_TILE.lavender,
              )}
            >
              Week {pr.week.index}: {pr.week.done} of {pr.week.target} days
            </span>
          ) : null}
          {pr.lastPain != null ? (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium tabular-nums",
                HUE_TILE[painHue(pr.lastPain)],
              )}
            >
              {trend != null && trend < 0 ? (
                <TrendingDown className="size-3" aria-hidden />
              ) : null}
              {trend != null && trend > 0 ? (
                <TrendingUp className="size-3" aria-hidden />
              ) : null}
              Pain{" "}
              {trend != null
                ? `${pr.firstPain} → ${pr.lastPain}`
                : `${pr.lastPain}/10`}
            </span>
          ) : null}
          {!p.lastLogDay ? (
            <span className="text-muted-foreground">Nothing logged yet</span>
          ) : null}
        </div>
      ) : null}

      {pr.pains.length > 1 ? (
        <div
          className="ms-13 flex h-8 items-end gap-0.5"
          role="img"
          aria-label={`Pain over the last ${pr.pains.length} scores: ${pr.pains.map((x) => x.pain).join(", ")}`}
        >
          {pr.pains.map((x) => (
            <span
              key={x.day}
              className={cn(
                "w-2 rounded-sm",
                painHue(x.pain) === "mint"
                  ? "bg-hue-mint"
                  : painHue(x.pain) === "amber"
                    ? "bg-hue-amber"
                    : "bg-hue-rose",
              )}
              style={{ height: `${Math.max(10, x.pain * 10)}%` }}
              title={`${x.day.split("-").reverse().join("/")}: ${x.pain}/10`}
            />
          ))}
        </div>
      ) : null}

      {p.alert && open ? (
        <div
          className="ms-13 flex items-start gap-2 rounded-lg bg-hue-rose-soft p-2 text-xs text-hue-rose"
          role="status"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <p>
            <span className="font-semibold">{p.alert.label}</span> on{" "}
            {p.alert.dayLabel}
            {p.alert.pain != null ? `: pain ${p.alert.pain}/10` : ""}
            {p.alert.exercise ? `. "${p.alert.exercise}" hurt` : ""}
            {p.alert.note ? `. "${p.alert.note}"` : ""}
          </p>
        </div>
      ) : null}

      {open && (onEdit || onStatus) ? (
        <div className="ms-13 flex flex-wrap gap-2">
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="uv-btn-secondary inline-flex h-8 items-center text-xs"
            >
              Edit
            </button>
          ) : null}
          {onStatus && p.sentAt ? (
            <button
              type="button"
              onClick={() => onStatus("done")}
              className="uv-btn-secondary inline-flex h-8 items-center gap-1 text-xs text-hue-mint"
            >
              <CheckCheck className="size-3.5" aria-hidden />
              Mark complete
            </button>
          ) : null}
          {onStatus ? (
            <button
              type="button"
              onClick={() => onStatus("stopped")}
              className="uv-btn-secondary inline-flex h-8 items-center gap-1 text-xs text-hue-rose"
            >
              <Square className="size-3.5" aria-hidden />
              Stop plan
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function useExerciseStatus(
  replace: (p: ExercisePlanDoctorView) => void,
  setError: (e: string | null) => void,
) {
  return useMemo(
    () => async (p: ExercisePlanDoctorView, status: "done" | "stopped") => {
      if (
        status === "stopped" &&
        !(await askConfirm(
          p.sentAt
            ? `Stop ${p.title}? The patient will be told.`
            : `Stop ${p.title}?`,
          { confirmLabel: "Stop" },
        ))
      )
        return;
      const r = await fetch(`/api/v1/doctors/me/exercises/${p.id}/status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const j = await r.json().catch(() => null);
      if (r.ok && j?.plan) replace(j.plan);
      else setError(j?.message ?? "Could not change the plan.");
    },
    [replace, setError],
  );
}
