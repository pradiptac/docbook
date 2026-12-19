"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Undo2 } from "lucide-react";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { istDateKey } from "@/lib/format-ist";

type Item = {
  key: string;
  label: string;
  group: string;
  dueOn: string;
  givenOn: string | null;
  state: "given" | "overdue" | "due" | "upcoming";
};
type Subject = {
  key: string;
  name: string;
  dob: string;
  age: string;
  items: Item[];
  counts: { given: number; overdue: number; due: number; upcoming: number };
};

const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const TONE: Record<Item["state"], string> = {
  given: "bg-brand-soft text-brand",
  due: "bg-brand text-white",
  overdue: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
  upcoming: "bg-muted text-muted-foreground",
};

function groupLabel(t: ReturnType<typeof useT>, g: string) {
  if (g === "birth") return t("engage.vxAgeBirth");
  const n = parseInt(g, 10);
  const unit = g.slice(String(n).length);
  return t((unit === "w" ? "engage.vxWeeks" : unit === "m" ? "engage.vxMonths" : "engage.vxYears") as MessageKey, { n });
}

export function VaccineTracker({ initial }: { initial: Subject[] }) {
  const t = useT();
  const [subjects, setSubjects] = useState(initial);
  const [active, setActive] = useState(initial[0]!.key);
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const s = subjects.find((x) => x.key === active) ?? subjects[0]!;
  const today = useMemo(() => istDateKey(), []);

  async function mark(item: Item, givenOn: string | null) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/me/vaccines", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ subjectKey: s.key, vaccineKey: item.key, givenOn }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (!res?.ok) {
      setError(body?.message ?? t("engage.msgError"));
      return;
    }
    setSubjects(body.subjects);
    setEditing(null);
  }

  // Focus on what matters now: overdue and due first, then the next group.
  const nextUpcoming = s.items.find((i) => i.state === "upcoming")?.group;
  const visible = showAll ? s.items : s.items.filter((i) => i.state === "overdue" || i.state === "due" || i.group === nextUpcoming);
  const groups = [...new Set(visible.map((i) => i.group))];
  const total = s.items.length;

  return (
    <div className="flex flex-col gap-3">
      {subjects.length > 1 ? (
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {subjects.map((x) => (
            <button
              key={x.key}
              type="button"
              role="tab"
              aria-selected={x.key === s.key}
              onClick={() => setActive(x.key)}
              className={`h-9 rounded-full border px-3 text-sm font-medium ${
                x.key === s.key ? "border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground"
              }`}
            >
              {x.name}
              {x.counts.overdue + x.counts.due ? (
                <span className="ml-1.5 rounded-full bg-brand px-1.5 text-[10px] text-white">{x.counts.overdue + x.counts.due}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      <section className="uv-panel flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">{s.name}</h2>
            <p className="text-xs text-muted-foreground">{t("engage.vxBorn", { date: day(s.dob), age: s.age })}</p>
          </div>
          <span className="text-xs text-muted-foreground">
            {t("engage.vxSummary", { given: s.counts.given, due: s.counts.due, overdue: s.counts.overdue })}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(s.counts.given / total) * 100}%` }} />
        </div>
        <p className="text-xs text-muted-foreground">{t("engage.vxRemind")}</p>
      </section>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {groups.map((g) => (
        <section key={g} className="uv-panel flex flex-col p-0">
          <h3 className="border-b border-border px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {groupLabel(t, g)}
          </h3>
          <ul className="divide-y divide-border">
            {visible
              .filter((i) => i.group === g)
              .map((i) => (
                <li key={i.key} className="flex flex-col gap-2 px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1 text-sm font-medium">{i.label}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE[i.state]}`}>
                      {t(`engage.vx${i.state[0]!.toUpperCase()}${i.state.slice(1)}` as MessageKey)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="flex-1">
                      {i.givenOn ? t("engage.vxGivenOn", { date: day(i.givenOn) }) : t("engage.vxDueOn", { date: day(i.dueOn) })}
                    </span>
                    {i.givenOn ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void mark(i, null)}
                        className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                      >
                        <Undo2 className="size-3.5" aria-hidden /> {t("engage.vxUndo")}
                      </button>
                    ) : i.state !== "upcoming" || showAll ? (
                      editing === i.key ? (
                        <span className="flex items-center gap-1.5">
                          <input
                            type="date"
                            max={today}
                            min={s.dob}
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            aria-label={t("engage.vxDate")}
                            className="uv-input h-8 w-36 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy || !date}
                            onClick={() => void mark(i, date)}
                            className="uv-btn-primary h-8 px-3 text-xs disabled:opacity-50"
                          >
                            {t("engage.vxSave")}
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(i.key);
                            setDate(i.dueOn < today ? i.dueOn : today);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-brand/40 px-2.5 font-medium text-brand hover:bg-brand-soft"
                        >
                          <Check className="size-3.5" aria-hidden /> {t("engage.vxMarkGiven")}
                        </button>
                      )
                    ) : null}
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ))}

      <button
        type="button"
        onClick={() => setShowAll((v) => !v)}
        className="uv-btn-ghost h-10 w-fit gap-1.5 text-sm"
        aria-expanded={showAll}
      >
        <ChevronDown className={`size-4 transition-transform ${showAll ? "rotate-180" : ""}`} aria-hidden />
        {showAll ? t("engage.vxShowLess") : t("engage.vxShowAll")}
      </button>
    </div>
  );
}
