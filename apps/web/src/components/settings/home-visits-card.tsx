"use client";

import { useState } from "react";
import { House, Loader2, MapPin, X } from "lucide-react";
import { hueAt, HUE_TILE } from "@/lib/hues";

type Settings = {
  offersHomeVisits: boolean;
  homeVisitFeePaise: number | null;
  homeVisitPincodes: string[];
  consultationFeePaise: number | null;
};

const PIN_RE = /^[1-9]\d{5}$/;

/** Doctor settings: home visits on/off, fee and PIN codes served. */
export function HomeVisitsCard({ endpoint, initial }: { endpoint: string; initial: Settings }) {
  const [on, setOn] = useState(initial.offersHomeVisits);
  const [fee, setFee] = useState(initial.homeVisitFeePaise != null ? String(initial.homeVisitFeePaise / 100) : "");
  const [pins, setPins] = useState<string[]>(initial.homeVisitPincodes);
  const [draft, setDraft] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function addPins(raw: string) {
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    const bad = parts.filter((p) => !PIN_RE.test(p));
    const good = parts.filter((p) => PIN_RE.test(p));
    if (good.length) setPins((cur) => [...new Set([...cur, ...good])].sort());
    setPinError(bad.length ? `${bad.join(", ")} ${bad.length === 1 ? "is not a" : "are not"} 6-digit PIN code${bad.length === 1 ? "" : "s"}.` : null);
    setDraft(bad.join(" "));
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const rupees = fee.trim() === "" ? null : Number(fee);
      if (rupees != null && (!Number.isFinite(rupees) || rupees < 0)) {
        setMsg({ ok: false, text: "Enter the fee in rupees, or leave it empty to use your usual fee." });
        return;
      }
      const res = await fetch(endpoint, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          offersHomeVisits: on,
          homeVisitFeePaise: rupees == null ? null : Math.round(rupees * 100),
          homeVisitPincodes: pins,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: data.message ?? "Could not save. Try again." });
        return;
      }
      setPins(data.homeVisitPincodes);
      setMsg({ ok: true, text: on ? "Saved. Patients in these areas can now book a home visit." : "Saved. Home visits are off." });
    } finally {
      setBusy(false);
    }
  }

  const usual = initial.consultationFeePaise != null ? `₹${Math.round(initial.consultationFeePaise / 100).toLocaleString("en-IN")}` : null;

  return (
    <div className="uv-panel flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-hue-peach-soft text-hue-peach">
            <House className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Home visits</h2>
            <p className="text-xs text-muted-foreground">
              Patients book a home visit from your booking page and give their address. You get it with the booking.
            </p>
          </div>
        </div>
        <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-brand" checked={on} onChange={(e) => setOn(e.target.checked)} />
          Offer home visits
        </label>
      </div>

      <label className="flex max-w-xs flex-col gap-1 text-xs font-medium">
        Home visit fee (₹)
        <input
          className="uv-input h-9"
          inputMode="numeric"
          value={fee}
          onChange={(e) => setFee(e.target.value.replace(/[^\d.]/g, ""))}
          placeholder={usual ? `Leave empty to use ${usual}` : "For example 1200"}
        />
      </label>

      <div className="flex flex-col gap-2">
        <label htmlFor="hv-pins" className="flex items-center gap-1.5 text-xs font-medium">
          <MapPin className="size-3.5 text-hue-teal" aria-hidden /> PIN codes you visit
        </label>
        <div className="flex flex-wrap gap-1.5">
          {pins.map((p, i) => (
            <span key={p} className={`inline-flex h-7 items-center gap-1 rounded-full pl-2.5 pr-1 text-xs font-medium tabular-nums ${HUE_TILE[hueAt(i)]}`}>
              {p}
              <button
                type="button"
                className="inline-flex size-5 items-center justify-center rounded-full hover:bg-foreground/10"
                onClick={() => setPins((cur) => cur.filter((x) => x !== p))}
                aria-label={`Remove ${p}`}
              >
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ))}
          {pins.length === 0 ? <span className="text-xs text-muted-foreground">No PIN codes yet.</span> : null}
        </div>
        <div className="flex gap-2">
          <input
            id="hv-pins"
            className="uv-input h-9 w-full max-w-xs"
            value={draft}
            inputMode="numeric"
            placeholder="Type a PIN code and press Enter"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addPins(draft);
              }
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text");
              if (/[\s,;]/.test(text.trim())) {
                e.preventDefault();
                addPins(text);
              }
            }}
            aria-invalid={Boolean(pinError)}
          />
          <button type="button" className="uv-btn-secondary h-9 px-3 text-sm" onClick={() => addPins(draft)} disabled={!draft.trim()}>
            Add
          </button>
        </div>
        {pinError ? <p className="text-xs text-destructive">{pinError}</p> : <p className="text-xs text-muted-foreground">You can paste several, separated by spaces or commas.</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="uv-btn-primary h-9 px-4 text-sm" onClick={save} disabled={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          Save home visits
        </button>
        {msg ? (
          <p role="status" className={msg.ok ? "text-xs text-success" : "text-xs text-destructive"}>
            {msg.text}
          </p>
        ) : null}
      </div>
    </div>
  );
}
