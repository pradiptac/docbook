"use client";

import { useState } from "react";
import { CalendarPlus, Check } from "lucide-react";
import { cn } from "@/lib/utils";

const PRESETS = [
  { days: 3, label: "3 days" },
  { days: 7, label: "1 week" },
  { days: 14, label: "2 weeks" },
  { days: 30, label: "1 month" },
  { days: 90, label: "3 months" },
  { days: 180, label: "6 months" },
];

function fmt(iso: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

/** Inline "come back in…" control for a queue row. */
export function FollowUpPicker({
  appointmentId,
  current,
}: {
  appointmentId: string;
  current: string | null;
}) {
  const [due, setDue] = useState(current);
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(14);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/me/follow-ups", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ appointmentId, inDays: days, note: note.trim() || null }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      const body = (await res?.json().catch(() => null)) as { message?: string } | null;
      setError(body?.message ?? "Could not save follow-up.");
      return;
    }
    const body = (await res.json()) as { dueDate: string };
    setDue(body.dueDate);
    setOpen(false);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-xs font-medium transition-colors",
          due
            ? "bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
            : "border border-dashed border-brand/40 text-brand hover:bg-brand-soft",
        )}
      >
        {due ? <Check className="size-3.5" aria-hidden /> : <CalendarPlus className="size-3.5" aria-hidden />}
        {due ? `Follow-up ${fmt(due)}` : "Follow-up"}
      </button>
    );
  }

  return (
    <div className="db-pop-in flex w-full flex-col gap-2.5 rounded-xl border border-brand/25 bg-brand-soft/50 p-3">
      <p className="text-xs font-medium text-muted-foreground">Ask the patient to come back in</p>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.days}
            type="button"
            onClick={() => setDays(p.days)}
            className={cn(
              "h-7 rounded-full px-3 text-xs font-medium transition-colors",
              days === p.days ? "bg-brand text-white" : "bg-background text-foreground ring-1 ring-border hover:ring-brand/40",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <input
        className="uv-input h-9 text-sm"
        placeholder="Note for the patient (optional), e.g. bring sugar reports"
        maxLength={300}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => void save()} className="uv-btn-primary h-8 px-3 text-xs">
          {busy ? "Saving…" : "Save & notify patient"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="uv-btn-ghost h-8 px-3 text-xs">
          Cancel
        </button>
      </div>
    </div>
  );
}
