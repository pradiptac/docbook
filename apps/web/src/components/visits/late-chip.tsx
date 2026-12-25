"use client";

import { useState } from "react";
import { Clock, X } from "lucide-react";
import { cn } from "@/lib/utils";

const CHOICES = [15, 30, 45, 60, 90] as const;

/**
 * Plan G1: "running late" for one doctor on the clinic front desk. Patients
 * still due today are told, and their live queue estimates move.
 */
export function LateChip({
  doctorProfileId,
  doctorName,
  minutes,
  onChanged,
}: {
  doctorProfileId: string;
  doctorName: string;
  minutes: number | null;
  onChanged: (minutes: number | null, notified: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(next: number | null) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/clinics/me/running-late", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ doctorProfileId, minutes: next }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as {
      notified?: number;
      message?: string;
    } | null;
    setBusy(false);
    if (!res?.ok) {
      setError(json?.message ?? "Could not save. Try again.");
      return;
    }
    setOpen(false);
    onChanged(next, json?.notified ?? 0);
  }

  if (minutes) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-hue-amber-soft py-0.5 pr-1 pl-2 text-[11px] font-medium text-hue-amber">
        <Clock className="size-3" aria-hidden /> {minutes} min late
        <button
          type="button"
          disabled={busy}
          onClick={() => void save(null)}
          className="grid size-4 place-items-center rounded-full hover:bg-background/60"
          aria-label={`${doctorName} is back on time`}
          title="Back on time"
        >
          <X className="size-3" aria-hidden />
        </button>
      </span>
    );
  }

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted-foreground ring-1 ring-border hover:bg-muted"
      >
        <Clock className="size-3" aria-hidden /> Running late?
      </button>
      {open ? (
        <span
          role="group"
          aria-label={`How late is ${doctorName}?`}
          className="db-pop-in absolute top-full left-0 z-20 mt-1 flex w-max max-w-64 flex-col gap-1.5 rounded-xl border border-border bg-background p-2 shadow-lg"
        >
          <span className="text-[11px] text-muted-foreground">
            Tell today&apos;s patients {doctorName} is running late by
          </span>
          <span className="flex flex-wrap gap-1">
            {CHOICES.map((m) => (
              <button
                key={m}
                type="button"
                disabled={busy}
                onClick={() => void save(m)}
                className={cn(
                  "h-7 rounded-full border border-border px-2.5 text-xs transition-colors hover:border-hue-amber hover:bg-hue-amber-soft hover:text-hue-amber",
                )}
              >
                {m} min
              </button>
            ))}
          </span>
          {error ? (
            <span className="text-[11px] text-destructive">{error}</span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
