"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, LogIn, LogOut } from "lucide-react";
import { formatIstTime } from "@/lib/format-ist";

const hm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** The signed-in staff member's own check-in and check-out for today. */
export function CheckInCard({
  shifts,
  checkInAt,
  checkOutAt,
}: {
  shifts: Array<{ startMin: number; endMin: number }>;
  checkInAt: string | null;
  checkOutAt: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function act(action: "in" | "out") {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/v1/clinics/me/attendance/me", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) return setErr(j?.message ?? "Could not save.");
    router.refresh();
  }
  const shiftText = shifts.length
    ? shifts.map((s) => `${hm(s.startMin)}–${hm(s.endMin)}`).join(", ")
    : "No shift on the roster today";
  return (
    <div className="uv-panel flex flex-wrap items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-teal-soft text-hue-teal">
        <Fingerprint className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-48 flex-1 flex-col">
        <span className="text-sm font-semibold">Your day</span>
        <span className="text-xs text-muted-foreground">
          Shift: {shiftText}
          {checkInAt ? ` · in at ${formatIstTime(checkInAt)}` : ""}
          {checkOutAt ? ` · out at ${formatIstTime(checkOutAt)}` : ""}
        </span>
      </div>
      {!checkInAt ? (
        <button
          type="button"
          className="uv-btn-primary inline-flex h-10 items-center gap-2 px-4"
          disabled={busy}
          onClick={() => void act("in")}
        >
          <LogIn className="size-4" aria-hidden />
          Check in
        </button>
      ) : !checkOutAt ? (
        <button
          type="button"
          className="uv-btn-secondary inline-flex h-10 items-center gap-2 px-4"
          disabled={busy}
          onClick={() => void act("out")}
        >
          <LogOut className="size-4" aria-hidden />
          Check out
        </button>
      ) : (
        <span className="rounded-full bg-hue-mint-soft px-3 py-1 text-xs font-medium text-hue-mint">
          Done for today
        </span>
      )}
      {err ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {err}
        </p>
      ) : null}
    </div>
  );
}
