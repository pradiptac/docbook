"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";

/** Turns the 7 am "your day" notice on or off. */
export function MorningBriefToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function flip() {
    setBusy(true);
    const res = await fetch("/api/v1/doctors/me/morning-brief", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled: !on }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) setOn(!on);
  }
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
      <BellRing className="size-4 text-hue-peach" aria-hidden />7 am notice
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="7 am notice"
        disabled={busy}
        onClick={flip}
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? "bg-brand" : "bg-muted-foreground/30"}`}
      >
        <span
          className={`absolute left-0 top-0.5 size-4 rounded-full bg-white shadow transition-transform ${on ? "translate-x-[18px]" : "translate-x-0.5"}`}
        />
      </button>
    </label>
  );
}
