"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleHelp, Eye, Pencil, Plus, ThumbsUp } from "lucide-react";
import type { AdminTipRow, TipTopic } from "@docbook/business-logic";
import { TOPIC_ART } from "@/components/engagement/daily-tip-card";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";

type Data = {
  topics: TipTopic[];
  audiences: readonly string[];
  summary: {
    weekShown: number;
    weekAnswered: number;
    weekReaders: number;
    pinnedDoctors: number;
    pinnedClinics: number;
  };
  tips: AdminTipRow[];
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const AUDIENCE_LABEL: Record<string, string> = {
  child: "Parents of young children",
  pregnancy: "Pregnancy",
  older: "Over 60",
  hypertension: "BP programme",
  diabetes: "Diabetes programme",
  thyroid: "Thyroid programme",
  weight: "Weight programme",
  women: "Women",
  men: "Men",
};

const columns = (quiz: boolean): DataListColumn[] => [
  { id: "title", header: quiz ? "Statement" : "Tip" },
  { id: "body", header: quiz ? "Explanation" : "Text", hiddenByDefault: true },
  ...(quiz ? [{ id: "answer", header: "Right answer" }] : []),
  { id: "topic", header: "Topic" },
  { id: "audience", header: "Who it suits" },
  { id: "months", header: "Months" },
  { id: "hindi", header: "Hindi" },
  { id: "shown", header: "Shown", align: "right" },
  ...(quiz
    ? [
        { id: "answered", header: "Answered", align: "right" as const },
        { id: "right", header: "Right (%)", align: "right" as const },
      ]
    : [{ id: "helpful", header: "Helpful", align: "right" as const }]),
  { id: "on", header: "On" },
  { id: "actions", header: "Actions", actions: true },
];

type Draft = {
  id: string | null;
  kind: "tip" | "quiz";
  title: string;
  body: string;
  titleHi: string;
  bodyHi: string;
  answer: boolean | null;
  topic: TipTopic;
  audience: string[];
  months: number[];
};

const fresh = (kind: "tip" | "quiz"): Draft => ({
  id: null,
  kind,
  title: "",
  body: "",
  titleHi: "",
  bodyHi: "",
  answer: kind === "quiz" ? true : null,
  topic: "general",
  audience: [],
  months: [],
});

/** Plan I1: admin list of library tips and quizzes with reads, helpful marks and answers. */
export function TipLibraryManager({ initial }: { initial: Data }) {
  const router = useRouter();
  const [tab, setTab] = useState<"tip" | "quiz">("tip");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rows = initial.tips.filter((t) => t.kind === tab);
  const s = initial.summary;

  async function send(url: string, method: string, body: unknown) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(j?.message ?? "Could not save.");
        return false;
      }
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const { id, ...body } = draft;
    const ok = id
      ? await send(`/api/v1/admin/tips/${id}`, "PATCH", body)
      : await send("/api/v1/admin/tips", "POST", body);
    if (ok) setDraft(null);
  }

  const stats = [
    { label: "Tips shown, last 7 days", value: s.weekShown },
    { label: "People who saw a tip", value: s.weekReaders },
    { label: "Quiz answers, last 7 days", value: s.weekAnswered },
    {
      label: "Doctor and clinic tips on",
      value: s.pinnedDoctors + s.pinnedClinics,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((x) => (
          <div key={x.label} className="uv-panel p-4">
            <p className="text-xs text-muted-foreground">{x.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {x.value.toLocaleString("en-IN")}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["tip", "quiz"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setTab(k);
              setDraft(null);
            }}
            aria-pressed={tab === k}
            className={cn(
              "h-9 rounded-full border px-4 text-sm transition-colors",
              tab === k
                ? "border-transparent bg-hue-teal-soft text-hue-teal"
                : "hover:bg-muted",
            )}
          >
            {k === "tip" ? "Daily tips" : "Weekly quizzes"} (
            {initial.tips.filter((t) => t.kind === k).length})
          </button>
        ))}
        <button
          type="button"
          onClick={() => setDraft(fresh(tab))}
          className="uv-btn-primary ml-auto h-10 gap-1.5 px-4 text-sm"
        >
          <Plus className="size-4" aria-hidden />
          {tab === "tip" ? "New tip" : "New quiz"}
        </button>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {draft ? (
        <Editor
          draft={draft}
          setDraft={setDraft}
          topics={initial.topics}
          audiences={initial.audiences}
          busy={busy}
          onSubmit={save}
        />
      ) : null}

      <DataList
        key={tab}
        listId={tab === "quiz" ? "admin-quizzes" : "admin-tips"}
        label={tab === "quiz" ? "Weekly quizzes" : "Daily tips"}
        columns={columns(tab === "quiz")}
        rows={rows.map((t) => {
          const art =
            t.kind === "quiz"
              ? { icon: CircleHelp, hue: "lavender" as const }
              : TOPIC_ART[t.topic];
          const controls = (
            <>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={t.active}
                  disabled={busy}
                  onChange={(e) =>
                    void send(`/api/v1/admin/tips/${t.id}`, "PATCH", {
                      active: e.target.checked,
                    })
                  }
                />
                On
              </label>
              <button
                type="button"
                aria-label={`Edit ${t.title}`}
                onClick={() =>
                  setDraft({
                    id: t.id,
                    kind: t.kind,
                    title: t.title,
                    body: t.body,
                    titleHi: t.titleHi ?? "",
                    bodyHi: t.bodyHi ?? "",
                    answer: t.answer,
                    topic: t.topic,
                    audience: t.audience,
                    months: t.months,
                  })
                }
                className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <Pencil className="size-4" aria-hidden />
              </button>
            </>
          );
          return {
            id: t.id,
            keywords: [t.titleHi, t.bodyHi].filter(Boolean).join(" "),
            cells: {
              title: { v: t.title, node: <span className="font-medium">{t.title}</span> },
              body: { v: t.body },
              answer: { v: t.answer ? "True" : "False" },
              topic: { v: t.topic[0]!.toUpperCase() + t.topic.slice(1) },
              audience: { v: t.audience.length ? t.audience.map((a) => AUDIENCE_LABEL[a] ?? a).join(", ") : "Everyone" },
              months: { v: t.months.length ? t.months.map((m) => MONTHS[m - 1]).join(", ") : "All year" },
              hindi: { v: t.titleHi ? "Yes" : "No" },
              shown: { v: t.shown },
              answered: { v: t.answered },
              right: { v: t.answered ? Math.round((t.correct / t.answered) * 100) : null },
              helpful: { v: t.helpful },
              on: { v: t.active ? "Yes" : "No" },
              actions: { v: null, node: <div className="flex items-center justify-end gap-2">{controls}</div> },
            },
            card: (
              <div
                className={cn(
                  "uv-panel flex items-start gap-3 p-4",
                  !t.active && "opacity-70",
                )}
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-2xl",
                    HUE_TILE[art.hue],
                  )}
                >
                  <art.icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {t.title}
                    {t.kind === "quiz" ? (
                      <span
                        className={cn(
                          "ml-2 rounded-full px-2 py-0.5 text-xs font-medium",
                          t.answer ? HUE_TILE.mint : HUE_TILE.amber,
                        )}
                      >
                        {t.answer ? "True" : "False"}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm text-muted-foreground">{t.body}</p>
                  {!t.titleHi ? (
                    <p className="mt-1 text-xs text-hue-amber">
                      No Hindi version yet
                    </p>
                  ) : null}
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {t.audience.length
                        ? t.audience.map((a) => AUDIENCE_LABEL[a] ?? a).join(", ")
                        : "Everyone"}
                    </span>
                    <span>
                      {t.months.length
                        ? t.months.map((m) => MONTHS[m - 1]).join(", ")
                        : "All year"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="size-3.5" aria-hidden /> {t.shown}
                    </span>
                    {t.kind === "quiz" ? (
                      <span>
                        {t.answered} answered
                        {t.answered
                          ? `, ${Math.round((t.correct / t.answered) * 100)}% right`
                          : ""}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="size-3.5" aria-hidden /> {t.helpful}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">{controls}</div>
              </div>
            ),
          };
        })}
        empty={<p className="text-sm text-muted-foreground">{tab === "quiz" ? "No quizzes yet." : "No tips yet."}</p>}
      />
    </div>
  );
}

function Editor({
  draft,
  setDraft,
  topics,
  audiences,
  busy,
  onSubmit,
}: {
  draft: Draft;
  setDraft: (d: Draft | null) => void;
  topics: TipTopic[];
  audiences: readonly string[];
  busy: boolean;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const quiz = draft.kind === "quiz";
  const toggle = <T,>(list: T[], v: T) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  return (
    <form
      onSubmit={onSubmit}
      className="uv-panel flex flex-col gap-3 p-4 sm:p-5"
    >
      <h2 className="text-sm font-semibold">
        {draft.id ? "Edit" : "New"} {quiz ? "quiz" : "tip"}
      </h2>
      <div className="grid gap-3 lg:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {quiz ? "Statement to judge true or false" : "Title"}
          <input
            className="uv-input h-10"
            maxLength={160}
            required
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {quiz ? "Hindi statement" : "Hindi title"}
          <input
            lang="hi"
            className="uv-input h-10"
            maxLength={160}
            value={draft.titleHi}
            onChange={(e) => setDraft({ ...draft, titleHi: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {quiz ? "Explanation shown after answering" : "Tip"}
          <textarea
            className="uv-input min-h-24 py-2"
            maxLength={500}
            required
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          {quiz ? "Hindi explanation" : "Hindi tip"}
          <textarea
            lang="hi"
            className="uv-input min-h-24 py-2"
            maxLength={500}
            value={draft.bodyHi}
            onChange={(e) => setDraft({ ...draft, bodyHi: e.target.value })}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Topic
          <select
            className="uv-input h-10"
            value={draft.topic}
            onChange={(e) =>
              setDraft({ ...draft, topic: e.target.value as TipTopic })
            }
          >
            {topics.map((t) => (
              <option key={t} value={t}>
                {t[0]!.toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </label>
        {quiz ? (
          <fieldset className="flex items-center gap-3 text-sm">
            <legend className="mb-1 text-xs font-medium text-muted-foreground">
              Right answer
            </legend>
            {[true, false].map((v) => (
              <label key={String(v)} className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name="answer"
                  checked={draft.answer === v}
                  onChange={() => setDraft({ ...draft, answer: v })}
                />
                {v ? "True" : "False"}
              </label>
            ))}
          </fieldset>
        ) : null}
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-xs font-medium text-muted-foreground">
          Who it suits (none chosen means everyone)
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {audiences.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={draft.audience.includes(a)}
              onClick={() =>
                setDraft({ ...draft, audience: toggle(draft.audience, a) })
              }
              className={cn(
                "h-8 rounded-full border px-3 text-xs transition-colors",
                draft.audience.includes(a)
                  ? "border-transparent bg-hue-sky-soft text-hue-sky"
                  : "hover:bg-muted",
              )}
            >
              {AUDIENCE_LABEL[a] ?? a}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-xs font-medium text-muted-foreground">
          Months (none chosen means all year)
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {MONTHS.map((m, i) => (
            <button
              key={m}
              type="button"
              aria-pressed={draft.months.includes(i + 1)}
              onClick={() =>
                setDraft({ ...draft, months: toggle(draft.months, i + 1) })
              }
              className={cn(
                "h-8 min-w-12 rounded-full border px-3 text-xs transition-colors",
                draft.months.includes(i + 1)
                  ? "border-transparent bg-hue-amber-soft text-hue-amber"
                  : "hover:bg-muted",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="uv-btn-primary h-10 px-4 text-sm disabled:opacity-50"
        >
          Save
        </button>
        <button
          type="button"
          onClick={() => setDraft(null)}
          className="uv-btn-ghost h-10 px-4 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
