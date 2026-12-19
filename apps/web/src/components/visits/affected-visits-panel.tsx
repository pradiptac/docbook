"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarX2, Check, Info } from "lucide-react";
import type { AffectedVisit } from "@docbook/business-logic";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

type Result = { id: string; ok: boolean; startsAt?: string; message?: string };

/**
 * Booked visits that fall in time the doctor blocked (day off, emergency,
 * short break): move them all to the next free time or cancel with a full refund.
 */
export function AffectedVisitsPanel({ visits: fresh }: { visits: AffectedVisit[] }) {
  const router = useRouter();
  // Keep visits already handled on screen (with their result) after the page refreshes.
  const [seen] = useState<AffectedVisit[]>(fresh);
  const [results, setResults] = useState<Record<string, Result>>({});
  const visits = [...seen, ...fresh.filter((v) => !seen.some((s) => s.id === v.id))].filter(
    (v) => results[v.id] || fresh.some((f) => f.id === v.id),
  );
  const [picked, setPicked] = useState<Set<string>>(() => new Set(fresh.map((v) => v.id)));
  const [confirm, setConfirm] = useState<"move_next" | "cancel" | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const open = visits.filter((v) => !results[v.id]?.ok);
  if (!visits.length) return null;
  const chosen = open.filter((v) => picked.has(v.id)).map((v) => v.id);

  function toggle(id: string) {
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  async function run(action: "move_next" | "cancel", ids: string[]) {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/v1/me/affected-visits", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, ids }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as { results?: Result[]; done?: number; message?: string } | null;
    setBusy(false);
    setConfirm(null);
    if (!res?.ok || !json?.results) {
      setMsg(json?.message ?? "Could not update the visits. Try again.");
      return;
    }
    setResults((r) => ({ ...r, ...Object.fromEntries(json.results!.map((x) => [x.id, x])) }));
    const failed = json.results.filter((x) => !x.ok).length;
    setMsg(
      `${action === "cancel" ? "Cancelled with full refund" : "Moved"}: ${json.done ?? 0}.` +
        (failed ? ` ${failed} need a call (see below).` : " Patients have been told."),
    );
    router.refresh();
  }

  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5" aria-labelledby="affected-title">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
          <CalendarClock className="size-4" aria-hidden />
        </span>
        <div className="flex-1">
          <h2 id="affected-title" className="text-sm font-semibold">
            {open.length ? `${open.length} booked visit${open.length === 1 ? "" : "s"} fall in time you blocked` : "All caught up"}
          </h2>
          <p className="text-xs text-muted-foreground">
            Move them to your next free time or cancel with a full refund. Each patient is told.
          </p>
        </div>
      </div>

      <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
        {visits.map((v) => {
          const r = results[v.id];
          return (
            <li key={v.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
              {r?.ok ? (
                <Check className="size-4 text-brand" aria-hidden />
              ) : (
                <input
                  type="checkbox"
                  className="size-4 accent-[var(--brand)]"
                  checked={picked.has(v.id)}
                  onChange={() => toggle(v.id)}
                  aria-label={`Select ${v.name}`}
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="font-medium">{v.name}</span>
                <span className="text-muted-foreground">
                  {" "}
                  · {when(v.startsAt)}
                  {v.place ? ` · ${v.place}` : ""}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {r?.ok
                    ? r.startsAt
                      ? `Moved to ${when(r.startsAt)}`
                      : "Cancelled. Any payment is refunded in full."
                    : r?.message
                      ? r.message
                      : v.why}
                </span>
              </span>
              {!r?.ok ? (
                <span className="flex gap-1">
                  <button type="button" disabled={busy} onClick={() => void run("move_next", [v.id])} className="uv-btn-ghost h-7 px-2 text-xs">
                    Move
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void run("cancel", [v.id])}
                    className="uv-btn-ghost h-7 px-2 text-xs text-muted-foreground"
                  >
                    Cancel
                  </button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>

      {open.length ? (
        confirm ? (
          <div className="db-pop-in flex flex-col gap-2 rounded-xl border border-border bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-1.5 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              {confirm === "cancel"
                ? `Cancel ${chosen.length} visit${chosen.length === 1 ? "" : "s"}? Paid visits get a full refund.`
                : `Move ${chosen.length} visit${chosen.length === 1 ? "" : "s"} to the next free time? Patients can change it again for free.`}
            </p>
            <div className="flex gap-2">
              <button type="button" disabled={busy || !chosen.length} onClick={() => void run(confirm, chosen)} className="uv-btn-primary h-8 px-3 text-xs">
                {busy ? "Working…" : "Yes, go ahead"}
              </button>
              <button type="button" onClick={() => setConfirm(null)} className="uv-btn-ghost h-8 px-3 text-xs">
                Back
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !chosen.length} onClick={() => setConfirm("move_next")} className="uv-btn-primary h-9 gap-1.5 px-3 text-sm">
              <CalendarClock className="size-4" aria-hidden />
              Move {chosen.length === open.length ? "all" : chosen.length} to next free time
            </button>
            <button type="button" disabled={busy || !chosen.length} onClick={() => setConfirm("cancel")} className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm">
              <CalendarX2 className="size-4" aria-hidden />
              Cancel with full refund
            </button>
          </div>
        )
      ) : null}
      {msg ? (
        <p aria-live="polite" className="text-xs text-muted-foreground">
          {msg}
        </p>
      ) : null}
    </section>
  );
}
