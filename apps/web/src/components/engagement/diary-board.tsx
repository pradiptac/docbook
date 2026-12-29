"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Angry,
  BatteryMedium,
  CalendarCheck,
  Flame,
  Frown,
  Laugh,
  Meh,
  Moon,
  NotebookPen,
  PhoneCall,
  ShieldCheck,
  Smile,
  Stethoscope,
  Thermometer,
} from "lucide-react";
import type { DiaryEntryDto, DiaryView } from "@docbook/business-logic";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDate } from "@/lib/format-ist";

const MOODS = [
  {
    v: 1,
    label: "Very low",
    icon: Angry,
    tone: "bg-hue-rose-soft text-hue-rose",
  },
  { v: 2, label: "Low", icon: Frown, tone: "bg-hue-peach-soft text-hue-peach" },
  { v: 3, label: "Okay", icon: Meh, tone: "bg-hue-amber-soft text-hue-amber" },
  { v: 4, label: "Good", icon: Smile, tone: "bg-hue-sky-soft text-hue-sky" },
  { v: 5, label: "Great", icon: Laugh, tone: "bg-hue-mint-soft text-hue-mint" },
] as const;

const SLEEP = Array.from({ length: 25 }, (_, i) => i / 2).filter((h) => h >= 2);
const RED = ["chest_pain", "breathless"];

type Draft = {
  mood: number | null;
  energy: number | null;
  sleepHours: string;
  pain: number | null;
  symptoms: string[];
  note: string;
};

const toDraft = (e: DiaryEntryDto | null): Draft => ({
  mood: e?.mood ?? null,
  energy: e?.energy ?? null,
  sleepHours: e?.sleepHours != null ? String(e.sleepHours) : "",
  pain: e?.pain ?? null,
  symptoms: e?.symptoms ?? [],
  note: e?.note ?? "",
});

