"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlarmClock,
  BellRing,
  CheckCircle2,
  CircleAlert,
  Flame,
  Footprints,
  HeartPulse,
  Phone,
  Smile,
  Users,
} from "lucide-react";
import type { CheckinView } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

type Feeling = CheckinView["feelings"][number];

const FEELING_KEY: Record<Feeling, MessageKey> = {
  tired: "engage.imokFtired",
  dizzy: "engage.imokFdizzy",
  pain: "engage.imokFpain",
  fever: "engage.imokFfever",
  breathless: "engage.imokFbreathless",
  chest: "engage.imokFchest",
  low: "engage.imokFlow",
  sleep: "engage.imokFsleep",
  fall: "engage.imokFfall",
};

const DOT: Record<CheckinView["days30"][number]["state"], string> = {
  ok: "bg-hue-mint text-white",
  unwell: "bg-hue-amber-soft text-hue-amber ring-1 ring-hue-amber/40",
  missed: "bg-hue-rose-soft text-hue-rose",
  open: "border-2 border-dashed border-border text-muted-foreground",
  off: "bg-muted/60 text-muted-foreground/60",
};

/**
 * Plan M1: the daily check-in. `self` is the person's own page (in their
 * language); `helper` is a caregiver's view, who can also check in for them
 * when they are together and set the time.
 */
