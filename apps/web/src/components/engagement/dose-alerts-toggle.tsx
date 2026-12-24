"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";

/** Caregiver's switch for the once-a-day missed-dose alert. */
export function DoseAlertsToggle({
  linkId,
  initial,
}: {
  linkId: string;
  initial: boolean;
}) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function flip() {
    setBusy(true);
    const res = await fetch(
      `/api/v1/me/caregivers/${encodeURIComponent(linkId)}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ doseAlerts: !on }),
      },
    );
    setBusy(false);
    if (res.ok) setOn(!on);
  }
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-hue-peach-soft text-hue-peach">
        <BellRing className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-medium">Missed-dose alert</span>
        <span className="block text-xs text-muted-foreground">
          Once a day, if a dose is not marked as taken
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Missed-dose alert"
        disabled={busy}
        onClick={flip}
        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-brand" : "bg-muted-foreground/30"}`}
      >
        <span
          className={`absolute left-0 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-[22px]" : "translate-x-0.5"}`}
        />
      </button>
    </label>
  );
}
