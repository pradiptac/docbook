"use client";

import { useState } from "react";
import { FileSearch, X } from "lucide-react";
import type { ReadReport } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { istDateKey } from "@/lib/format-ist";

/** "Read values" on a PDF lab report: shows what was found; the patient checks and saves. */
export function ReportValuesButton({
  recordId,
  onSaved,
}: {
  recordId: string;
  onSaved: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<ReadReport | null>(null);
  const [rows, setRows] = useState<
    Record<string, { on: boolean; value: string }>
  >({});
  const [takenOn, setTakenOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function start() {
    setOpen(true);
    setData(null);
    setErr(null);
    const r = await fetch(`/api/v1/me/health-records/${recordId}/values`, {
      cache: "no-store",
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    if (!r?.ok) return setErr(j?.message ?? "Could not read this report.");
    const d = j as ReadReport;
    setData(d);
    setTakenOn(d.takenOn);
    setRows(
      Object.fromEntries(
        d.values.map((v) => [
          v.test,
          { on: !d.alreadySaved.includes(v.test), value: String(v.value) },
        ]),
      ),
    );
  }

  async function save() {
    if (!data) return;
    const values = data.values
      .filter((v) => rows[v.test]?.on)
      .map((v) => ({ test: v.test, value: Number(rows[v.test]!.value) }));
    setBusy(true);
    setErr(null);
    const r = await fetch(`/api/v1/me/health-records/${recordId}/values`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ takenOn, values }),
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) return setErr(j?.message ?? "Could not save.");
    setOpen(false);
    await onSaved();
  }

  const picked = data
    ? data.values.filter(
        (v) => rows[v.test]?.on && !data.alreadySaved.includes(v.test),
      ).length
    : 0;

  return (
    <>
      <button
        type="button"
        className="inline-flex items-center gap-1 font-medium text-hue-teal hover:underline"
        onClick={() => void start()}
      >
        <FileSearch className="size-3.5" aria-hidden />
        Read values
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`rv-${recordId}`}
            className="flex max-h-[90vh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-2xl bg-background p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-teal-soft text-hue-teal">
                <FileSearch className="size-4" aria-hidden />
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <h2 id={`rv-${recordId}`} className="text-base font-semibold">
                  Values from this report
                </h2>
                <p className="text-xs text-muted-foreground">
                  Check each one against the report before saving. They go into
                  your lab trends.
                </p>
              </div>
              <button
                type="button"
                className="grid size-8 place-items-center rounded-full hover:bg-muted"
                aria-label="Close"
                onClick={() => setOpen(false)}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            {!data && !err ? (
              <div className="h-24 animate-pulse rounded-xl bg-muted" />
            ) : null}
            {data && !data.values.length ? (
              <p className="rounded-xl bg-muted p-3 text-sm">{data.reason}</p>
            ) : null}
            {data && data.values.length ? (
              <>
                <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                  Test date
                  <DateField
                    value={takenOn}
                    onChange={setTakenOn}
                    max={istDateKey()}
                    aria-label="Test date"
                  />
                </label>
                <ul className="flex flex-col gap-2">
                  {data.values.map((v) => {
                    const saved = data.alreadySaved.includes(v.test);
                    const row = rows[v.test] ?? {
                      on: false,
                      value: String(v.value),
                    };
                    return (
                      <li
                        key={v.test}
                        className="flex flex-col gap-1 rounded-xl border border-border px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            className="size-4 accent-[var(--db-brand)]"
                            aria-label={`Save ${v.label}`}
                            disabled={saved}
                            checked={saved ? false : row.on}
                            onChange={(e) =>
                              setRows((r) => ({
                                ...r,
                                [v.test]: { ...row, on: e.target.checked },
                              }))
                            }
                          />
                          <span className="min-w-0 flex-1 text-sm font-medium">
                            {v.label}
                          </span>
                          {saved ? (
                            <span className="text-xs text-muted-foreground">
                              Already saved
                            </span>
                          ) : (
                            <>
                              <input
                                inputMode="decimal"
                                aria-label={`${v.label} value`}
                                className="uv-input h-8 w-20 text-right text-sm tabular-nums"
                                value={row.value}
                                onChange={(e) =>
                                  setRows((r) => ({
                                    ...r,
                                    [v.test]: { ...row, value: e.target.value },
                                  }))
                                }
                              />
                              <span className="w-14 text-xs text-muted-foreground">
                                {v.unit}
                              </span>
                            </>
                          )}
                        </div>
                        <p
                          className="truncate pl-6 text-xs text-muted-foreground"
                          title={v.line}
                        >
                          “{v.line}”
                          {v.converted
                            ? ` · converted from ${v.converted}`
                            : ""}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  className="uv-btn-primary h-10"
                  disabled={busy || !picked || !takenOn}
                  onClick={() => void save()}
                >
                  {busy
                    ? "Saving…"
                    : `Save ${picked} value${picked === 1 ? "" : "s"}`}
                </button>
              </>
            ) : null}
            {err ? (
              <p role="alert" className="text-sm text-destructive">
                {err}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
