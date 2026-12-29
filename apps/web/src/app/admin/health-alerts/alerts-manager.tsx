"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, MapPin, Pencil, Plus, TriangleAlert } from "lucide-react";
import type { adminAlerts } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { TOPIC_ART } from "@/components/engagement/daily-tip-card";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { HUE_TILE } from "@/lib/hues";
import { formatDateKey } from "@/lib/format-ist";
import { cn } from "@/lib/utils";

type Alert = Awaited<ReturnType<typeof adminAlerts>>[number];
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

const TOPICS = [
  "season",
  "water",
  "heart",
  "food",
  "hygiene",
  "medicine",
  "elder",
  "child",
  "general",
] as const;

const COLUMNS: DataListColumn[] = [
  { id: "title", header: "Alert" },
  { id: "message", header: "Message" },
  { id: "kind", header: "Kind" },
  { id: "cities", header: "Cities" },
  { id: "when", header: "When" },
  { id: "now", header: "Showing now" },
  { id: "on", header: "On" },
  { id: "sent", header: "Sent", align: "right" },
  { id: "closed", header: "Closed", align: "right" },
  { id: "actions", header: "Actions", actions: true },
];

type Draft = {
  id: string | null;
  title: string;
  body: string;
  titleHi: string;
  bodyHi: string;
  topic: string;
  level: "info" | "watch";
  cities: string;
  months: number[];
  startsOn: string;
  endsOn: string;
};

const empty: Draft = {
  id: null,
  title: "",
  body: "",
  titleHi: "",
  bodyHi: "",
  topic: "season",
  level: "info",
  cities: "",
  months: [],
  startsOn: "",
  endsOn: "",
};

