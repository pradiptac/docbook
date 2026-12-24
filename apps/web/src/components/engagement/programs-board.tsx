"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck,
  Check,
  ClipboardList,
  Plus,
  Stethoscope,
  UserRound,
} from "lucide-react";
import type { ProgramDto } from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";
import { TrendLine } from "@/components/engagement/trend-line";
import {
  PROGRAM_LOOK,
  STATUS_LOOK,
  targetLines,
} from "@/components/engagement/program-meta";

/** The patient's health programmes, with progress and a quick log form. */
export function ProgramsBoard() {
  const [items, setItems] = useState<ProgramDto[] | null>(null);
  const load = useCallback(async () => {
    const res = await fetch("/api/v1/me/programs", { cache: "no-store" });
    setItems(res.ok ? await res.json() : []);
  }, []);
  useEffect(() => {
    const id = setTimeout(() => void load(), 0);
    return () => clearTimeout(id);
  }, [load]);

  if (!items)
    return <div className="h-48 animate-pulse rounded-2xl bg-muted" />;
  if (!items.length) {
    return (
      <div className="uv-panel flex items-start gap-3 p-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-teal-soft text-hue-teal">
          <ClipboardList className="size-5" aria-hidden />
        </span>
        <p className="text-sm text-muted-foreground">
          No programmes yet. When your doctor sets targets for sugar, blood
          pressure, weight or thyroid, they appear here with reminders to log
          readings.
        </p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {items.map((p) => (
        <ProgramCard key={p.id} p={p} onLogged={load} />
      ))}
    </div>
  );
}

function ProgramCard({ p, onLogged }: { p: ProgramDto; onLogged: () => void }) {
  const look = PROGRAM_LOOK[p.kind];
  const Icon = look.icon;
  const status = STATUS_LOOK[p.status];
  return (
    <section className="uv-panel flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`grid size-11 shrink-0 place-items-center rounded-2xl ${look.tile}`}
          >
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold">
              {p.label}
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${status.chip}`}
              >
                {status.label}
              </span>
            </h2>
            <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
              <UserRound className="size-3.5" aria-hidden />
              {p.patientName}
              <Stethoscope className="ml-1 size-3.5" aria-hidden />
              {p.doctorName}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarCheck className="size-3.5" aria-hidden />
              Log {p.logs}{" "}
              {p.logEveryDays === 1
                ? "every day"
                : `every ${p.logEveryDays} days`}
              {p.lastLoggedAt ? ` · last ${formatDate(p.lastLoggedAt)}` : ""}
            </span>
          </div>
        </div>
        {p.due ? (
          <span className="rounded-full bg-hue-amber-soft px-2.5 py-1 text-xs font-medium text-hue-amber">
            Reading due
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-hue-mint-soft px-2.5 py-1 text-xs font-medium text-hue-mint">
            <Check className="size-3.5" aria-hidden />
            Logged
          </span>
        )}
      </div>

      {p.note ? (
        <p className="rounded-xl bg-muted/50 px-3 py-2 text-sm">{p.note}</p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {p.metrics.map((m) => (
          <div
            key={m.metric}
            className="flex flex-col gap-2 rounded-xl border border-border p-3"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium">{m.label}</span>
              <span className="text-xs text-muted-foreground">
                Target {m.target}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`text-xl font-semibold tabular-nums ${m.last?.ok === false ? "text-hue-rose" : ""}`}
              >
                {m.last?.text ?? "—"}
              </span>
              {m.inTargetPct != null ? (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {m.inTargetPct}% on target · {m.readings} in 30 days
                </span>
              ) : (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {m.readings} in 30 days
                </span>
              )}
            </div>
            {m.inTargetPct != null ? (
              <div className="h-1.5 rounded-full bg-muted" aria-hidden>
                <div
                  className={`h-full rounded-full ${m.inTargetPct >= 70 ? "bg-hue-mint" : m.inTargetPct >= 40 ? "bg-hue-amber" : "bg-hue-rose"}`}
                  style={{ width: `${Math.max(4, m.inTargetPct)}%` }}
                />
              </div>
            ) : null}
            <TrendLine
              points={m.points}
              lines={targetLines(m.metric, p.targets)}
              className={look.stroke}
              label={`${m.label} trend`}
            />
          </div>
        ))}
      </div>

      <LogForm p={p} onLogged={onLogged} />
    </section>
  );
}

function LogForm({ p, onLogged }: { p: ProgramDto; onLogged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [type, setType] = useState<"bp" | "weight">("bp");
  const member = p.familyMemberId;

  async function post(url: string, body: Record<string, unknown>) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, familyMemberId: member }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.message ?? "Could not save.");
      setMsg({ ok: true, text: "Saved" });
      onLogged();
    } catch (e) {
      setMsg({
        ok: false,
        text: e instanceof Error ? e.message : "Could not save.",
      });
    } finally {
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    if (p.kind === "thyroid")
      return void post("/api/v1/me/lab-values", {
        test: "tsh",
        value: g("value"),
      });
    if (p.kind === "diabetes")
      return void post("/api/v1/me/vitals", {
        type: "sugar",
        value: g("value"),
        context: g("context"),
      });
    if (p.kind === "weight" || (p.kind === "pregnancy" && type === "weight"))
      return void post("/api/v1/me/vitals", {
        type: "weight",
        value: g("value"),
      });
    return void post("/api/v1/me/vitals", {
      type: "bp",
      value: g("value"),
      value2: g("value2"),
    });
  }

  const bpFields = (
    <>
      <input
        name="value"
        inputMode="numeric"
        required
        placeholder="Upper"
        aria-label="Upper number"
        className="uv-input h-9 w-24 text-sm"
      />
      <span className="text-muted-foreground">/</span>
      <input
        name="value2"
        inputMode="numeric"
        required
        placeholder="Lower"
        aria-label="Lower number"
        className="uv-input h-9 w-24 text-sm"
      />
    </>
  );

  return (
    <form
      onSubmit={submit}
      className="flex flex-wrap items-center gap-2 border-t border-border pt-3"
    >
      <span className="w-full text-xs font-medium text-muted-foreground sm:w-auto">
        Log a reading
      </span>
      {p.kind === "diabetes" ? (
        <>
          <input
            name="value"
            inputMode="numeric"
            required
            placeholder="mg/dL"
            aria-label="Sugar in mg/dL"
            className="uv-input h-9 w-24 text-sm"
          />
          <select
            name="context"
            aria-label="When"
            className="uv-input h-9 w-auto text-sm"
            defaultValue="fasting"
          >
            <option value="fasting">Fasting</option>
            <option value="after_meal">After a meal</option>
            <option value="random">Random</option>
          </select>
        </>
      ) : p.kind === "hypertension" ? (
        bpFields
      ) : p.kind === "weight" ? (
        <input
          name="value"
          inputMode="decimal"
          required
          placeholder="kg"
          aria-label="Weight in kg"
          className="uv-input h-9 w-24 text-sm"
        />
      ) : p.kind === "thyroid" ? (
        <input
          name="value"
          inputMode="decimal"
          required
          placeholder="TSH mIU/L"
          aria-label="TSH in mIU/L"
          className="uv-input h-9 w-28 text-sm"
        />
      ) : (
        <>
          <select
            aria-label="Reading"
            className="uv-input h-9 w-auto text-sm"
            value={type}
            onChange={(e) => setType(e.target.value as "bp" | "weight")}
          >
            <option value="bp">Blood pressure</option>
            <option value="weight">Weight</option>
          </select>
          {type === "bp" ? (
            bpFields
          ) : (
            <input
              name="value"
              inputMode="decimal"
              required
              placeholder="kg"
              aria-label="Weight in kg"
              className="uv-input h-9 w-24 text-sm"
            />
          )}
        </>
      )}
      <button
        type="submit"
        disabled={busy}
        className="uv-btn-primary h-9 text-sm"
      >
        <Plus className="size-4" aria-hidden />
        {busy ? "Saving…" : "Add"}
      </button>
      {msg ? (
        <span
          role={msg.ok ? "status" : "alert"}
          className={`text-xs ${msg.ok ? "text-hue-mint" : "text-destructive"}`}
        >
          {msg.text}
        </span>
      ) : null}
    </form>
  );
}
