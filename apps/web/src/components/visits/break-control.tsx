"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Coffee, TimerReset, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";

export type BreakInfo = { startedAt: string; until: string | null; reason: string | null; reasonLabel: string | null };

const MINUTES = [10, 15, 30, 45, 60] as const;
const REASONS = [
  { id: "emergency", label: "Emergency" },
  { id: "ward", label: "Called to ward / OT" },
  { id: "personal", label: "Personal" },
  { id: "lunch", label: "Lunch / tea" },
] as const;

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/**
 * "Take a break" for a doctor: on every doctor page (variant "bar"), and per
 * doctor on the clinic front desk (variant "chip", with doctorProfileId).
 */
export function BreakControl({
  initial,
  doctorProfileId,
  doctorName,
  variant = "bar",
  onChanged,
}: {
  initial: BreakInfo | null;
  doctorProfileId?: string;
  doctorName?: string;
  variant?: "bar" | "chip";
  onChanged?: (b: BreakInfo | null) => void;
}) {
  const router = useRouter();
  const [brk, setBrk] = useState<BreakInfo | null>(initial);
  const [open, setOpen] = useState(false);
  const dialogRef = useDialogKeys(open, () => setOpen(false));
  const [minutes, setMinutes] = useState<number | null>(15);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // A timed break ends on its own.
  useEffect(() => {
    if (!brk?.until) return;
    const ms = new Date(brk.until).getTime() - Date.now();
    const id = setTimeout(() => {
      setBrk(null);
      setMsg("Break over. Bookings and calling are open again.");
      onChanged?.(null);
      router.refresh();
    }, Math.max(1000, ms));
    return () => clearTimeout(id);
  }, [brk?.until, onChanged, router]);

  const qs = doctorProfileId ? `?doctorProfileId=${encodeURIComponent(doctorProfileId)}` : "";

  async function start() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/v1/me/break", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ minutes, reason, doctorProfileId }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as { break?: BreakInfo; notified?: number; message?: string } | null;
    setBusy(false);
    if (!res?.ok || !json?.break) {
      setMsg(json?.message ?? "Could not start the break. Try again.");
      return;
    }
    setBrk(json.break);
    setOpen(false);
    onChanged?.(json.break);
    const n = json.notified ?? 0;
    setMsg(n ? `Break started. ${n} patient${n === 1 ? "" : "s"} told the visit may start a little later.` : "Break started. New bookings skip this time.");
    router.refresh();
  }

  async function end() {
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/v1/me/break${qs}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setMsg("Could not end the break. Try again.");
      return;
    }
    setBrk(null);
    onChanged?.(null);
    setMsg("Welcome back. Bookings and calling are open again.");
    router.refresh();
  }

  const who = doctorName ? `${doctorName} is` : "You're";
  const backText = brk ? (brk.until ? `back around ${clock(brk.until)}` : "back soon") : "";

  const trigger =
    variant === "chip" ? (
      brk ? (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] text-brand">
            <Coffee className="size-3" aria-hidden /> Break · {backText}
          </span>
          <button type="button" disabled={busy} onClick={() => void end()} className="text-[11px] font-medium text-brand hover:underline">
            Back now
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground ring-1 ring-border hover:bg-muted"
        >
          <Coffee className="size-3" aria-hidden /> Break
        </button>
      )
    ) : brk ? (
      <div className="db-pop-in flex flex-wrap items-center gap-3 rounded-xl border border-brand/30 bg-brand-soft px-4 py-2.5 text-sm">
        <span className="grid size-8 place-items-center rounded-full bg-background text-brand">
          <Coffee className="size-4" aria-hidden />
        </span>
        <p className="min-w-0 flex-1">
          <span className="font-medium text-foreground">{who} on a short break</span>
          <span className="text-muted-foreground">
            {" "}
            · {backText}
            {brk.reasonLabel ? ` · ${brk.reasonLabel}` : ""}. New bookings skip this time.
          </span>
        </p>
        <button type="button" disabled={busy} onClick={() => void end()} className="uv-btn-primary h-8 gap-1.5 px-3 text-xs">
          <TimerReset className="size-3.5" aria-hidden />
          I&apos;m back
        </button>
      </div>
    ) : (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium text-foreground/80 hover:border-brand hover:text-brand"
        >
          <Coffee className="size-3.5" aria-hidden />
          Take a break
        </button>
      </div>
    );

  return (
    <>
      {trigger}
      {msg && variant === "bar" ? (
        <p aria-live="polite" className="-mt-3 text-right text-xs text-muted-foreground">
          {msg}
        </p>
      ) : null}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-[70] flex items-end justify-center bg-foreground/30 p-0 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
              <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="break-title"
                className="db-pop-in w-full max-w-md rounded-t-2xl border border-border bg-background p-5 shadow-xl sm:rounded-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand">
                    <Coffee className="size-5" aria-hidden />
                  </span>
                  <div className="flex-1">
                    <h2 id="break-title" className="text-base font-semibold">
                      {doctorName ? `Break for ${doctorName}` : "Take a short break"}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Booking skips this time, calling pauses, and patients due soon get a gentle note.
                    </p>
                  </div>
                  <button type="button" onClick={() => setOpen(false)} className="uv-btn-ghost size-8 p-0" aria-label="Close">
                    <X className="size-4" aria-hidden />
                  </button>
                </div>

                <p className="mt-4 text-xs font-medium text-muted-foreground">How long?</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[...MINUTES, null].map((m) => (
                    <button
                      key={m ?? "open"}
                      type="button"
                      onClick={() => setMinutes(m)}
                      className={cn(
                        "h-9 rounded-full border px-3 text-sm transition-colors",
                        minutes === m ? "border-brand bg-brand-soft text-brand" : "border-border hover:bg-muted",
                      )}
                    >
                      {m ? `${m} min` : "Until I'm back"}
                    </button>
                  ))}
                </div>

                <p className="mt-4 text-xs font-medium text-muted-foreground">Reason (optional, not shown to patients)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {REASONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setReason(reason === r.id ? null : r.id)}
                      className={cn(
                        "h-8 rounded-full border px-3 text-xs transition-colors",
                        reason === r.id ? "border-brand bg-brand-soft text-brand" : "border-border hover:bg-muted",
                      )}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                {msg ? <p className="mt-3 text-xs text-destructive">{msg}</p> : null}
                <div className="mt-5 flex justify-end gap-2">
                  <button type="button" onClick={() => setOpen(false)} className="uv-btn-ghost h-9 px-3 text-sm">
                    Not now
                  </button>
                  <button type="button" disabled={busy} onClick={() => void start()} className="uv-btn-primary h-9 px-4 text-sm">
                    Start break
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