export function CheckinPanel({
  initial,
  mode,
  linkId,
}: {
  initial: CheckinView;
  mode: "self" | "helper";
  linkId?: string;
}) {
  const t = useT();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unwellOpen, setUnwellOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [feelings, setFeelings] = useState<Feeling[]>([]);
  const [note, setNote] = useState("");
  const [due, setDue] = useState(v.setup?.dueMinute ?? 600);
  const self = mode === "self";
  const first = v.name.trim().split(/\s+/)[0] || "them";
  const url =
    self || !linkId
      ? "/api/v1/me/check-in"
      : `/api/v1/me/caring/${encodeURIComponent(linkId)}/check-in`;

  async function send(key: string, method: "POST" | "PUT", body: unknown) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error(
          j?.error?.message ??
            j?.message ??
            "Could not save. Please try again.",
        );
      setV(j as CheckinView);
      return true;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save. Please try again.",
      );
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function okay() {
    if (await send("ok", "POST", { status: "ok" })) {
      setUnwellOpen(false);
      setEditing(false);
    }
  }
  async function unwell() {
    if (await send("unwell", "POST", { status: "unwell", feelings, note })) {
      setUnwellOpen(false);
      setEditing(false);
    }
  }

  const done = v.todayCheckin;
  const showButtons = !done || editing;
  const urgent = feelings.some((f) => v.urgent.includes(f));
  const doneText = done
    ? done.byName
      ? self
        ? t("engage.imokBy", { name: done.byName, time: done.timeLabel })
        : `${done.byMe ? "You" : done.byName} checked in for ${first} at ${done.timeLabel}`
      : done.status === "unwell"
        ? self
          ? t("engage.imokDoneUnwell")
          : `${first} said they are not feeling well (${done.timeLabel})`
        : self
          ? t("engage.imokDoneOk", { time: done.timeLabel })
          : `${first} checked in at ${done.timeLabel}: all okay`
    : "";

  return (
    <div className="flex flex-col gap-4">
      {/* Today */}
      <section
        className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
        aria-labelledby="ci-today"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
            <Smile className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="ci-today" className="text-lg font-semibold">
              {self ? t("engage.imokAsk") : `How is ${first} today?`}
            </h2>
            <p className="text-sm text-muted-foreground">
              {v.todayLabel}
              {v.setup?.active
                ? ` · ${self ? t("engage.imokDue", { time: v.setup.dueLabel }) : `Due by ${v.setup.dueLabel}`}`
                : ""}
            </p>
          </div>
          {v.streak > 1 ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-hue-peach-soft px-2.5 py-1 text-xs font-semibold text-hue-peach">
              <Flame className="size-3.5" aria-hidden />
              {self
                ? t("engage.imokStreak", { count: v.streak })
                : `${v.streak} days in a row`}
            </span>
          ) : null}
        </div>

        {done && !editing ? (
          <div
            className={cn(
              "flex items-center gap-3 rounded-2xl px-4 py-3",
              done.status === "unwell"
                ? "bg-hue-amber-soft"
                : "bg-hue-mint-soft",
            )}
            role="status"
          >
            {done.status === "unwell" ? (
              <HeartPulse
                className="size-6 shrink-0 text-hue-amber"
                aria-hidden
              />
            ) : (
              <CheckCircle2
                className="size-6 shrink-0 text-hue-mint"
                aria-hidden
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold">{doneText}</p>
              {done.status === "unwell" &&
              (done.feelings.length || done.note) ? (
                <p className="text-sm text-foreground/80">
                  {done.feelings.map((f) => t(FEELING_KEY[f])).join(", ")}
                  {done.note ? ` · "${done.note}"` : ""}
                </p>
              ) : null}
              {done.status === "unwell" && done.feelings.includes("fall") ? (
                <Link
                  href={
                    self || !linkId
                      ? "/patient/falls"
                      : `/patient/caring/${encodeURIComponent(linkId)}/falls`
                  }
                  className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-hue-peach underline-offset-4 hover:underline"
                >
                  <Footprints className="size-4" aria-hidden />
                  {t("engage.fallsFromCheckin")}
                </Link>
              ) : null}
            </div>
            <button
              type="button"
              className="shrink-0 text-sm font-medium text-brand underline-offset-4 hover:underline"
              onClick={() => setEditing(true)}
            >
              {self ? t("engage.imokChange") : "Change"}
            </button>
          </div>
        ) : null}

        {showButtons ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={okay}
              disabled={!!busy}
              className="flex min-h-20 items-center gap-4 rounded-2xl bg-hue-mint px-5 text-left text-white shadow-sm transition-colors hover:bg-hue-mint/90 active:scale-[0.99] disabled:opacity-60"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/20">
                <CheckCircle2 className="size-7" aria-hidden />
              </span>
              <span>
                <span className="block text-xl font-semibold">
                  {busy === "ok"
                    ? "…"
                    : self
                      ? t("engage.imokOk")
                      : `${first} is okay`}
                </span>
                <span className="block text-sm text-white/90">
                  {self
                    ? t("engage.imokOkHint")
                    : "You are with them and all is well"}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setUnwellOpen(!unwellOpen)}
              aria-expanded={unwellOpen}
              disabled={!!busy}
              className={cn(
                "flex min-h-20 items-center gap-4 rounded-2xl border-2 px-5 text-left transition-colors active:scale-[0.99]",
                unwellOpen
                  ? "border-hue-amber bg-hue-amber-soft"
                  : "border-border hover:border-hue-amber hover:bg-hue-amber-soft/50",
              )}
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-hue-amber-soft text-hue-amber">
                <HeartPulse className="size-7" aria-hidden />
              </span>
              <span className="block text-xl font-semibold">
                {self ? t("engage.imokUnwell") : `${first} is not well`}
              </span>
            </button>
          </div>
        ) : null}

        {showButtons && unwellOpen ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-hue-amber/40 bg-hue-amber-soft/40 p-4">
            <p className="text-base font-medium">
              {self ? t("engage.imokPick") : "What is bothering them?"}
            </p>
            <div className="flex flex-wrap gap-2">
              {v.feelings.map((f) => {
                const on = feelings.includes(f);
                return (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setFeelings(
                        on ? feelings.filter((x) => x !== f) : [...feelings, f],
                      )
                    }
                    className={cn(
                      "rounded-full border px-3.5 py-2 text-base transition-colors",
                      on
                        ? v.urgent.includes(f)
                          ? "border-hue-rose bg-hue-rose-soft font-semibold text-hue-rose"
                          : "border-hue-amber bg-white font-semibold text-hue-amber dark:bg-transparent"
                        : "border-border bg-background hover:border-hue-amber",
                    )}
                  >
                    {t(FEELING_KEY[f])}
                  </button>
                );
              })}
            </div>
            {urgent ? (
              <a
                href="tel:108"
                className="flex items-center gap-3 rounded-xl bg-hue-rose-soft px-4 py-3 text-base font-semibold text-hue-rose"
              >
                <Phone className="size-5 shrink-0" aria-hidden />
                {t("engage.imokUrgent")}
              </a>
            ) : null}
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">
                {self ? t("engage.imokNote") : "Anything else? (optional)"}
              </span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                rows={2}
                className="uv-input min-h-16 text-base"
              />
            </label>
            <button
              type="button"
              onClick={unwell}
              disabled={!!busy}
              className="uv-btn-primary h-12 self-start px-6 text-base"
            >
              {busy === "unwell"
                ? "…"
                : self
                  ? t("engage.imokSend")
                  : "Save and tell the family"}
            </button>
          </div>
        ) : null}
        {error ? (
          <p
            className="flex items-center gap-2 text-sm text-destructive"
            role="alert"
          >
            <CircleAlert className="size-4" aria-hidden />
            {error}
          </p>
        ) : null}
      </section>

      {/* Last 30 days */}
      {v.setup ? (
        <section
          className="uv-panel flex flex-col gap-3 p-4"
          aria-labelledby="ci-days"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="ci-days"
              className="inline-flex items-center gap-2 text-base font-semibold"
            >
              <CheckCircle2 className="size-4 text-hue-mint" aria-hidden />
              {self
                ? t("engage.imokDays", { count: v.checked30, of: v.of30 })
                : `${v.checked30} of ${v.of30} days in the last 30 days`}
            </h2>
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              {(
                [
                  ["ok", self ? t("engage.imokLegendOk") : "Okay"],
                  ["unwell", self ? t("engage.imokLegendUnwell") : "Not well"],
                  [
                    "missed",
                    self ? t("engage.imokLegendMissed") : "No check-in",
                  ],
                ] as const
              ).map(([k, label]) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <span
                    className={cn("size-3 rounded-full", DOT[k])}
                    aria-hidden
                  />
                  {label}
                </span>
              ))}
            </div>
          </div>
          <ol className="grid grid-cols-10 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
            {v.days30.map((d) => (
              <li
                key={d.day}
                title={d.label}
                aria-label={`${d.label}: ${d.state}`}
                className={cn(
                  "grid aspect-square place-items-center rounded-lg text-[11px] font-medium tabular-nums sm:size-9",
                  DOT[d.state],
                )}
              >
                {d.day.slice(8)}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* Recent "not well" days, for the family */}
      {!self && v.unwell.length ? (
        <section className="uv-panel flex flex-col gap-2 p-4">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold">
            <HeartPulse className="size-4 text-hue-amber" aria-hidden />
            Not well in the last 2 weeks
          </h2>
          <ul className="flex flex-col gap-1.5">
            {v.unwell.map((u) => (
              <li
                key={u.day}
                className="flex items-start gap-3 rounded-xl bg-hue-amber-soft/50 px-3 py-2 text-sm"
              >
                <span className="shrink-0 font-medium tabular-nums">
                  {u.dayLabel}
                </span>
                <span className="text-foreground/80">
                  {u.feelings.map((f) => t(FEELING_KEY[f])).join(", ") ||
                    "Not feeling well"}
                  {u.note ? ` · "${u.note}"` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Settings */}
      <section
        className="uv-panel flex flex-col gap-3 p-4"
        aria-labelledby="ci-set"
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-lavender-soft text-hue-lavender">
            <AlarmClock className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="ci-set" className="text-base font-semibold">
              {v.setup?.active
                ? self
                  ? t("engage.imokTime")
                  : "Check-in time"
                : self
                  ? t("engage.imokSetup")
                  : `Set up a daily check-in for ${first}`}
            </h2>
            <p className="text-sm text-muted-foreground">
              {v.setup?.active
                ? self
                  ? v.setup.setByHelper
                    ? t("engage.imokSetBy", { name: v.helpers[0]?.name ?? "" })
                    : t("engage.imokDue", { time: v.setup.dueLabel })
                  : `If ${first} hasn't checked in by ${v.setup.dueLabel}, they get a reminder. At ${v.setup.alertLabel} you get a note.`
                : self
                  ? t("engage.imokSetupHint")
                  : `Pick a time. If ${first} hasn't tapped by then, they get a reminder, and 30 minutes later you get a note. ${first} is told and can turn it off.`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">
              {self ? t("engage.imokTime") : "Check-in time"}
            </span>
            <select
              value={due}
              onChange={(e) => setDue(Number(e.target.value))}
              className="uv-input h-11 min-w-36 text-base"
            >
              {v.dueChoices.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          {v.setup?.active ? (
            <>
              <button
                type="button"
                className="uv-btn-ghost h-11"
                disabled={!!busy || due === v.setup.dueMinute}
                onClick={() => void send("time", "PUT", { dueMinute: due })}
              >
                {busy === "time"
                  ? "…"
                  : self
                    ? t("engage.imokSave")
                    : "Save time"}
              </button>
              <button
                type="button"
                className="h-11 px-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                disabled={!!busy}
                onClick={() => void send("off", "PUT", { active: false })}
              >
                {self ? t("engage.imokTurnOff") : "Turn off"}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="uv-btn-primary h-11 px-5"
              disabled={!!busy}
              onClick={() =>
                void send("on", "PUT", { active: true, dueMinute: due })
              }
            >
              <BellRing className="size-4" aria-hidden />
              {busy === "on" ? "…" : self ? t("engage.imokTurnOn") : "Turn on"}
            </button>
          )}
        </div>
        {v.setup && !v.setup.active ? (
          <p className="text-sm text-muted-foreground">
            {self ? t("engage.imokOff") : "Daily check-in is off."}
          </p>
        ) : null}

        {self ? (
          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <p className="inline-flex items-center gap-2 text-sm font-semibold">
              <Users className="size-4 text-hue-sky" aria-hidden />
              {t("engage.imokTold")}
            </p>
            {v.helpers.length ? (
              <ul className="flex flex-wrap gap-2">
                {v.helpers.map((h) => (
                  <li
                    key={h.name}
                    className="rounded-full bg-hue-sky-soft px-3 py-1 text-sm text-hue-sky"
                  >
                    {h.name} · {h.relation}
                  </li>
                ))}
              </ul>
            ) : (
              <a
                href="/patient/caregivers"
                className="rounded-xl bg-hue-amber-soft px-3 py-2 text-sm underline-offset-4 hover:underline"
              >
                {t("engage.imokNoHelpers")}
              </a>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
