"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Droplet,
  Flame,
  Footprints,
  HeartPulse,
  NotebookPen,
  Plus,
  Scale,
  Target,
  Timer,
  Trophy,
} from "lucide-react";
import type { GoalDto, GoalKind, GoalsView } from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";

const META: Record<
  GoalKind,
  { icon: typeof Scale; tone: string; bar: string }
> = {
  weight: {
    icon: Scale,
    tone: "bg-hue-sky-soft text-hue-sky",
    bar: "bg-hue-sky",
  },
  bp: {
    icon: HeartPulse,
    tone: "bg-hue-rose-soft text-hue-rose",
    bar: "bg-hue-rose",
  },
  sugar: {
    icon: Droplet,
    tone: "bg-hue-amber-soft text-hue-amber",
    bar: "bg-hue-amber",
  },
  diary: {
    icon: NotebookPen,
    tone: "bg-hue-lavender-soft text-hue-lavender",
    bar: "bg-hue-lavender",
  },
  steps: {
    icon: Footprints,
    tone: "bg-hue-teal-soft text-hue-teal",
    bar: "bg-hue-teal",
  },
  active: {
    icon: Timer,
    tone: "bg-hue-peach-soft text-hue-peach",
    bar: "bg-hue-peach",
  },
};

export function GoalCard({
  g,
  onEnd,
  busy,
}: {
  g: GoalDto;
  onEnd?: () => void;
  busy?: boolean;
}) {
  const m = META[g.kind];
  return (
    <li className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-2xl ${m.tone}`}
        >
          <m.icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{g.label}</p>
          <p className="text-xs text-muted-foreground">
            Target {g.targetText} · since {formatDate(g.startedAt)}
          </p>
        </div>
        {g.achievedAt ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-hue-mint-soft px-2.5 py-1 text-xs font-semibold text-hue-mint">
            <Trophy className="size-3.5" aria-hidden /> Reached
          </span>
        ) : g.endedAt ? (
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
            Ended
          </span>
        ) : g.onTrack ? (
          <span className="rounded-full bg-hue-mint-soft px-2.5 py-1 text-xs font-semibold text-hue-mint">
            On track
          </span>
        ) : null}
      </div>

      {g.currentText ? (
        <p className="text-sm font-medium">{g.currentText}</p>
      ) : null}
      <div
        className="h-2 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={g.progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full ${m.bar}`}
          style={{ width: `${Math.max(3, g.progress)}%` }}
        />
      </div>
      <p className="text-xs text-muted-foreground">{g.hint}</p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-label="Last 8 weeks">
          {g.weeks.map((w) => (
            <span
              key={w.start}
              title={`Week of ${formatDate(w.start)}${w.met ? ": done" : ""}`}
              className={`size-3.5 rounded-full ${w.met ? m.bar : "bg-muted"}`}
            />
          ))}
        </div>
        <p className="inline-flex items-center gap-1 text-xs font-medium text-hue-peach">
          <Flame className="size-4" aria-hidden />
          {g.streak} week{g.streak === 1 ? "" : "s"} in a row
        </p>
      </div>
      {onEnd ? (
        <button
          type="button"
          onClick={onEnd}
          disabled={busy}
          className="self-start text-xs text-muted-foreground underline-offset-2 hover:underline"
        >
          End this goal
        </button>
      ) : null}
    </li>
  );
}

const field = "h-10 rounded-lg border border-border bg-background px-3 text-sm";

