"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpenText,
  Check,
  CheckCheck,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import type { DoctorVisitHandouts } from "@docbook/business-logic";
import { formatDateKey } from "@/lib/format-ist";

/** Plan F3: give leaflets at a visit, from the consult screen. */
export function HandoutPanel({
  appointmentId,
  enabled,
  diagnosis,
}: {
  appointmentId: string;
  enabled: boolean;
  diagnosis: string;
}) {
  const [data, setData] = useState<DoctorVisitHandouts | null>(null);
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Suggestions follow the diagnosis as it is typed (debounced).
  useEffect(() => {
    if (!enabled) return;
    const t = window.setTimeout(() => {
      fetch(
        `/api/v1/doctors/me/visit-handouts?appointmentId=${encodeURIComponent(appointmentId)}&text=${encodeURIComponent(diagnosis.slice(0, 400))}`,
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((j: DoctorVisitHandouts | null) => j && setData(j))
        .catch(() => undefined);
    }, 500);
    return () => window.clearTimeout(t);
  }, [appointmentId, diagnosis, enabled]);

  const attachedKeys = useMemo(
    () => new Set(data?.attached.map((a) => a.key) ?? []),
    [data],
  );
  const byKey = useMemo(
    () => new Map(data?.catalog.map((c) => [c.key, c]) ?? []),
    [data],
  );

  async function give(key: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/visit-handouts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appointmentId,
          key,
          text: diagnosis.slice(0, 400),
        }),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) throw new Error(j?.message ?? "Could not give the leaflet.");
      setData(j);
      setPick("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not give the leaflet.");
    } finally {
      setBusy(false);
    }
  }

  async function takeBack(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/doctors/me/visit-handouts/${id}`, {
        method: "DELETE",
      });
      const j = await res.json().catch(() => null);
      if (!res.ok) throw new Error(j?.message ?? "Could not remove it.");
      setData(j);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove it.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="uv-panel flex flex-col gap-3 p-4 print:hidden"
      aria-labelledby="handouts-h"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
            <BookOpenText className="size-4" aria-hidden />
          </span>
          <div className="flex flex-col">
            <h2 id="handouts-h" className="text-sm font-semibold">
              Leaflets for the patient
            </h2>
            <p className="text-xs text-muted-foreground">
              English and Hindi. The patient reads and prints them from the
              visit page.
            </p>
          </div>
        </div>
        <Link
          href="/doctor/handouts"
          className="text-xs text-brand underline-offset-2 hover:underline"
        >
          Write your own
        </Link>
      </div>

      {!enabled ? (
        <p className="text-sm text-muted-foreground">
          Start the consult to give leaflets.
        </p>
      ) : !data ? (
        <div className="h-10 animate-pulse rounded-xl bg-muted" />
      ) : (
        <>
          {data.suggested.length ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Sparkles className="size-3.5 text-hue-amber" aria-hidden />{" "}
                From the diagnosis
              </span>
              {data.suggested.map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={busy}
                  onClick={() => void give(k)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-hue-sky/30 bg-hue-sky-soft px-3 text-xs font-medium text-hue-sky transition-colors hover:border-hue-sky"
                >
                  <Plus className="size-3.5" aria-hidden />{" "}
                  {byKey.get(k)?.title ?? k}
                </button>
              ))}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="handout-pick">
              Choose a leaflet
            </label>
            <select
              id="handout-pick"
              className="uv-field h-9 min-w-0 flex-1 text-sm"
              value={pick}
              onChange={(e) => setPick(e.target.value)}
            >
              <option value="">Choose a leaflet…</option>
              {data.catalog.some((c) => !c.builtin) ? (
                <optgroup label="Yours">
                  {data.catalog
                    .filter((c) => !c.builtin)
                    .map((c) => (
                      <option
                        key={c.key}
                        value={c.key}
                        disabled={attachedKeys.has(c.key)}
                      >
                        {c.title}
                        {c.hasHindi ? " · EN/HI" : ""}
                      </option>
                    ))}
                </optgroup>
              ) : null}
              <optgroup label="Built-in (English and Hindi)">
                {data.catalog
                  .filter((c) => c.builtin)
                  .map((c) => (
                    <option
                      key={c.key}
                      value={c.key}
                      disabled={attachedKeys.has(c.key)}
                    >
                      {c.title}
                    </option>
                  ))}
              </optgroup>
            </select>
            <button
              type="button"
              disabled={!pick || busy}
              onClick={() => void give(pick)}
              className="uv-btn-secondary h-9 px-4 text-sm"
            >
              Give
            </button>
          </div>

          {data.attached.length ? (
            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
              {data.attached.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center gap-3 px-3 py-2 text-sm"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-hue-mint-soft text-hue-mint">
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{a.title}</span>
                    <span className="text-xs text-muted-foreground">
                      Given {formatDateKey(a.createdAt.slice(0, 10))}
                      {a.hasHindi ? " · English and Hindi" : " · English"}
                    </span>
                  </span>
                  {a.readAt ? (
                    <span className="inline-flex items-center gap-1 text-xs text-hue-teal">
                      <CheckCheck className="size-3.5" aria-hidden /> Read
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Not opened yet
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Take back ${a.title}`}
                    disabled={busy}
                    onClick={() => void takeBack(a.id)}
                    className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-hue-rose-soft hover:text-hue-rose"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
