"use client";

import { useState } from "react";
import { Check, RotateCcw } from "lucide-react";

/** Marks a "not feeling better" answer as handled (or opens it again). */
export function FeelingSeenButton({
  appointmentId,
  initial,
}: {
  appointmentId: string;
  initial: boolean;
}) {
  const [seen, setSeen] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function flip() {
    setBusy(true);
    const res = await fetch(`/api/v1/doctors/me/outcomes/${appointmentId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ seen: !seen }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) setSeen(!seen);
  }
  return (
    <button
      type="button"
      onClick={flip}
      disabled={busy}
      className={
        seen
          ? "uv-btn-ghost h-8 gap-1 text-xs"
          : "uv-btn-secondary h-8 gap-1 text-xs"
      }
    >
      {seen ? (
        <RotateCcw className="size-3.5" aria-hidden />
      ) : (
        <Check className="size-3.5" aria-hidden />
      )}
      {seen ? "Handled · undo" : "Mark handled"}
    </button>
  );
}