/** Personal goals: weight, BP, fasting sugar or diary days; weekly dots and streak. */
export function GoalsBoard({ view }: { view: GoalsView }) {
  const router = useRouter();
  const free = view.kinds.filter((k) => !k.taken);
  const [kind, setKind] = useState<GoalKind | "">(free[0]?.kind ?? "");
  const [f, setF] = useState({
    current: "",
    target: "",
    sys: "130",
    dia: "80",
    sugar: "110",
    days: "5",
    steps: "5000",
    active: "90",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function add() {
    if (!kind) return;
    setBusy(true);
    setErr(null);
    const body =
      kind === "weight"
        ? { kind, target: f.target, current: f.current || undefined }
        : kind === "bp"
          ? { kind, target: f.sys, target2: f.dia }
          : kind === "sugar"
            ? { kind, target: f.sugar }
            : kind === "steps" || kind === "active"
              ? { kind, target: f[kind] }
              : { kind, target: f.days };
    const res = await fetch("/api/v1/me/goals", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok)
      return setErr(
        (await res?.json().catch(() => null))?.message ??
          "Could not save the goal.",
      );
    setF((p) => ({ ...p, current: "", target: "" }));
    router.refresh();
  }

  async function end(id: string) {
    setBusy(true);
    await fetch(`/api/v1/me/goals/${id}`, { method: "DELETE" }).catch(
      () => null,
    );
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {view.active.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {view.active.map((g) => (
            <GoalCard key={g.id} g={g} busy={busy} onEnd={() => end(g.id)} />
          ))}
        </ul>
      ) : (
        <div className="uv-panel flex items-center gap-3 p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-teal-soft text-hue-teal">
            <Target className="size-5" aria-hidden />
          </span>
          <p className="text-sm text-muted-foreground">
            Pick one goal to start. Small, steady weeks count more than big
            jumps.
          </p>
        </div>
      )}

      {free.length ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
              <Plus className="size-5" aria-hidden />
            </span>
            <h2 className="text-sm font-semibold">Set a goal</h2>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Goal
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as GoalKind)}
                className={field}
              >
                {free.map((k) => (
                  <option key={k.kind} value={k.kind}>
                    {k.label}
                  </option>
                ))}
              </select>
            </label>
            {kind === "weight" ? (
              <>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Weight today (kg)
                  <input
                    inputMode="decimal"
                    value={f.current}
                    onChange={(e) => setF({ ...f, current: e.target.value })}
                    className={`${field} w-28`}
                    placeholder="Optional"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Target (kg)
                  <input
                    inputMode="decimal"
                    value={f.target}
                    onChange={(e) => setF({ ...f, target: e.target.value })}
                    className={`${field} w-28`}
                  />
                </label>
              </>
            ) : kind === "bp" ? (
              <>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Top under
                  <select
                    value={f.sys}
                    onChange={(e) => setF({ ...f, sys: e.target.value })}
                    className={field}
                  >
                    {[120, 125, 130, 135, 140, 150].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Bottom under
                  <select
                    value={f.dia}
                    onChange={(e) => setF({ ...f, dia: e.target.value })}
                    className={field}
                  >
                    {[80, 85, 90].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              </>
            ) : kind === "sugar" ? (
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Fasting under (mg/dL)
                <select
                  value={f.sugar}
                  onChange={(e) => setF({ ...f, sugar: e.target.value })}
                  className={field}
                >
                  {[100, 110, 120, 130, 140].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ) : kind === "steps" || kind === "active" ? (
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                {kind === "steps" ? "Steps a day" : "Minutes a week"}
                <select value={f[kind]} onChange={(e) => setF({ ...f, [kind]: e.target.value })} className={field}>
                  {(kind === "steps" ? [3000, 4000, 5000, 6000, 7500, 8000, 10000] : [30, 60, 90, 120, 150, 200, 300]).map((v) => (
                    <option key={v} value={v}>
                      {v.toLocaleString("en-IN")}
                    </option>
                  ))}
                </select>
              </label>
            ) : kind === "diary" ? (
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Days a week
                <select
                  value={f.days}
                  onChange={(e) => setF({ ...f, days: e.target.value })}
                  className={field}
                >
                  {[3, 4, 5, 6, 7].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <button
              type="button"
              onClick={add}
              disabled={busy || !kind}
              className="uv-btn-primary h-10 px-5"
            >
              Start
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Progress comes from the readings you log on your health record and
            your diary. Ask your doctor what target is right for you.
          </p>
          {err ? <p className="text-sm text-hue-rose">{err}</p> : null}
        </section>
      ) : null}

      {view.ended.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground">
            Recently ended
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {view.ended.map((g) => (
              <GoalCard key={g.id} g={g} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
