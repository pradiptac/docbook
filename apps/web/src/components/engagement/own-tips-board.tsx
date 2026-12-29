"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, Plus, ThumbsUp, Trash2 } from "lucide-react";
import type { OwnTipRow, TipTopic } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { TOPIC_ART } from "@/components/engagement/daily-tip-card";
import { HUE_TILE } from "@/lib/hues";
import { formatDateKey } from "@/lib/format-ist";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { askConfirm } from "@/components/ui/ask";

const COLUMNS: DataListColumn[] = [
  { id: "title", header: "Title" },
  { id: "body", header: "Tip" },
  { id: "topic", header: "Topic" },
  { id: "from", header: "Show from" },
  { id: "until", header: "Show until" },
  { id: "shown", header: "Shown", align: "right" },
  { id: "helpful", header: "Helpful", align: "right" },
  { id: "on", header: "Status" },
  { id: "actions", header: "Actions", actions: true },
];

type Data = {
  name: string;
  max: number;
  topics: TipTopic[];
  tips: OwnTipRow[];
};

const TOPIC_LABEL: Record<TipTopic, string> = {
  heart: "Heart and BP",
  sugar: "Sugar",
  food: "Food",
  water: "Water",
  move: "Exercise",
  sleep: "Sleep",
  mind: "Mind",
  child: "Children",
  pregnancy: "Pregnancy",
  elder: "Older adults",
  season: "Season",
  medicine: "Medicines",
  hygiene: "Hygiene",
  general: "General",
};

const blank = {
  title: "",
  body: "",
  titleHi: "",
  bodyHi: "",
  topic: "general" as TipTopic,
  pinFrom: "",
  pinUntil: "",
};

/** Plan I1: a doctor's or clinic's own tips, shown as "Today's tip" to patients who have visited. */
export function OwnTipsBoard({
  scope,
  initial,
}: {
  scope: "doctor" | "clinic";
  initial: Data;
}) {
  const router = useRouter();
  const [form, setForm] = useState(blank);
  const [open, setOpen] = useState(initial.tips.length === 0);
  const [hindi, setHindi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = initial.tips.filter((t) => t.active).length;

  async function send(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => null)) as {
          message?: string;
        } | null;
        setError(j?.message ?? "Could not save. Try again.");
        return false;
      }
      router.refresh();
      return true;
    } finally {
      setBusy(false);
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const ok = await send("/api/v1/me/tips", "POST", {
      scope,
      ...form,
      titleHi: hindi ? form.titleHi : "",
      bodyHi: hindi ? form.bodyHi : "",
    });
    if (ok) {
      setForm(blank);
      setOpen(false);
    }
  }

  const controls = (t: OwnTipRow) => (
    <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={t.active}
          disabled={busy}
          onChange={(e) =>
            void send(`/api/v1/me/tips/${t.id}`, "PATCH", {
              scope,
              active: e.target.checked,
            })
          }
        />
        On
      </label>
      <button
        type="button"
        disabled={busy}
        aria-label={`Remove ${t.title}`}
        onClick={async () => {
          if (await askConfirm("Remove this tip?", { confirmLabel: "Remove", destructive: true }))
            void send(
              `/api/v1/me/tips/${t.id}?scope=${scope}`,
              "DELETE",
            );
        }}
        className="inline-flex size-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground">
          {active} of {initial.max} switched on. Patients who visited{" "}
          {initial.name} in the last year see one as &ldquo;Today&apos;s
          tip&rdquo;, before the general tips.
        </p>
        {!open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="uv-btn-primary ml-auto h-10 gap-1.5 px-4 text-sm"
          >
            <Plus className="size-4" aria-hidden />
            New tip
          </button>
        ) : null}
      </div>

      {open ? (
        <form
          onSubmit={create}
          className="uv-panel flex flex-col gap-3 p-4 sm:p-5"
        >
          <h2 className="text-sm font-semibold">New tip</h2>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Title
            <input
              className="uv-input h-10"
              maxLength={80}
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Free BP check on Saturdays"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Tip (up to 400 characters)
            <textarea
              className="uv-input min-h-24 py-2"
              maxLength={400}
              required
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Topic
              <select
                className="uv-input h-10"
                value={form.topic}
                onChange={(e) =>
                  setForm({ ...form, topic: e.target.value as TipTopic })
                }
              >
                {initial.topics.map((t) => (
                  <option key={t} value={t}>
                    {TOPIC_LABEL[t]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Show from
              <DateField
                value={form.pinFrom}
                onChange={(v) => setForm({ ...form, pinFrom: v })}
                aria-label="Show from"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Show until
              <DateField
                value={form.pinUntil}
                onChange={(v) => setForm({ ...form, pinUntil: v })}
                aria-label="Show until"
              />
            </label>
          </div>
          <p className="text-xs text-muted-foreground">
            Leave the dates empty to show it for 30 days from today. Up to 90
            days.
          </p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={hindi}
              onChange={(e) => setHindi(e.target.checked)}
            />
            Add a Hindi version
          </label>
          {hindi ? (
            <div className="grid gap-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Hindi title
                <input
                  lang="hi"
                  className="uv-input h-10"
                  maxLength={80}
                  value={form.titleHi}
                  onChange={(e) =>
                    setForm({ ...form, titleHi: e.target.value })
                  }
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
                Hindi tip
                <textarea
                  lang="hi"
                  className="uv-input min-h-24 py-2"
                  maxLength={400}
                  value={form.bodyHi}
                  onChange={(e) => setForm({ ...form, bodyHi: e.target.value })}
                />
              </label>
            </div>
          ) : null}
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              className="uv-btn-primary h-10 px-4 text-sm disabled:opacity-50"
            >
              Save tip
            </button>
            {initial.tips.length ? (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="uv-btn-ghost h-10 px-4 text-sm"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      ) : error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {initial.tips.length ? (
        <DataList
          listId={`${scope}-tips`}
          label="Your tips"
          columns={COLUMNS}
          cardsClassName="flex flex-col gap-3"
          rows={initial.tips.map((t) => {
            const art = TOPIC_ART[t.topic];
            return {
              id: t.id,
              cells: {
                title: { v: t.title, node: <span className="font-medium">{t.title}</span> },
                body: { v: t.body, node: <span className="line-clamp-2 min-w-48">{t.body}</span> },
                topic: { v: TOPIC_LABEL[t.topic] },
                from: { v: t.pinFrom ? formatDateKey(t.pinFrom) : null, sort: t.pinFrom },
                until: { v: t.pinUntil ? formatDateKey(t.pinUntil) : null, sort: t.pinUntil },
                shown: { v: t.shown },
                helpful: { v: t.helpful },
                on: { v: t.active ? "On" : "Off" },
                actions: { v: null, node: controls(t) },
              },
              card: (
                <div className={cn("uv-panel flex items-start gap-3 p-4", !t.active && "opacity-70")}>
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-2xl", HUE_TILE[art.hue])}>
                    <art.icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{t.title}</p>
                    <p className="text-sm text-muted-foreground">{t.body}</p>
                    {t.titleHi ? (
                      <p lang="hi" className="mt-1 text-sm text-muted-foreground">
                        {t.titleHi}
                      </p>
                    ) : null}
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {t.pinFrom ? formatDateKey(t.pinFrom) : "…"} to {t.pinUntil ? formatDateKey(t.pinUntil) : "…"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="size-3.5" aria-hidden /> Shown {t.shown}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="size-3.5" aria-hidden /> Helpful {t.helpful}
                      </span>
                    </p>
                  </div>
                  {controls(t)}
                </div>
              ),
            };
          })}
        />
      ) : null}
    </div>
  );
}
