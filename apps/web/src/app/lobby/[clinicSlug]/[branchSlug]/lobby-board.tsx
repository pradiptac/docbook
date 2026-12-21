"use client";

import { useCallback, useEffect, useState } from "react";
import { useMounted } from "@/lib/hooks/use-mounted";
import { getStatusMeta } from "@/lib/status";
import { formatDateKey } from "@/lib/format-ist";

export type LobbyPayload = {
  clinic: { name: string; slug: string };
  branch: { name: string; slug: string; city: string; state: string };
  date: string;
  /** Doctors on a short break right now. */
  breaks?: Array<{ doctorName: string; until: string | null }>;
  results: Array<{
    id: string;
    status: string;
    source: string;
    tokenNumber: number | null;
    startsAt: string;
    doctorName: string;
  }>;
};

const POLL_MS = 10_000;

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function formatClock(d: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(d);
}

export function LobbyBoard({
  clinicSlug,
  branchSlug,
  date,
  initial,
}: {
  clinicSlug: string;
  branchSlug: string;
  date?: string;
  initial: LobbyPayload;
}) {
  const [data, setData] = useState(initial);
  const [updatedAt, setUpdatedAt] = useState(() => new Date());
  const [error, setError] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const mounted = useMounted();

  const refresh = useCallback(async () => {
    const params = new URLSearchParams();
    if (date) params.set("date", date);
    const q = params.toString();
    try {
      const res = await fetch(
        `/api/v1/public/lobby/${encodeURIComponent(clinicSlug)}/${encodeURIComponent(branchSlug)}${q ? `?${q}` : ""}`,
        { cache: "no-store" },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(body?.message ?? "Could not refresh lobby.");
        return;
      }
      const next = (await res.json()) as LobbyPayload;
      setData(next);
      setUpdatedAt(new Date());
      setError(null);
    } catch {
      setError("Could not refresh lobby.");
    }
  }, [clinicSlug, branchSlug, date]);

  useEffect(() => {
    const onVisibility = () => {
      const hidden = document.visibilityState === "hidden";
      setPaused(hidden);
      if (!hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [refresh]);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      void refresh();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [paused, refresh]);

  const active = data.results.filter((r) =>
    ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(r.status),
  );
  const nowServing = active.find((r) => r.status === "IN_CONSULTATION");
  const waiting = active.filter((r) => r.status !== "IN_CONSULTATION");

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="uv-label">
          {data.clinic.name}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {data.branch.name}
        </h1>
        <p className="text-muted-foreground">
          {data.branch.city}, {data.branch.state}, {formatDateKey(data.date)} IST
        </p>
      </header>

      {data.breaks?.length ? (
        <section className="flex flex-col gap-2" aria-live="polite">
          {data.breaks.map((b) => (
            <p key={b.doctorName} className="rounded-2xl border border-brand/30 bg-brand-soft px-5 py-3 text-lg text-brand">
              {b.doctorName} has stepped away for a short while
              {b.until ? `, back around ${formatIst(b.until)}` : ""}. Thank you for waiting.
            </p>
          ))}
        </section>
      ) : null}

      <section className="uv-panel flex flex-col gap-3 p-6">
        <h2 className="font-heading text-xl font-medium">Now serving</h2>
        {nowServing ? (
          <p className="font-heading text-5xl font-semibold tracking-tight">
            {nowServing.tokenNumber != null
              ? `#${nowServing.tokenNumber}`
              : "—"}{" "}
            <span className="text-2xl font-normal text-muted-foreground">
             , {nowServing.doctorName}
            </span>
          </p>
        ) : (
          <p className="text-muted-foreground">No consult in progress.</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-medium">Waiting</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {waiting.length === 0 ? (
            <li className="text-sm text-muted-foreground">Queue is clear.</li>
          ) : (
            waiting.map((r) => (
              <li
                key={r.id}
                className="uv-panel flex items-baseline justify-between gap-3 p-4"
              >
                <span className="font-heading text-2xl font-semibold">
                  {r.tokenNumber != null ? `#${r.tokenNumber}` : "—"}
                </span>
                <span className="text-sm text-muted-foreground">
                  {r.doctorName}, {formatIst(r.startsAt)}, {getStatusMeta(r.status).label}
                </span>
              </li>
            ))
          )}
        </ul>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p>
          Live board, updates every {POLL_MS / 1000}s
          {paused ? " (paused while tab hidden)" : ""}
          {mounted ? `, last ${formatClock(updatedAt)} IST` : ""}. Patient
          names are not shown.
        </p>
        <button
          type="button"
          className="uv-btn-ghost h-8 text-xs"
          onClick={() => void refresh()}
        >
          Refresh now
        </button>
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
