"use client";

import { useState } from "react";
import { Mail } from "lucide-react";

/** On/off for the weekly (doctor) or closing-time (clinic owner) summary email. */
export function DigestToggle({ initial, label }: { initial: boolean; label: string }) {
  const [on, setOn] = useState(initial);
  async function toggle() {
    const next = !on;
    setOn(next);
    const res = await fetch("/api/v1/me/digest", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ on: next }),
    }).catch(() => null);
    if (!res?.ok) setOn(!next);
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => void toggle()}
      className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-3 text-sm text-muted-foreground hover:text-foreground"
    >
      <Mail className="size-4 text-brand" aria-hidden />
      {label}
      <span className={`relative h-5 w-9 rounded-full transition-colors ${on ? "bg-brand" : "bg-muted"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
