"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarOff, Clock3, Coffee, Plane, Sun, TimerReset } from "lucide-react";
import { cn } from "@/lib/utils";

const LATE = [15, 30, 45, 60];

const BLOCKS = [
  { preset: "rest_of_today", label: "Off for the rest of today", icon: Coffee },
  { preset: "today", label: "Day off today", icon: Sun },
  { preset: "tomorrow", label: "Day off tomorrow", icon: CalendarOff },
  { preset: "next_7_days", label: "Away for 7 days", icon: Plane },
] as const;

/** Doctor's quick day controls: "running late" notice and one-tap time off. */
export function DoctorDayBar({ runningLate }: { runningLate: number | null }) {
  const router = useRouter();
  const [late, setLate] = useState(runningLate);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<(typeof BLOCKS)[number] | null>(null);

  async function post(body: object) {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/v1/me/doctor-day", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setBusy(false);
    const json = (await res?.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res?.ok) {
      setMsg((json?.message as string) ?? "Could not update. Try again.");
      return null;
    }
    return json;
  }

  async function setRunningLate(minutes: number | null) {
    const r = await post({ action: "late", minutes });
    if (!r) return;
    setLate(minutes);
    const n = Number(r.notified ?? 0);
    setMsg(
      minutes
        ? `Patients notified: ${n}. The notice clears at midnight.`
        : `Back on time. ${n ? `${n} patient${n === 1 ? "" : "s"} told.` : ""}`,
    );
  }

  async function block(preset: string) {
    const r = await post({ action: "block", preset });
    setConfirm(null);
    if (!r) return;
    const affected = Number(r.affectedAppointments ?? 0);
    setMsg(
      affected
        ? `Time blocked. ${affected} booked visit${affected === 1 ? "" : "s"} still stand. Move or cancel them in the list below.`
        : "Time blocked. New bookings will skip it.",
    );
    router.refresh();
  }

  return (
    <section className="uv-panel flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-sm font-medium">
            <Clock3 className="size-4 text-amber-600" aria-hidden />
            Running late?
          </span>
          {LATE.map((m) => (
            <button
              key={m}
              type="button"
              disabled={busy}
              onClick={() => void setRunningLate(m)}
              className={cn(
                "h-8 rounded-full px-3 text-xs font-medium transition-colors",
                late === m
                  ? "bg-amber-500 text-white"
                  : "bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-200",
              )}
            >
              {m} min
            </button>
          ))}
          {late ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void setRunningLate(null)}
              className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-medium text-emerald-700 ring-1 ring-emerald-500/30 hover:bg-emerald-500/10 dark:text-emerald-300"
            >
              <TimerReset className="size-3.5" aria-hidden />
              On time now
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Time off</span>
          {BLOCKS.map((b) => {
            const Icon = b.icon;
            return (
              <button
                key={b.preset}
                type="button"
                disabled={busy}
                onClick={() => setConfirm(b)}
                title={b.label}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-muted px-3 text-xs font-medium text-foreground/80 hover:bg-muted/70"
              >
                <Icon className="size-3.5" aria-hidden />
                <span className="max-sm:hidden">{b.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      {confirm ? (
        <div className="db-pop-in flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">
            <span className="font-medium">{confirm.label}?</span>{" "}
            <span className="text-muted-foreground">New bookings stop for that time. Existing visits are kept.</span>
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void block(confirm.preset)} className="uv-btn-primary h-8 px-3 text-xs">
              Block time
            </button>
            <button type="button" onClick={() => setConfirm(null)} className="uv-btn-ghost h-8 px-3 text-xs">
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {msg ? (
        <p aria-live="polite" className="text-xs text-muted-foreground">
          {msg}
        </p>
      ) : null}
    </section>
  );
}