function Chip({
  on,
  onClick,
  children,
  red,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  red?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
        on
          ? red
            ? "border-hue-rose bg-hue-rose-soft text-hue-rose"
            : "border-hue-teal bg-hue-teal-soft text-hue-teal"
          : "border-border text-muted-foreground hover:bg-muted"
      }`}
    >
      {children}
    </button>
  );
}

/** One-tap daily diary: mood, energy, sleep, pain and symptoms; streak and the last entries. */
export function DiaryBoard({ view }: { view: DiaryView }) {
  const router = useRouter();
  const [day, setDay] = useState<"today" | "yesterday">("today");
  const [draft, setDraft] = useState<Draft>(toDraft(view.todayEntry));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(
    null,
  );
  const [redFlag, setRedFlag] = useState(false);
  const [shared, setShared] = useState(view.shared);
  const labelOf = new Map(view.symptoms.map((s) => [s.key, s.label]));

  function pickDay(d: "today" | "yesterday") {
    setDay(d);
    setDraft(toDraft(d === "today" ? view.todayEntry : view.yesterdayEntry));
    setMsg(null);
  }
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) =>
    setDraft((p) => ({ ...p, [k]: v }));

  async function save() {
    if (!draft.mood)
      return setMsg({ tone: "err", text: "Pick how you feel first." });
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/v1/me/diary", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        date: day === "today" ? view.today : view.yesterday,
        mood: draft.mood,
        energy: draft.energy,
        sleepHours: draft.sleepHours === "" ? null : Number(draft.sleepHours),
        pain: draft.pain,
        symptoms: draft.symptoms,
        note: draft.note,
      }),
    }).catch(() => null);
    const j = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok)
      return setMsg({
        tone: "err",
        text: j?.message ?? "Could not save. Try again.",
      });
    setRedFlag(Boolean(j?.redFlag));
    setMsg({ tone: "ok", text: "Saved. See you tomorrow." });
    router.refresh();
  }

  async function toggleShare() {
    const next = !shared;
    setShared(next);
    const res = await fetch("/api/v1/me/diary/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ shared: next }),
    }).catch(() => null);
    if (!res?.ok) setShared(!next);
  }

  const done = day === "today" ? view.todayEntry : view.yesterdayEntry;
  const stats = [
    {
      icon: Flame,
      tone: "bg-hue-peach-soft text-hue-peach",
      label: "Day streak",
      value: String(view.streak),
    },
    {
      icon: CalendarCheck,
      tone: "bg-hue-teal-soft text-hue-teal",
      label: "Days this week",
      value: `${view.week.days}/7`,
    },
    {
      icon: Smile,
      tone: "bg-hue-sky-soft text-hue-sky",
      label: "Mood this week",
      value: view.week.avgMood != null ? `${view.week.avgMood}/5` : "–",
    },
    {
      icon: Moon,
      tone: "bg-hue-lavender-soft text-hue-lavender",
      label: "Sleep a night",
      value: view.week.avgSleep != null ? `${view.week.avgSleep} h` : "–",
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label} className="uv-panel flex items-center gap-3 p-3">
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-xl ${s.tone}`}
            >
              <s.icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-semibold tabular-nums leading-tight">
                {s.value}
              </p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          </li>
        ))}
      </ul>

      <section className="uv-panel flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-teal-soft text-hue-teal">
              <NotebookPen className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-sm font-semibold">
                How are you {day === "today" ? "today" : "yesterday"}?
              </h2>
              <p className="text-xs text-muted-foreground">
                {formatDate(day === "today" ? view.today : view.yesterday)}
                {done ? " · saved, you can change it" : " · takes 20 seconds"}
              </p>
            </div>
          </div>
          <div className="flex gap-1 rounded-full border border-border p-1 text-xs">
            {(["today", "yesterday"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => pickDay(d)}
                className={`rounded-full px-3 py-1 font-medium capitalize ${day === d ? "bg-hue-teal-soft text-hue-teal" : "text-muted-foreground"}`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">Mood</p>
          <div className="grid grid-cols-5 gap-2">
            {MOODS.map((m) => (
              <button
                key={m.v}
                type="button"
                onClick={() => set("mood", m.v)}
                aria-pressed={draft.mood === m.v}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-xs transition-colors ${
                  draft.mood === m.v
                    ? `border-transparent ${m.tone} ring-2 ring-current`
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <m.icon className="size-6" aria-hidden />
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-2 text-xs font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <BatteryMedium className="size-4 text-hue-mint" aria-hidden />{" "}
              Energy
            </span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => set("energy", draft.energy === n ? null : n)}
                  className={`h-9 flex-1 rounded-lg border text-sm font-semibold ${draft.energy != null && n <= draft.energy ? "border-hue-mint bg-hue-mint-soft text-hue-mint" : "border-border text-muted-foreground"}`}
                  aria-label={`Energy ${n} of 5`}
                >
                  {n}
                </button>
              ))}
            </div>
          </label>
          <label className="flex flex-col gap-2 text-xs font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Moon className="size-4 text-hue-lavender" aria-hidden /> Sleep
              last night
            </span>
            <select
              value={draft.sleepHours}
              onChange={(e) => set("sleepHours", e.target.value)}
              className="h-9 rounded-lg border border-border bg-background px-2 text-sm text-foreground"
            >
              <option value="">Not sure</option>
              {SLEEP.map((h) => (
                <option key={h} value={h}>
                  {h} hours
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-2 text-xs font-medium text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Thermometer className="size-4 text-hue-rose" aria-hidden /> Pain{" "}
              {draft.pain != null ? `${draft.pain}/10` : ""}
            </span>
            <input
              type="range"
              min={0}
              max={10}
              value={draft.pain ?? 0}
              onChange={(e) => set("pain", Number(e.target.value))}
              className="h-9 accent-[var(--hue-rose)]"
              aria-label="Pain from 0 to 10"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            Anything bothering you?
          </p>
          <div className="flex flex-wrap gap-2">
            {view.symptoms.map((s) => (
              <Chip
                key={s.key}
                red={RED.includes(s.key)}
                on={draft.symptoms.includes(s.key)}
                onClick={() =>
                  set(
                    "symptoms",
                    draft.symptoms.includes(s.key)
                      ? draft.symptoms.filter((x) => x !== s.key)
                      : [...draft.symptoms, s.key],
                  )
                }
              >
                {s.label}
              </Chip>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-2 text-xs font-medium text-muted-foreground">
          A note for yourself or your doctor (optional)
          <textarea
            value={draft.note}
            onChange={(e) => set("note", e.target.value.slice(0, 300))}
            rows={2}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
            placeholder="Walked 30 minutes, felt better after lunch…"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={busy}
            className="uv-btn-primary h-10 px-5"
          >
            {busy ? "Saving…" : done ? "Update" : "Save"}
          </button>
          {msg ? (
            <p
              role="status"
              className={`text-sm ${msg.tone === "ok" ? "text-hue-mint" : "text-hue-rose"}`}
            >
              {msg.text}
            </p>
          ) : null}
        </div>

        {redFlag ? (
          <div className="flex items-start gap-3 rounded-xl border border-hue-rose/40 bg-hue-rose-soft p-3 text-sm text-hue-rose">
            <PhoneCall className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p>
              Chest pain, breathlessness or severe pain can be serious. If it is
              sudden or bad, call 112 now. Otherwise{" "}
              <Link href="/search" className="font-semibold underline">
                book a doctor today
              </Link>
              .
            </p>
          </div>
        ) : null}
      </section>

      {view.month.topSymptoms.length ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="text-sm font-semibold">Last 30 days</h2>
          <ul className="flex flex-wrap gap-2">
            {view.month.topSymptoms.map((t) => (
              <li
                key={t.key}
                className="rounded-full bg-hue-amber-soft px-3 py-1 text-xs font-medium text-hue-amber"
              >
                {t.label} · {t.days} day{t.days === 1 ? "" : "s"}
              </li>
            ))}
            {view.month.maxPain ? (
              <li className="rounded-full bg-hue-rose-soft px-3 py-1 text-xs font-medium text-hue-rose">
                Pain up to {view.month.maxPain}/10
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}

      <section className="uv-panel flex flex-col gap-2 p-4">
        <h2 className="text-sm font-semibold">Recent days</h2>
        {view.entries.length ? (
          <DataList
            listId="patient-diary"
            label="Recent days"
            cardsClassName="flex flex-col divide-y divide-border"
            columns={[
              { id: "date", header: "Date" },
              { id: "mood", header: "Mood" },
              { id: "energy", header: "Energy (of 5)", align: "right" },
              { id: "sleep", header: "Sleep (hours)", align: "right" },
              { id: "pain", header: "Pain (of 10)", align: "right" },
              { id: "symptoms", header: "Symptoms" },
              { id: "note", header: "Note" },
            ]}
            rows={view.entries.map((e) => {
              const m = MOODS[e.mood - 1]!;
              return {
                id: e.date,
                cells: {
                  date: { v: formatDate(e.date), sort: e.date },
                  mood: { v: m.label, sort: e.mood },
                  energy: { v: e.energy },
                  sleep: { v: e.sleepHours },
                  pain: { v: e.pain },
                  symptoms: { v: e.symptoms.map((s) => labelOf.get(s) ?? s).join(", ") || null },
                  note: { v: e.note },
                },
                card: (
                <div
                  className="flex items-center gap-3 py-2 text-sm"
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-lg ${m.tone}`}
                  >
                    <m.icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {formatDate(e.date)} · {m.label}
                      {e.pain ? (
                        <span className="text-hue-rose">
                          {" "}
                          · pain {e.pain}/10
                        </span>
                      ) : null}
                      {e.sleepHours != null ? (
                        <span className="text-muted-foreground">
                          {" "}
                          · slept {e.sleepHours} h
                        </span>
                      ) : null}
                    </p>
                    {e.symptoms.length || e.note ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {[
                          e.symptoms.map((s) => labelOf.get(s) ?? s).join(", "),
                          e.note,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                  </div>
                </div>
                ),
              };
            })}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Your entries will show here.
          </p>
        )}
      </section>

      <section className="uv-panel flex items-start gap-3 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
          {shared ? (
            <Stethoscope className="size-5" aria-hidden />
          ) : (
            <ShieldCheck className="size-5" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Share with my doctors</p>
          <p className="text-xs text-muted-foreground">
            Doctors you have a visit with see a short summary of the two weeks
            before it: mood, pain, sleep and symptoms.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={shared}
          onClick={toggleShare}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${shared ? "bg-hue-teal" : "bg-muted"}`}
        >
          <span
            className={`absolute left-0 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${shared ? "translate-x-5" : "translate-x-0.5"}`}
          />
          <span className="sr-only">Share diary with doctors</span>
        </button>
      </section>
    </div>
  );
}