export function AlertsManager({ initial }: { initial: Alert[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        setError(
          ((await r.json().catch(() => null)) as { message?: string } | null)
            ?.message ?? "Could not save.",
        );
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
    const body = {
      title: draft.title,
      body: draft.body,
      titleHi: draft.titleHi,
      bodyHi: draft.bodyHi,
      topic: draft.topic,
      level: draft.level,
      cities: draft.cities,
      months: draft.months,
      startsOn: draft.startsOn || null,
      endsOn: draft.endsOn || null,
    };
    const ok = draft.id
      ? await send(`/api/v1/admin/health-alerts/${draft.id}`, "PATCH", body)
      : await send("/api/v1/admin/health-alerts", "POST", body);
    if (ok) setDraft(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {draft ? (
        <form
          onSubmit={save}
          className="uv-panel flex flex-col gap-3 p-4 sm:p-5"
        >
          <h2 className="font-semibold">
            {draft.id ? "Edit alert" : "New alert"}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Title
              <input
                className="uv-input h-10"
                value={draft.title}
                maxLength={80}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Title in Hindi (optional)
              <input
                className="uv-input h-10"
                lang="hi"
                value={draft.titleHi}
                maxLength={80}
                onChange={(e) =>
                  setDraft({ ...draft, titleHi: e.target.value })
                }
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Message
              <textarea
                className="uv-input min-h-24 py-2"
                value={draft.body}
                maxLength={400}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Message in Hindi (optional)
              <textarea
                className="uv-input min-h-24 py-2"
                lang="hi"
                value={draft.bodyHi}
                maxLength={400}
                onChange={(e) => setDraft({ ...draft, bodyHi: e.target.value })}
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Kind
              <select
                className="uv-input h-10"
                value={draft.level}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    level: e.target.value === "watch" ? "watch" : "info",
                  })
                }
              >
                <option value="info">Good to know (Home only)</option>
                <option value="watch">Take care now (also a notice)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Icon
              <select
                className="uv-input h-10"
                value={draft.topic}
                onChange={(e) => setDraft({ ...draft, topic: e.target.value })}
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t[0]!.toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Cities (comma separated, empty for all)
              <input
                className="uv-input h-10"
                placeholder="Delhi, Noida"
                value={draft.cities}
                onChange={(e) => setDraft({ ...draft, cities: e.target.value })}
              />
            </label>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Repeats every year in
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MONTHS.map((m, i) => {
                const on = draft.months.includes(i + 1);
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        months: on
                          ? draft.months.filter((x) => x !== i + 1)
                          : [...draft.months, i + 1],
                      })
                    }
                    className={cn(
                      "h-8 rounded-full border px-3 text-xs max-md:min-h-10",
                      on
                        ? "border-transparent bg-hue-sky-soft text-hue-sky"
                        : "hover:bg-muted",
                    )}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Or from (optional)
              <DateField
                value={draft.startsOn}
                onChange={(v) => setDraft({ ...draft, startsOn: v })}
                aria-label="From"
              />
            </div>
            <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
              Until (optional)
              <DateField
                value={draft.endsOn}
                onChange={(v) => setDraft({ ...draft, endsOn: v })}
                aria-label="Until"
              />
            </div>
          </div>
          {error ? (
            <p
              className="rounded-xl bg-hue-rose-soft px-3 py-2 text-sm text-hue-rose"
              role="alert"
            >
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="uv-btn-primary h-10 px-5 text-sm disabled:opacity-50"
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
      ) : (
        <button
          type="button"
          onClick={() => setDraft(empty)}
          className="uv-btn-primary h-10 gap-2 self-start px-4 text-sm"
        >
          <Plus className="size-4" aria-hidden /> New alert
        </button>
      )}

      <DataList
        listId="admin-health-alerts"
        label="Health alerts"
        columns={COLUMNS}
        rows={initial.map((a) => {
          const art =
            TOPIC_ART[a.topic as keyof typeof TOPIC_ART] ?? TOPIC_ART.general;
          const when = a.months.length
            ? a.months.map((m) => MONTHS[m - 1]).join(", ")
            : `${a.startsOn ? formatDateKey(a.startsOn) : "…"} to ${a.endsOn ? formatDateKey(a.endsOn) : "…"}`;
          const controls = (
            <>
              <label className="inline-flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={a.active}
                  disabled={busy}
                  onChange={(e) =>
                    void send(
                      `/api/v1/admin/health-alerts/${a.id}`,
                      "PATCH",
                      { active: e.target.checked },
                    )
                  }
                />
                On
              </label>
              <button
                type="button"
                aria-label={`Edit ${a.title}`}
                onClick={() =>
                  setDraft({
                    id: a.id,
                    title: a.title,
                    body: a.body,
                    titleHi: a.titleHi ?? "",
                    bodyHi: a.bodyHi ?? "",
                    topic: a.topic,
                    level: a.level === "watch" ? "watch" : "info",
                    cities: a.cities.join(", "),
                    months: a.months,
                    startsOn: a.startsOn ?? "",
                    endsOn: a.endsOn ?? "",
                  })
                }
                className="inline-flex size-9 items-center justify-center rounded-full hover:bg-muted"
              >
                <Pencil className="size-4" aria-hidden />
              </button>
            </>
          );
          return {
            id: a.id,
            keywords: [a.titleHi, a.bodyHi].filter(Boolean).join(" "),
            cells: {
              title: { v: a.title, node: <span className="font-medium">{a.title}</span> },
              message: { v: a.body, node: <span className="line-clamp-2 min-w-48">{a.body}</span> },
              kind: { v: a.level === "watch" ? "Take care now" : "Good to know" },
              cities: { v: a.cities.length ? a.cities.join(", ") : "All cities" },
              when: { v: when },
              now: { v: a.liveToday && a.active ? "Yes" : "No" },
              on: { v: a.active ? "Yes" : "No" },
              sent: { v: a.notified },
              closed: { v: a.closed },
              actions: { v: null, node: <div className="flex items-center justify-end gap-2">{controls}</div> },
            },
            card: (
              <div
                className={cn(
                  "uv-panel flex items-start gap-3 p-4",
                  !a.active && "opacity-60",
                )}
              >
                <span
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-2xl",
                    a.level === "watch" ? HUE_TILE.peach : HUE_TILE[art.hue],
                  )}
                >
                  {a.level === "watch" ? (
                    <TriangleAlert className="size-5" aria-hidden />
                  ) : (
                    <art.icon className="size-5" aria-hidden />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-sm text-muted-foreground">{a.body}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    {a.liveToday && a.active ? (
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 font-medium",
                          HUE_TILE.mint,
                        )}
                      >
                        Showing now
                      </span>
                    ) : null}
                    {a.level === "watch" ? (
                      <span
                        className={cn("rounded-full px-2.5 py-1", HUE_TILE.peach)}
                      >
                        Take care now
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-1",
                        HUE_TILE.sky,
                      )}
                    >
                      <MapPin className="size-3" aria-hidden />{" "}
                      {a.cities.length ? a.cities.join(", ") : "All cities"}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1",
                        HUE_TILE.lavender,
                      )}
                    >
                      {when}
                    </span>
                    {a.titleHi ? (
                      <span
                        className={cn("rounded-full px-2.5 py-1", HUE_TILE.amber)}
                      >
                        हिंदी
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-1",
                        HUE_TILE.teal,
                      )}
                    >
                      <BellRing className="size-3" aria-hidden /> {a.notified}{" "}
                      sent · {a.closed} closed
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">{controls}</div>
              </div>
            ),
          };
        })}
        empty={<p className="text-sm text-muted-foreground">No alerts yet.</p>}
      />
    </div>
  );
}
