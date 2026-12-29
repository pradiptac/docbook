"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CirclePlay, Trophy, Users } from "lucide-react";
import type { listRunChallenges } from "@docbook/business-logic";
import { DateField } from "@/components/forms/date-field";
import { TOPIC_ART } from "@/components/engagement/daily-tip-card";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { formatDateKey } from "@/lib/format-ist";
import { cn } from "@/lib/utils";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { askConfirm } from "@/components/ui/ask";

const COLUMNS: DataListColumn[] = [
  { id: "title", header: "Challenge" },
  { id: "days", header: "Days", align: "right" },
  { id: "from", header: "Starts" },
  { id: "to", header: "Ends" },
  { id: "status", header: "Status" },
  { id: "joined", header: "Joined", align: "right" },
  { id: "ticked", header: "Days ticked", align: "right" },
  { id: "finished", header: "Finished", align: "right" },
  { id: "actions", header: "Actions", actions: true },
];

type Data = Awaited<ReturnType<typeof listRunChallenges>>;

const STATUS: Record<
  Data["challenges"][number]["status"],
  { label: string; hue: Hue }
> = {
  upcoming: { label: "Starts soon", hue: "sky" },
  running: { label: "Running", hue: "mint" },
  ended: { label: "Ended", hue: "lavender" },
  stopped: { label: "Stopped", hue: "rose" },
};

const istToday = () =>
  new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** Plan I2: challenges a doctor or clinic runs for their patients. */
export function RunChallengesBoard({
  scope,
  initial,
}: {
  scope: "doctor" | "clinic";
  initial: Data;
}) {
  const router = useRouter();
  const [templateKey, setTemplateKey] = useState(
    initial.templates[0]?.key ?? "",
  );
  const [days, setDays] = useState(7);
  const [startDate, setStartDate] = useState(istToday());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = initial.challenges.filter(
    (c) => c.status === "running" || c.status === "upcoming",
  ).length;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/v1/me/run-challenges", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scope, templateKey, days, startDate }),
      });
      const j = (await r.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!r.ok) setError(j?.message ?? "Could not start the challenge.");
      else router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function stop(id: string) {
    if (
      !(await askConfirm(
        "Stop this challenge? Patients keep the days they ticked.",
          { confirmLabel: "Stop" },
      ))
    )
      return;
    setBusy(true);
    try {
      await fetch(`/api/v1/me/run-challenges/${id}?scope=${scope}`, {
        method: "DELETE",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const stopButton = (c: Data["challenges"][number]) => (
    c.status === "running" || c.status === "upcoming" ? (
      <button
        type="button"
        disabled={busy}
        onClick={() => void stop(c.id)}
        className="self-start text-xs text-muted-foreground hover:underline"
      >
        Stop challenge
      </button>
    ) : null
  );

  return (
    <div className="flex flex-col gap-6">
      <form
        onSubmit={create}
        className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              HUE_TILE.amber,
            )}
          >
            <CirclePlay className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="font-semibold">Start a challenge</h2>
            <p className="text-sm text-muted-foreground">
              Patients who visited in the last year see it on their Challenges
              page and can join. One missed day a week still finishes. Rankings
              show first names and days taken part only, never health readings.
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Challenge
            <select
              className="uv-input h-10"
              value={templateKey}
              onChange={(e) => setTemplateKey(e.target.value)}
            >
              {initial.templates.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Length
            <select
              className="uv-input h-10"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={7}>7 days</option>
              <option value={21}>21 days</option>
            </select>
          </label>
          <div className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Starts
            <DateField
              value={startDate}
              onChange={setStartDate}
              min={istToday()}
              aria-label="Start date"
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
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy || live >= initial.max}
            className="uv-btn-primary h-10 px-5 text-sm disabled:opacity-50"
          >
            Start challenge
          </button>
          <span className="text-xs text-muted-foreground">
            {live} of {initial.max} running or starting soon
          </span>
        </div>
      </form>

      {initial.challenges.length === 0 ? (
        <p className="uv-panel p-4 text-sm text-muted-foreground">
          No challenges yet.
        </p>
      ) : (
        <DataList
          listId={`${scope}-challenges`}
          label="Challenges"
          columns={COLUMNS}
          cardsClassName="flex flex-col gap-3"
          rows={initial.challenges.map((c) => {
            const art = TOPIC_ART[c.topic as keyof typeof TOPIC_ART] ?? TOPIC_ART.general;
            const st = STATUS[c.status];
            return {
              id: c.id,
              cells: {
                title: { v: c.title, node: <span className="font-medium">{c.title}</span> },
                days: { v: c.days },
                from: { v: formatDateKey(c.startDate), sort: c.startDate },
                to: { v: formatDateKey(c.endDate), sort: c.endDate },
                status: { v: st.label },
                joined: { v: c.members },
                ticked: { v: c.checkins },
                finished: { v: c.finished },
                actions: { v: null, node: stopButton(c) },
              },
              card: (
                <div className="uv-panel flex flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", HUE_TILE[art.hue])}>
                      <art.icon className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{c.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {c.days} days · {formatDateKey(c.startDate)} to {formatDateKey(c.endDate)}
                      </p>
                    </div>
                    <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-medium", HUE_TILE[st.hue])}>{st.label}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1", HUE_TILE.sky)}>
                      <Users className="size-3.5" aria-hidden /> {c.members} joined
                    </span>
                    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1", HUE_TILE.teal)}>
                      {c.checkins} {c.checkins === 1 ? "day" : "days"} ticked
                    </span>
                    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1", HUE_TILE.amber)}>
                      <Trophy className="size-3.5" aria-hidden /> {c.finished} finished
                    </span>
                  </div>
                  {c.board.length ? (
                    <ol className="grid gap-1 text-sm sm:grid-cols-2">
                      {c.board.map((b, i) => (
                        <li key={`${b.name}-${i}`} className="flex items-center gap-2">
                          <span className="w-5 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                          <span className="min-w-0 flex-1 truncate">{b.name}</span>
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {b.done} {b.done === 1 ? "day" : "days"}
                          </span>
                          {b.finished ? <Trophy className="size-3.5 text-hue-amber" aria-label="Finished" /> : null}
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {stopButton(c)}
                </div>
              ),
            };
          })}
        />
      )}
    </div>
  );
}
