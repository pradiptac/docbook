"use client";

import { useState } from "react";
import { Activity, HeartPulse, Plus, Scale, X } from "lucide-react";
import type { CareVitalSet } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { formatDateTime, istDateKey } from "@/lib/format-ist";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const COLUMNS: DataListColumn[] = [
  { id: "taken", header: "Taken" },
  { id: "bp", header: "BP (mmHg)" },
  { id: "pulse", header: "Pulse (bpm)", align: "right" },
  { id: "weight", header: "Weight (kg)", align: "right" },
  { id: "note", header: "Note" },
  { id: "by", header: "Recorded by" },
  { id: "role", header: "Role" },
];

const ROLE: Record<CareVitalSet["recordedAs"], { label: string; cls: string }> = {
  doctor: { label: "Doctor", cls: "bg-hue-teal-soft text-hue-teal" },
  assistant: { label: "Assistant", cls: "bg-hue-sky-soft text-hue-sky" },
  clinic: { label: "Clinic desk", cls: "bg-hue-lavender-soft text-hue-lavender" },
  patient: { label: "Patient", cls: "bg-muted text-muted-foreground" },
};

function istClock(at = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
}

function Latest({
  icon: Icon,
  tone,
  label,
  value,
  unit,
}: {
  icon: typeof Activity;
  tone: string;
  label: string;
  value: string | null;
  unit: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card p-3">
      <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold tabular-nums">
          {value ?? "—"} {value ? <span className="text-xs font-normal text-muted-foreground">{unit}</span> : null}
        </p>
      </div>
    </div>
  );
}

/**
 * Blood pressure, pulse and weight, with the date and time each was taken
 * and who took it. The doctor, their assistant and the clinic desk can add
 * readings; they go on the patient's own record.
 */
