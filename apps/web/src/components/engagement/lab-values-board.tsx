"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  FlaskConical,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import type { LabFlag, LabTestSpec, LabTrend } from "@docbook/business-logic";
import { formatDateKey } from "@/lib/format-ist";
import { DataList } from "@/components/ui/data-list/data-list";
import { DateField } from "@/components/forms/date-field";
import { TrendLine } from "@/components/engagement/trend-line";
import { askConfirm } from "@/components/ui/ask";

const FLAG: Record<LabFlag, { label: string; chip: string; stroke: string }> = {
  normal: {
    label: "In range",
    chip: "bg-hue-mint-soft text-hue-mint",
    stroke: "stroke-hue-mint",
  },
  high: {
    label: "High",
    chip: "bg-hue-rose-soft text-hue-rose",
    stroke: "stroke-hue-rose",
  },
  low: {
    label: "Low",
    chip: "bg-hue-amber-soft text-hue-amber",
    stroke: "stroke-hue-amber",
  },
};

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
}

type Family = { id: string; name: string; self: boolean };

/** Type results in from a lab report and see each test's trend. */
export function LabValuesBoard({ family, guide = {} }: { family: Family[]; /** Test guide page for each test. */ guide?: Record<string, string> }) {
  const [member, setMember] = useState<string>("");
  const [data, setData] = useState<{
    tests: Record<string, LabTestSpec>;
    trends: LabTrend[];
  } | null>(null);
  const [test, setTest] = useState("hba1c");
  const [value, setValue] = useState("");
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultError, setResultError] = useState<string | null>(null);

  const load = useCallback(async (m: string) => {
    const res = await fetch(
      `/api/v1/me/lab-values${m ? `?member=${encodeURIComponent(m)}` : ""}`,
      { cache: "no-store" },
    );
    if (res.ok) setData(await res.json());
  }, []);
  useEffect(() => {
    const id = setTimeout(() => void load(member), 0);
    return () => clearTimeout(id);
  }, [load, member]);

  /** Why the typed result can't be saved, or null. */
  function resultProblem(text: string, key = test): string | null {
    const s = data?.tests[key];
    if (!s) return null;
    if (!/^\d+(\.\d+)?$/.test(text))
      return `Enter the ${s.label} result as a number, for example ${s.min} to ${s.max}.`;
    const n = Number(text);
    return n < s.min || n > s.max
      ? `${s.label} must be between ${s.min} and ${s.max} ${s.unit}. Check the number and the unit.`
      : null;
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const problem = resultProblem(value);
    setResultError(problem);
    if (problem) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/me/lab-values", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          test,
          value,
          takenOn: date,
          familyMemberId: member || null,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.message ?? "Could not save.");
      setValue("");
      await load(member);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!(await askConfirm("Remove this result?", { confirmLabel: "Remove", destructive: true }))) return;
    const res = await fetch(`/api/v1/me/lab-values/${id}`, {
      method: "DELETE",
    });
    if (res.ok) await load(member);
  }

  const others = family.filter((f) => !f.self);
  const spec = data?.tests[test];

  return (
    <section className="uv-panel flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
            <FlaskConical className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold">Lab results</h2>
            <p className="text-xs text-muted-foreground">
              Type in numbers from your reports to see how they change. Your
              doctor sees them too.
            </p>
          </div>
        </div>
        {others.length ? (
          <select
            aria-label="Whose results"
            className="uv-input h-9 w-auto text-sm"
            value={member}
            onChange={(e) => setMember(e.target.value)}
          >
            <option value="">Me</option>
            {others.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      <form onSubmit={add} className="flex flex-wrap items-start sm:items-end gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Test
          <select
            className="uv-input h-10 w-auto text-sm"
            value={test}
            onChange={(e) => {
              setTest(e.target.value);
              setResultError(value ? resultProblem(value, e.target.value) : null);
            }}
          >
            {Object.entries(data?.tests ?? {}).map(([k, t]) => (
              <option key={k} value={k}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Result{spec ? ` (${spec.unit})` : ""}
          <input
            required
            inputMode="decimal"
            className="uv-input h-10 w-28 text-sm tabular-nums aria-invalid:border-destructive"
            value={value}
            placeholder={spec ? `${spec.min}–${spec.max}` : undefined}
            aria-invalid={resultError ? true : undefined}
            aria-describedby={resultError ? "lab-result-error" : undefined}
            onChange={(e) => {
              const typed = e.target.value.replace(",", ".");
              const clean = typed.replace(/[^\d.]/g, "").slice(0, 8);
              setValue(clean);
              setResultError(typed.trim() !== clean ? "Only numbers can go in the result." : null);
            }}
            onBlur={() => value && setResultError(resultProblem(value))}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Test date
          <DateField
            value={date}
            max={today()}
            label="The test date"
            onChange={setDate}
            aria-label="Test date"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="uv-btn-primary h-10 text-sm"
        >
          <Plus className="size-4" aria-hidden />
          {busy ? "Saving…" : "Add result"}
        </button>
      </form>
      {resultError ? (
        <p id="lab-result-error" role="alert" className="text-xs text-destructive">
          {resultError}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {data && data.trends.length ? (
        <>
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.trends.map((t) => {
            const f = FLAG[t.latest.flag];
            return (
              <li
                key={t.test}
                className="flex flex-col gap-2 rounded-xl border border-border p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  {guide[t.test] ? (
                    <Link href={`/test-guide/${guide[t.test]}`} className="text-sm font-medium underline decoration-dotted underline-offset-4 hover:text-brand-ink">
                      {t.label}
                    </Link>
                  ) : (
                    <span className="text-sm font-medium">{t.label}</span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${f.chip}`}
                  >
                    {f.label}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xl font-semibold tabular-nums">
                    {t.latest.value}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      {t.unit}
                    </span>
                  </span>
                  {t.change != null && t.change !== 0 ? (
                    <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground tabular-nums">
                      {t.change > 0 ? (
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      ) : (
                        <ArrowDownRight className="size-3.5" aria-hidden />
                      )}
                      {t.change > 0 ? "+" : ""}
                      {t.change} since last
                    </span>
                  ) : null}
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatDateKey(t.latest.date)} · usual range {t.range}
                </span>
                <TrendLine
                  points={t.points.map((p) => p.value)}
                  className={f.stroke}
                  label={`${t.label} trend`}
                />
              </li>
            );
          })}
        </ul>
        <h3 className="text-sm font-semibold">All results</h3>
        <DataList
          listId="patient-lab-values"
          label="All results"
          columns={[
            { id: "date", header: "Date" },
            { id: "test", header: "Test" },
            { id: "value", header: "Result", align: "right" },
            { id: "unit", header: "Unit" },
            { id: "range", header: "Usual range" },
            { id: "flag", header: "Status" },
            { id: "actions", header: "Actions", actions: true },
          ]}
          rows={data.trends
            .flatMap((t) => t.points.map((p) => ({ t, p })))
            .sort((a, b) => b.p.date.localeCompare(a.p.date))
            .map(({ t, p }) => ({
              id: p.id,
              cells: {
                date: { v: formatDateKey(p.date), sort: p.date },
                test: { v: t.label },
                value: { v: p.value },
                unit: { v: t.unit },
                range: { v: t.range },
                flag: {
                  v: FLAG[p.flag].label,
                  node: (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${FLAG[p.flag].chip}`}
                    >
                      {FLAG[p.flag].label}
                    </span>
                  ),
                },
                actions: {
                  v: null,
                  node: (
                    <button
                      type="button"
                      onClick={() => void remove(p.id)}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${t.label} result from ${formatDateKey(p.date)}`}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  ),
                },
              },
            }))}
        />
        </>
      ) : data ? (
        <p className="text-sm text-muted-foreground">
          No results yet. Add HbA1c, TSH, haemoglobin or cholesterol from your
          latest report.
        </p>
      ) : null}
    </section>
  );
}
