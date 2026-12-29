"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bath,
  BedDouble,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  CookingPot,
  Footprints,
  Gauge,
  House,
  Phone,
  PhoneCall,
  Sofa,
  Trash2,
  TreePine,
  TriangleAlert,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { FallsView } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { DataList } from "@/components/ui/data-list/data-list";
import { cn } from "@/lib/utils";

type Place = FallsView["places"][number]["key"];
type Hurt = FallsView["hurts"][number]["key"];
type Answer = "yes" | "no" | "na";

const PLACE: Record<
  Place,
  { key: MessageKey; icon: LucideIcon; tone: string }
> = {
  bathroom: {
    key: "engage.fallsPbathroom",
    icon: Bath,
    tone: "bg-hue-sky-soft text-hue-sky",
  },
  bedroom: {
    key: "engage.fallsPbedroom",
    icon: BedDouble,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
  stairs: {
    key: "engage.fallsPstairs",
    icon: Footprints,
    tone: "bg-hue-peach-soft text-hue-peach",
  },
  kitchen: {
    key: "engage.fallsPkitchen",
    icon: CookingPot,
    tone: "bg-hue-amber-soft text-hue-amber",
  },
  living: {
    key: "engage.fallsPliving",
    icon: Sofa,
    tone: "bg-hue-mint-soft text-hue-mint",
  },
  outside: {
    key: "engage.fallsPoutside",
    icon: TreePine,
    tone: "bg-hue-mint-soft text-hue-mint",
  },
  other: {
    key: "engage.fallsPother",
    icon: House,
    tone: "bg-muted text-muted-foreground",
  },
};

const HURT: Record<Hurt, { key: MessageKey; tone: string }> = {
  none: { key: "engage.fallsHnone", tone: "bg-hue-mint-soft text-hue-mint" },
  minor: {
    key: "engage.fallsHminor",
    tone: "bg-hue-amber-soft text-hue-amber",
  },
  care: { key: "engage.fallsHcare", tone: "bg-hue-rose-soft text-hue-rose" },
};

const ROOM_ICON: Record<FallsView["rooms"][number]["key"], LucideIcon> = {
  floors: Footprints,
  bathroom: Bath,
  stairs: Activity,
  bedroom: BedDouble,
  kitchen: CookingPot,
  help: PhoneCall,
};

const ROOM_TONE: Record<FallsView["rooms"][number]["key"], string> = {
  floors: "bg-hue-peach-soft text-hue-peach",
  bathroom: "bg-hue-sky-soft text-hue-sky",
  stairs: "bg-hue-amber-soft text-hue-amber",
  bedroom: "bg-hue-lavender-soft text-hue-lavender",
  kitchen: "bg-hue-mint-soft text-hue-mint",
  help: "bg-hue-rose-soft text-hue-rose",
};

const pad = (n: number) => String(n).padStart(2, "0");
const hourLabel = (h: number) =>
  `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? "am" : "pm"}`;

/** The last 60 days as `{ day, label }`, newest first, labels in dd/mm/yyyy. */
function recentDays(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const base = Date.UTC(y!, m! - 1, d!);
  return Array.from({ length: 60 }, (_, i) => {
    const t = new Date(base - i * 86_400_000);
    const day = `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
    return {
      day,
      label: `${pad(t.getUTCDate())}/${pad(t.getUTCMonth() + 1)}/${t.getUTCFullYear()}`,
    };
  });
}

/**
 * Plan M2: falls and home safety. `self` is the person's own page; `helper`
 * is a caregiver they agreed to, who can note a fall, fill in the checklist
 * or take the fall-risk check with them.
 */
export function FallsPanel({
  initial,
  mode,
  linkId,
}: {
  initial: FallsView;
  mode: "self" | "helper";
  linkId?: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const hi = locale === "hi";
  const self = mode === "self";
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  // Fall form
  const [formOpen, setFormOpen] = useState(false);
  const [day, setDay] = useState(v.today);
  const [hour, setHour] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [hurt, setHurt] = useState<Hurt>("none");
  const [gotUp, setGotUp] = useState(true);
  const [note, setNote] = useState("");

  // Checklist
  const [answers, setAnswers] = useState<Record<string, Answer>>(
    v.safety.answers as Record<string, Answer>,
  );
  const dirty =
    JSON.stringify(answers) !== JSON.stringify(v.safety.answers ?? {});

  // Fall-risk check
  const [riskOpen, setRiskOpen] = useState(false);
  const [yes, setYes] = useState<string[]>([]);

  const days = useMemo(() => recentDays(v.today), [v.today]);
  const url =
    self || !linkId
      ? "/api/v1/me/falls"
      : `/api/v1/me/caring/${encodeURIComponent(linkId)}/falls`;
  const who = v.firstName;

  async function send(key: string, body: unknown) {
    setBusy(key);
    setError(null);
    setSavedNote(null);
    try {
      const res = await fetch(url, {
        method: "POST",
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
      setV(j as FallsView);
      return j as FallsView;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save. Please try again.",
      );
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function saveFall() {
    if (!place) {
      setError(t("engage.fallsWhere"));
      return;
    }
    const r = await send("fall", {
      action: "fall",
      fall: {
        day,
        minute: hour === "" ? null : Number(hour) * 60,
        place,
        hurt,
        gotUp,
        note,
      },
    });
    if (r) {
      setFormOpen(false);
      setPlace(null);
      setHurt("none");
      setGotUp(true);
      setNote("");
      setHour("");
      setDay(r.today);
    }
  }

  async function saveSafety() {
    const r = await send("safety", { action: "safety", answers });
    if (r) {
      setAnswers(r.safety.answers as Record<string, Answer>);
      setSavedNote("safety");
    }
  }

  async function saveRisk() {
    const r = await send("risk", { action: "risk", yes });
    if (r) {
      setRiskOpen(false);
      setYes([]);
    }
  }

  const urgent = formOpen && (hurt === "care" || !gotUp);
  const progressPct = v.safety.of
    ? Math.round((v.safety.safe / v.safety.of) * 100)
    : 0;
  const toFixNow = v.items.filter((i) => answers[i.key] === "no").length;
  const last = v.risk.last;

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <p
          role="alert"
          className="rounded-xl bg-hue-rose-soft px-4 py-2 text-sm text-hue-rose"
        >
          {error}
        </p>
      ) : null}

      {/* Falls */}
      <section
        className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
        aria-labelledby="falls-log"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
            <Footprints className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="falls-log" className="text-lg font-semibold">
              {self ? t("engage.fallsLog") : `Did ${who} have a fall?`}
            </h2>
            <p className="text-sm text-muted-foreground">
              {self
                ? t("engage.fallsLogHint")
                : "Noting it helps the family and doctor look after them"}
            </p>
          </div>
          {!formOpen ? (
            <button
              type="button"
              className="uv-btn-primary hidden h-10 shrink-0 px-4 text-sm sm:inline-flex"
              onClick={() => setFormOpen(true)}
            >
              {t("engage.fallsFromCheckin")}
            </button>
          ) : null}
        </div>

        {!formOpen ? (
          <button
            type="button"
            className="uv-btn-primary h-11 w-full text-base sm:hidden"
            onClick={() => setFormOpen(true)}
          >
            {t("engage.fallsFromCheckin")}
          </button>
        ) : null}

        {formOpen ? (
          <div className="flex flex-col gap-4 rounded-2xl border border-hue-peach/40 bg-hue-peach-soft/30 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">
                  {t("engage.fallsWhen")}
                </span>
                <select
                  className="uv-input h-11 text-base"
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                >
                  {days.map((d) => (
                    <option key={d.day} value={d.day}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-muted-foreground">
                  {t("engage.fallsTime")}
                </span>
                <select
                  className="uv-input h-11 text-base"
                  value={hour}
                  onChange={(e) => setHour(e.target.value)}
                >
                  <option value="">–</option>
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-base font-medium">
                {t("engage.fallsWhere")}
              </legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {v.places.map((p) => {
                  const P = PLACE[p.key];
                  const on = place === p.key;
                  return (
                    <button
                      key={p.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPlace(p.key)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors",
                        on
                          ? "border-hue-peach bg-background ring-2 ring-hue-peach/40"
                          : "border-border bg-background hover:border-hue-peach",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-lg",
                          P.tone,
                        )}
                      >
                        <P.icon className="size-4" aria-hidden />
                      </span>
                      {t(P.key)}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-base font-medium">
                {self ? t("engage.fallsHurt") : `Was ${who} hurt?`}
              </legend>
              <div className="flex flex-wrap gap-2">
                {v.hurts.map((h) => {
                  const on = hurt === h.key;
                  return (
                    <button
                      key={h.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setHurt(h.key)}
                      className={cn(
                        "rounded-full border px-3.5 py-2 text-sm transition-colors",
                        on
                          ? cn(
                              "border-transparent font-semibold",
                              HURT[h.key].tone,
                            )
                          : "border-border bg-background hover:border-foreground/30",
                      )}
                    >
                      {t(HURT[h.key].key)}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <label className="flex items-center gap-3 text-base">
              <input
                type="checkbox"
                className="size-5 accent-[var(--hue-mint)]"
                checked={gotUp}
                onChange={(e) => setGotUp(e.target.checked)}
              />
              {self ? t("engage.fallsGotUp") : "Got up without help"}
            </label>

            {urgent ? (
              <a
                href="tel:108"
                className="flex items-center gap-3 rounded-xl bg-hue-rose-soft px-4 py-3 text-base font-semibold text-hue-rose"
              >
                <Phone className="size-5 shrink-0" aria-hidden />
                {t("engage.fallsUrgent")}
              </a>
            ) : null}

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">
                {t("engage.fallsNote")}
              </span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={300}
                rows={2}
                className="uv-input min-h-16 text-base"
              />
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={saveFall}
                disabled={!!busy}
                className="uv-btn-primary h-11 px-6 text-base"
              >
                {busy === "fall" ? "…" : t("engage.fallsSave")}
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="uv-btn-ghost h-11 px-4 text-base"
              >
                {t("engage.fallsCancel")}
              </button>
              {v.helpers.length ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Users className="size-4" aria-hidden />
                  {t("engage.fallsWhoTold")}
                </span>
              ) : null}
            </div>
          </div>
        ) : null}

        {v.falls.length ? (
          <div className="flex flex-col gap-2">
            <h3 className="flex items-center justify-between text-sm font-semibold">
              {t("engage.fallsList")}
              <span className="rounded-full bg-hue-peach-soft px-2.5 py-0.5 text-xs font-semibold text-hue-peach">
                {t("engage.fallsYear", { count: v.fallsYear })}
              </span>
            </h3>
            <DataList
              listId="patient-falls"
              label={t("engage.fallsList")}
              cardsClassName="flex flex-col gap-2"
              columns={[
                { id: "date", header: t("engage.hDate") },
                { id: "time", header: t("engage.sgLogTime") },
                { id: "place", header: t("tourism.plan.fPlace") },
                { id: "hurt", header: t("engage.fallsHurt") },
                { id: "up", header: t("engage.fallsGotUp") },
                { id: "note", header: t("tourism.req.note") },
                { id: "by", header: t("table.colAddedBy") },
                { id: "actions", header: t("engage.fallsRemove"), actions: true },
              ]}
              rows={v.falls.map((f) => {
                const P = PLACE[f.place] ?? PLACE.other;
                const hurt = HURT[f.hurt] ?? HURT.none;
                const remove = f.byMe ? (
                  <button
                    type="button"
                    aria-label={t("engage.fallsRemove")}
                    title={t("engage.fallsRemove")}
                    disabled={!!busy}
                    onClick={() =>
                      send(`rm:${f.id}`, {
                        action: "removeFall",
                        fallId: f.id,
                      })
                    }
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                ) : null;
                return {
                  id: f.id,
                  cells: {
                    date: { v: f.dayLabel, sort: f.day },
                    time: { v: f.timeLabel },
                    place: { v: t(P.key) },
                    hurt: {
                      v: t(hurt.key),
                      node: (
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", hurt.tone)}>
                          {t(hurt.key)}
                        </span>
                      ),
                    },
                    up: { v: t(f.gotUp ? "engage.fallsYes" : "engage.fallsAnswerNo") },
                    note: { v: f.note },
                    by: { v: f.byName },
                    actions: { v: null, node: remove },
                  },
                  card: (
                  <div
                    className="flex items-start gap-3 rounded-xl border border-border bg-background px-3 py-2.5"
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-lg",
                        P.tone,
                      )}
                    >
                      <P.icon className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        {f.dayLabel}
                        {f.timeLabel ? `, ${f.timeLabel}` : ""} · {t(P.key)}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 font-medium",
                            (HURT[f.hurt] ?? HURT.none).tone,
                          )}
                        >
                          {t((HURT[f.hurt] ?? HURT.none).key)}
                        </span>
                        {!f.gotUp ? (
                          <span className="rounded-full bg-hue-rose-soft px-2 py-0.5 font-medium text-hue-rose">
                            {t("engage.fallsStuck")}
                          </span>
                        ) : null}
                        {f.byName ? (
                          <span className="text-muted-foreground">
                            {t("engage.fallsBy", { name: f.byName })}
                          </span>
                        ) : null}
                      </div>
                      {f.note ? (
                        <p className="mt-1 text-sm text-foreground/80">
                          “{f.note}”
                        </p>
                      ) : null}
                    </div>
                    {remove}
                  </div>
                  ),
                };
              })}
            />
          </div>
        ) : !formOpen ? (
          <p className="flex items-center gap-2 rounded-xl bg-hue-mint-soft px-4 py-3 text-sm font-medium text-hue-mint">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
            {t("engage.fallsNoneYet")}
          </p>
        ) : null}
      </section>

      {/* Balance exercises */}
      {v.balance.suggest ? (
        <section
          className="uv-panel flex flex-col gap-3 p-4 sm:p-5"
          aria-labelledby="falls-balance"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-lavender-soft text-hue-lavender">
              <Activity className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id="falls-balance" className="text-lg font-semibold">
                {t("engage.fallsBalance")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("engage.fallsBalanceHint")}
              </p>
            </div>
          </div>
          <ol className="flex flex-wrap gap-2">
            {v.balance.exercises.map((e, i) => (
              <li
                key={e.key}
                className="inline-flex items-center gap-2 rounded-full bg-hue-lavender-soft px-3 py-1.5 text-sm font-medium text-hue-lavender"
              >
                <span className="grid size-5 place-items-center rounded-full bg-background text-xs tabular-nums">
                  {i + 1}
                </span>
                {hi && e.titleHi ? e.titleHi : e.title}
              </li>
            ))}
          </ol>
          {self ? (
            <Link
              href={v.balance.hasPlan ? "/patient/exercises" : "/search"}
              className="uv-btn-secondary inline-flex h-10 items-center gap-2 self-start px-4 text-sm"
            >
              {v.balance.hasPlan ? (
                <Activity className="size-4" aria-hidden />
              ) : (
                <CalendarPlus className="size-4" aria-hidden />
              )}
              {v.balance.hasPlan
                ? t("engage.fallsBalanceOpen")
                : t("engage.fallsBook")}
            </Link>
          ) : null}
        </section>
      ) : null}

      {/* Fall-risk check */}
      <section
        className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
        aria-labelledby="falls-risk"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
            <Gauge className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="falls-risk" className="text-lg font-semibold">
              {t("engage.fallsRisk")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("engage.fallsRiskHint")}
            </p>
          </div>
          {v.risk.due && !riskOpen ? (
            <span className="hidden shrink-0 rounded-full bg-hue-amber-soft px-2.5 py-1 text-xs font-semibold text-hue-amber sm:inline">
              {t("engage.fallsRiskDue")}
            </span>
          ) : null}
        </div>
        {v.risk.due && !riskOpen ? (
          <span className="self-start rounded-full bg-hue-amber-soft px-2.5 py-1 text-xs font-semibold text-hue-amber sm:hidden">
            {t("engage.fallsRiskDue")}
          </span>
        ) : null}

        {last && !riskOpen ? (
          <div
            className={cn(
              "flex items-start gap-3 rounded-2xl px-4 py-3",
              last.atRisk ? "bg-hue-amber-soft" : "bg-hue-mint-soft",
            )}
            role="status"
          >
            {last.atRisk ? (
              <TriangleAlert
                className="mt-0.5 size-5 shrink-0 text-hue-amber"
                aria-hidden
              />
            ) : (
              <CheckCircle2
                className="mt-0.5 size-5 shrink-0 text-hue-mint"
                aria-hidden
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold">
                {t("engage.fallsRiskLast", {
                  date: last.dayLabel,
                  score: last.score,
                })}
              </p>
              <p className="text-sm text-foreground/80">
                {last.atRisk
                  ? t("engage.fallsRiskHigh")
                  : t("engage.fallsRiskLow")}
              </p>
              {!v.risk.due && v.risk.nextLabel ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("engage.fallsRiskNext", { date: v.risk.nextLabel })}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {riskOpen ? (
          <div className="flex flex-col gap-3">
            <ol className="flex flex-col gap-2">
              {v.questions.map((q, i) => {
                const on = yes.includes(q.key);
                return (
                  <li
                    key={q.key}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-background px-3 py-2.5 sm:flex-row sm:items-center"
                  >
                    <p className="flex flex-1 items-start gap-2 text-base">
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-hue-sky-soft text-xs font-semibold text-hue-sky tabular-nums">
                        {i + 1}
                      </span>
                      {hi ? q.textHi : q.text}
                    </p>
                    <div
                      className="flex shrink-0 gap-1.5 self-end sm:self-auto"
                      role="group"
                    >
                      {(["yes", "no"] as const).map((a) => {
                        const pressed = a === "yes" ? on : !on;
                        return (
                          <button
                            key={a}
                            type="button"
                            aria-pressed={pressed}
                            onClick={() =>
                              setYes(
                                a === "yes"
                                  ? [...new Set([...yes, q.key])]
                                  : yes.filter((k) => k !== q.key),
                              )
                            }
                            className={cn(
                              "h-9 min-w-16 rounded-lg border px-3 text-sm font-medium transition-colors",
                              pressed
                                ? a === "yes"
                                  ? "border-transparent bg-hue-amber-soft text-hue-amber"
                                  : "border-transparent bg-hue-mint-soft text-hue-mint"
                                : "border-border bg-background text-muted-foreground hover:border-foreground/30",
                            )}
                          >
                            {a === "yes"
                              ? t("engage.fallsYes")
                              : t("engage.fallsAnswerNo")}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ol>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={saveRisk}
                disabled={!!busy}
                className="uv-btn-primary h-11 px-6 text-base"
              >
                {busy === "risk" ? "…" : t("engage.fallsRiskSubmit")}
              </button>
              <button
                type="button"
                onClick={() => setRiskOpen(false)}
                className="uv-btn-ghost h-11 px-4 text-base"
              >
                {t("engage.fallsCancel")}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setYes([]);
              setRiskOpen(true);
            }}
            className={cn(
              "inline-flex h-11 items-center gap-2 self-start px-5 text-base",
              v.risk.due ? "uv-btn-primary" : "uv-btn-secondary",
            )}
          >
            <Gauge className="size-4" aria-hidden />
            {t("engage.fallsRiskStart")}
          </button>
        )}
      </section>

      {/* Home safety checklist */}
      <section
        className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
        aria-labelledby="falls-safety"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-mint-soft text-hue-mint">
            <ClipboardCheck className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="falls-safety" className="text-lg font-semibold">
              {t("engage.fallsSafety")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("engage.fallsSafetyHint")}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">
              {t("engage.fallsSafetyCount", {
                safe: v.safety.safe,
                of: v.safety.of,
              })}
            </span>
            {toFixNow ? (
              <span className="rounded-full bg-hue-amber-soft px-2.5 py-0.5 text-xs font-semibold text-hue-amber">
                {t("engage.fallsToFix", { count: toFixNow })}
              </span>
            ) : null}
          </div>
          <div
            className="h-2.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-hue-mint transition-[width]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          {v.rooms.map((room) => {
            const Icon = ROOM_ICON[room.key];
            const items = v.items.filter((i) => i.room === room.key);
            return (
              <div
                key={room.key}
                className="flex flex-col gap-2 rounded-2xl border border-border bg-background p-3"
              >
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-lg",
                      ROOM_TONE[room.key],
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  {hi ? room.labelHi : room.label}
                </h3>
                <ul className="flex flex-col gap-2">
                  {items.map((item) => {
                    const a = answers[item.key];
                    return (
                      <li
                        key={item.key}
                        className={cn(
                          "flex flex-col gap-1.5 rounded-xl px-2.5 py-2",
                          a === "no" ? "bg-hue-amber-soft/50" : "bg-muted/40",
                        )}
                      >
                        <p className="text-sm">
                          {hi ? item.textHi : item.text}
                        </p>
                        <div className="flex flex-wrap gap-1.5" role="group">
                          {(["yes", "no", "na"] as const).map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              aria-pressed={a === opt}
                              onClick={() =>
                                setAnswers({ ...answers, [item.key]: opt })
                              }
                              className={cn(
                                "h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                                a === opt
                                  ? opt === "yes"
                                    ? "border-transparent bg-hue-mint text-white"
                                    : opt === "no"
                                      ? "border-transparent bg-hue-amber text-white"
                                      : "border-transparent bg-foreground/70 text-background"
                                  : "border-border bg-background text-muted-foreground hover:border-foreground/30",
                              )}
                            >
                              {opt === "yes"
                                ? t("engage.fallsYes")
                                : opt === "no"
                                  ? t("engage.fallsNo")
                                  : t("engage.fallsNa")}
                            </button>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={saveSafety}
            disabled={!!busy || !dirty}
            className="uv-btn-primary h-11 px-6 text-base disabled:opacity-50"
          >
            {busy === "safety" ? "…" : t("engage.fallsSaveList")}
          </button>
          {savedNote === "safety" && !dirty ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-hue-mint">
              <CheckCircle2 className="size-4" aria-hidden />
              {t("engage.fallsSaved")}
            </span>
          ) : null}
          {v.safety.updatedLabel ? (
            <span className="text-xs text-muted-foreground">
              {v.safety.updatedLabel}
            </span>
          ) : null}
        </div>
      </section>
    </div>
  );
}