export function CareVitalsPanel({
  endpoint,
  initial,
  canRecord = true,
}: {
  /** e.g. /api/v1/doctors/me/patients/{key}/vitals */
  endpoint: string;
  initial: CareVitalSet[];
  canRecord?: boolean;
}) {
  const [sets, setSets] = useState(initial);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(istDateKey());
  const [time, setTime] = useState(istClock());
  const [sys, setSys] = useState("");
  const [dia, setDia] = useState("");
  const [pulse, setPulse] = useState("");
  const [weight, setWeight] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const latestBp = sets.find((s) => s.bp)?.bp;
  const latestPulse = sets.find((s) => s.pulse != null)?.pulse;
  const latestWeight = sets.find((s) => s.weightKg != null)?.weightKg;

  function startNew() {
    setDate(istDateKey());
    setTime(istClock());
    setSys("");
    setDia("");
    setPulse("");
    setWeight("");
    setNote("");
    setError(null);
    setSaved(null);
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!sys && !dia && !pulse && !weight) return setError("Enter at least one reading.");
    if (Boolean(sys) !== Boolean(dia)) return setError("Enter both blood pressure numbers, e.g. 120 / 80.");
    const takenAt = new Date(`${date}T${time || "00:00"}:00+05:30`);
    if (Number.isNaN(takenAt.getTime())) return setError("Check the date and time.");
    if (takenAt.getTime() > Date.now() + 5 * 60_000) return setError("The reading time cannot be in the future.");

    setBusy(true);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        takenAt: takenAt.toISOString(),
        systolic: sys || null,
        diastolic: dia || null,
        pulse: pulse || null,
        weightKg: weight || null,
        note: note.trim() || null,
      }),
    }).catch(() => null);
    setBusy(false);
    const body = (await res?.json().catch(() => null)) as (CareVitalSet & { message?: string }) | null;
    if (!res?.ok || !body) {
      setError(body?.message ?? "Could not save the reading.");
      return;
    }
    setSets((prev) => [body, ...prev].sort((a, b) => b.takenAt.localeCompare(a.takenAt)));
    setSaved(`Saved for ${formatDateTime(body.takenAt)}.`);
    setOpen(false);
  }

  const num = "uv-input h-10 w-full tabular-nums";

  return (
    <section id="vitals" className="uv-panel flex scroll-mt-24 flex-col gap-3 p-4 sm:p-5" aria-labelledby="vitals-h">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-rose-soft text-hue-rose">
          <HeartPulse className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="vitals-h" className="font-semibold">
            Vitals
          </h2>
          <p className="text-xs text-muted-foreground">Blood pressure, pulse and weight, with the date and time taken</p>
        </div>
        {canRecord && !open ? (
          <button type="button" className="uv-btn-primary h-9 gap-1.5 px-3 text-sm" onClick={startNew}>
            <Plus className="size-4" aria-hidden /> Record vitals
          </button>
        ) : null}
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <Latest
          icon={Activity}
          tone="bg-hue-rose-soft text-hue-rose"
          label="Blood pressure"
          value={latestBp ? `${latestBp.systolic}/${latestBp.diastolic}` : null}
          unit="mmHg"
        />
        <Latest icon={HeartPulse} tone="bg-hue-peach-soft text-hue-peach" label="Pulse" value={latestPulse != null ? String(latestPulse) : null} unit="bpm" />
        <Latest icon={Scale} tone="bg-hue-sky-soft text-hue-sky" label="Weight" value={latestWeight != null ? String(latestWeight) : null} unit="kg" />
      </div>

      {saved ? (
        <p className="db-pop-in rounded-xl bg-hue-mint-soft px-3 py-2 text-sm text-hue-mint" role="status">
          {saved}
        </p>
      ) : null}

      {open ? (
        <form onSubmit={(e) => void save(e)} className="db-pop-in flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-3 sm:p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              Date
              <DateField value={date} max={istDateKey()} onChange={setDate} aria-label="Date taken" required />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Time
              <input className="uv-input h-10 tabular-nums" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <fieldset className="flex flex-col gap-1 text-sm">
              <legend className="mb-1 flex items-center gap-1.5">
                <Activity className="size-3.5 text-hue-rose" aria-hidden /> Blood pressure <span className="text-xs text-muted-foreground">mmHg</span>
              </legend>
              <div className="flex items-center gap-1.5">
                <input className={num} inputMode="numeric" placeholder="120" aria-label="Systolic" value={sys} onChange={(e) => setSys(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} />
                <span className="text-muted-foreground">/</span>
                <input className={num} inputMode="numeric" placeholder="80" aria-label="Diastolic" value={dia} onChange={(e) => setDia(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} />
              </div>
            </fieldset>
            <label className="flex flex-col gap-1 text-sm">
              <span className="flex items-center gap-1.5">
                <HeartPulse className="size-3.5 text-hue-peach" aria-hidden /> Pulse <span className="text-xs text-muted-foreground">bpm</span>
              </span>
              <input className={num} inputMode="numeric" placeholder="72" value={pulse} onChange={(e) => setPulse(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="flex items-center gap-1.5">
                <Scale className="size-3.5 text-hue-sky" aria-hidden /> Weight <span className="text-xs text-muted-foreground">kg</span>
              </span>
              <input className={num} inputMode="decimal" placeholder="64.5" value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^\d.]/g, "").slice(0, 5))} />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            <span>
              Note <span className="text-xs text-muted-foreground">(optional, e.g. &quot;after a short rest&quot;)</span>
            </span>
            <input className="uv-input h-10" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="uv-btn-ghost h-10 gap-1.5 px-4" onClick={() => setOpen(false)}>
              <X className="size-4" aria-hidden /> Cancel
            </button>
            <button type="submit" className="uv-btn-primary h-10 px-4" disabled={busy}>
              {busy ? "Saving…" : "Save reading"}
            </button>
          </div>
        </form>
      ) : null}

      {sets.length ? (
        <DataList
          listId="provider-patient-vitals"
          label="Vitals"
          columns={COLUMNS}
          cardsClassName="divide-y divide-border"
          rows={sets.map((s) => {
            const role = ROLE[s.recordedAs] ?? ROLE.patient;
            return {
              id: `${s.takenAt}-${s.recordedBy}`,
              cells: {
                taken: { v: formatDateTime(s.takenAt), sort: s.takenAt },
                bp: { v: s.bp ? `${s.bp.systolic}/${s.bp.diastolic}` : null, sort: s.bp?.systolic },
                pulse: { v: s.pulse },
                weight: { v: s.weightKg },
                note: { v: s.note },
                by: { v: s.recordedBy },
                role: { v: role.label },
              },
              card: (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5 text-sm">
                  <span className="min-w-0 basis-44 font-medium tabular-nums">{formatDateTime(s.takenAt)}</span>
                  <span className="flex flex-1 flex-wrap gap-1.5">
                    {s.bp ? (
                      <span className="rounded-full bg-hue-rose-soft px-2 py-0.5 text-xs text-hue-rose tabular-nums">
                        BP {s.bp.systolic}/{s.bp.diastolic}
                      </span>
                    ) : null}
                    {s.pulse != null ? (
                      <span className="rounded-full bg-hue-peach-soft px-2 py-0.5 text-xs text-hue-peach tabular-nums">
                        Pulse {s.pulse}
                      </span>
                    ) : null}
                    {s.weightKg != null ? (
                      <span className="rounded-full bg-hue-sky-soft px-2 py-0.5 text-xs text-hue-sky tabular-nums">{s.weightKg} kg</span>
                    ) : null}
                    {s.note ? <span className="text-xs text-muted-foreground">{s.note}</span> : null}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    {s.recordedBy}
                    <span className={cn("rounded-full px-2 py-0.5 font-medium", role.cls)}>{role.label}</span>
                  </span>
                </div>
              ),
            };
          })}
        />
      ) : (
        <p className="text-sm text-muted-foreground">No readings yet.</p>
      )}
    </section>
  );
}
