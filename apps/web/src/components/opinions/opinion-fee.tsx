"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IndianRupee } from "lucide-react";
import { rupees } from "./opinion-ui";

/** Doctor sets (or stops) their written second-opinion price. */
export function OpinionFee({
  feePaise,
  sharePct,
  replyHours,
}: {
  feePaise: number | null;
  sharePct: number;
  replyHours: number;
}) {
  const router = useRouter();
  const [on, setOn] = useState(feePaise != null);
  const [fee, setFee] = useState(
    feePaise != null ? String(feePaise / 100) : "800",
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const n = Number(fee);
  const share = Number.isFinite(n) ? Math.round(n * sharePct) : 0;

  async function save(nextOn: boolean) {
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/v1/doctors/me/opinions/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ feePaise: nextOn ? Math.round(n * 100) : null }),
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok)
      return setMsg({ ok: false, text: j?.message ?? "Could not save." });
    setOn(nextOn);
    setMsg({
      ok: true,
      text: nextOn
        ? "Saved. Patients can now ask you."
        : "Turned off. Open requests stay with you.",
    });
    router.refresh();
  }

  return (
    <div className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
          <IndianRupee className="size-4" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="text-sm font-semibold">Your price</h2>
          <p className="text-xs text-muted-foreground">
            Patients pay before asking. You reply within {replyHours} hours, or
            they are refunded. You receive {sharePct}% of the price.
          </p>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${on ? "bg-hue-mint-soft text-hue-mint" : "bg-muted text-muted-foreground"}`}
        >
          {on ? "On" : "Off"}
        </span>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Price (₹)
          <input
            className="uv-input h-10 w-32 tabular-nums text-foreground"
            inputMode="numeric"
            value={fee}
            onChange={(e) => setFee(e.target.value.replace(/[^\d]/g, ""))}
          />
        </label>
        <button
          type="button"
          className="uv-btn-primary h-10 px-4"
          disabled={busy || !(n >= 100 && n <= 20000)}
          onClick={() => void save(true)}
        >
          {on ? "Update price" : "Start offering"}
        </button>
        {on ? (
          <button
            type="button"
            className="uv-btn-ghost h-10 px-3"
            disabled={busy}
            onClick={() => void save(false)}
          >
            Stop offering
          </button>
        ) : null}
      </div>
      {n >= 100 && n <= 20000 ? (
        <p className="text-xs text-muted-foreground">
          You receive {rupees(share)} per answer.
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">₹100 to ₹20,000.</p>
      )}
      {msg ? (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-sm ${msg.ok ? "text-hue-mint" : "text-destructive"}`}
        >
          {msg.text}
        </p>
      ) : null}
    </div>
  );
}
