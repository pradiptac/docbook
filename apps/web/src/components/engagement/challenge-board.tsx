"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Flame,
  Footprints,
  Hand,
  Medal,
  PartyPopper,
  Share2,
  Trophy,
  Undo2,
  Users,
  type LucideIcon,
} from "lucide-react";
import type {
  ChallengeBadge,
  ChallengeCard,
  MyChallenges,
} from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale } from "@/components/i18n/locale-provider";
import { TOPIC_ART } from "@/components/engagement/daily-tip-card";
import { HUE_TILE, type Hue } from "@/lib/hues";
import { formatDateKey } from "@/lib/format-ist";
import { DataList } from "@/components/ui/data-list/data-list";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/ui/ask";

const BADGES: Record<
  ChallengeBadge["key"],
  { icon: LucideIcon; hue: Hue; label: MessageKey }
> = {
  first: { icon: Footprints, hue: "teal", label: "engage.chBFirst" },
  streak7: { icon: Flame, hue: "peach", label: "engage.chBStreak" },
  finisher: { icon: Trophy, hue: "amber", label: "engage.chBFinish" },
  champion21: { icon: Medal, hue: "lavender", label: "engage.chB21" },
  team: { icon: Users, hue: "sky", label: "engage.chBTeam" },
  cheer: { icon: PartyPopper, hue: "rose", label: "engage.chBCheer" },
};

const DOT: Record<string, string> = {
  done: "bg-hue-mint border-transparent",
  missed: "bg-muted border-transparent",
  today: "border-hue-teal border-2 bg-background",
  open: "border-dashed border-hue-amber bg-background",
  future: "border-border bg-background",
};

async function post(url: string, body?: unknown) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = (await r.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  return { ok: r.ok, j };
}

/** Plan I2: the patient's challenges page. */
export function ChallengeBoard({
  initial,
  joinCode = "",
}: {
  initial: MyChallenges;
  joinCode?: string;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [code, setCode] = useState(joinCode);
  const [days, setDays] = useState<Record<string, number>>({});
  const d = initial;

  async function act(
    key: string,
    url: string,
    body?: unknown,
    done?: (j: Record<string, unknown> | null) => void,
  ) {
    setBusy(key);
    setError(null);
    setNote(null);
    try {
      const r = await post(url, body);
      if (!r.ok)
        setError(String(r.j?.message ?? "Something went wrong. Try again."));
      else {
        done?.(r.j);
        router.refresh();
      }
    } finally {
      setBusy(null);
    }
  }

  const running = d.active.filter((c) => !c.ended);
  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <p
          className="rounded-xl bg-hue-rose-soft px-4 py-3 text-sm text-hue-rose"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {note ? (
        <p
          className="rounded-xl bg-hue-mint-soft px-4 py-3 text-sm font-medium text-hue-mint"
          role="status"
        >
          {note}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">{t("engage.chYours")}</h2>
        {running.length === 0 ? (
          <p className="uv-panel p-4 text-sm text-muted-foreground">
            {t("engage.chNone")}
          </p>
        ) : (
          running.map((c) => (
            <ChallengeItem
              key={c.id}
              c={c}
              busy={busy}
              onCheck={(day, undo) =>
                act(
                  `${c.id}:${day}`,
                  `/api/v1/me/challenges/${c.id}/checkin`,
                  { day, undo },
                  (j) => {
                    if (j?.justFinished)
                      setNote(
                        `${t("engage.chFinished")}${Number(j.points) > 0 ? ` · ${t("engage.quizPoints", { count: Number(j.points) })}` : ""}`,
                      );
                  },
                )
              }
              onCheer={(to) =>
                act(
                  `${c.id}:cheer:${to}`,
                  `/api/v1/me/challenges/${c.id}/cheer`,
                  { toUserId: to },
                )
              }
              onLeave={async () => {
                if (await askConfirm(`${t("engage.chLeave")}?`))
                  void act(
                    `${c.id}:leave`,
                    `/api/v1/me/challenges/${c.id}/leave`,
                  );
              }}
            />
          ))
        )}
      </section>

      {d.clinicOpen.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">
            {t("engage.chFromClinic")}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {d.clinicOpen.map((c) => {
              const art = TOPIC_ART[c.topic];
              return (
                <li key={c.id} className="uv-panel flex items-start gap-3 p-4">
                  <span
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-2xl",
                      HUE_TILE[art.hue],
                    )}
                  >
                    <art.icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{c.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {c.from} · {t("engage.chDays", { count: c.days })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateKey(c.startDate)} – {formatDateKey(c.endDate)}{" "}
                      · {t("engage.chOpen", { count: c.members })}
                    </p>
                    <button
                      type="button"
                      disabled={!!busy || !d.canStart}
                      onClick={() =>
                        void act(`join:${c.id}`, "/api/v1/me/challenges/join", {
                          challengeId: c.id,
                        })
                      }
                      className="uv-btn-primary mt-2 h-10 px-4 text-sm disabled:opacity-50"
                    >
                      {t("engage.chJoin")}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-base font-semibold">{t("engage.chNew")}</h2>
          {d.points > 0 ? (
            <p className="text-xs text-muted-foreground">
              {t("engage.chPoints", { count: d.points })}
            </p>
          ) : null}
        </div>
        {!d.canStart ? (
          <p className="text-sm text-muted-foreground">
            {t("engage.chFull", { count: d.max })}
          </p>
        ) : null}
        <ul className="grid gap-3 sm:grid-cols-2">
          {d.templates.map((tpl) => {
            const art = TOPIC_ART[tpl.topic];
            const len = days[tpl.key] ?? tpl.days[0]!;
            return (
              <li
                key={tpl.key}
                className="uv-panel flex items-center gap-3 p-4"
              >
                <span
                  className={cn(
                    "grid size-11 shrink-0 place-items-center rounded-2xl",
                    HUE_TILE[art.hue],
                  )}
                >
                  <art.icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{tpl.title}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {tpl.days.map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={len === n}
                        onClick={() => setDays({ ...days, [tpl.key]: n })}
                        className={cn(
                          "h-8 rounded-full border px-3 text-xs transition-colors max-md:min-h-10",
                          len === n
                            ? "border-transparent bg-hue-sky-soft text-hue-sky"
                            : "hover:bg-muted",
                        )}
                      >
                        {t("engage.chDays", { count: n })}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={!!busy || !d.canStart}
                      onClick={() =>
                        void act(`start:${tpl.key}`, "/api/v1/me/challenges", {
                          templateKey: tpl.key,
                          days: len,
                        })
                      }
                      className="uv-btn-secondary ml-auto h-9 px-4 text-sm disabled:opacity-50 max-md:min-h-10"
                    >
                      {t("engage.chStart")}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <form
          className="uv-panel flex flex-wrap items-end gap-2 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void act("join:code", "/api/v1/me/challenges/join", { code }, () =>
              setCode(""),
            );
          }}
        >
          <label className="flex flex-1 flex-col gap-1 text-xs font-medium text-muted-foreground">
            {t("engage.chJoinCode")}
            <input
              className="uv-input h-10 font-mono uppercase tracking-widest"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ABC234"
              autoCapitalize="characters"
            />
          </label>
          <button
            type="submit"
            disabled={!!busy || code.trim().length < 6}
            className="uv-btn-primary h-10 px-4 text-sm disabled:opacity-50"
          >
            {t("engage.chJoin")}
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">{t("engage.chBadges")}</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {d.badges.map((b) => {
            const m = BADGES[b.key];
            return (
              <li
                key={b.key}
                className={cn(
                  "uv-panel flex items-center gap-3 p-3",
                  !b.earned && "opacity-50",
                )}
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-full",
                    b.earned
                      ? HUE_TILE[m.hue]
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <m.icon className="size-5" aria-hidden />
                </span>
                <span className="text-sm font-medium">{t(m.label)}</span>
                {b.earned ? (
                  <Check
                    className="ml-auto size-4 text-hue-mint"
                    aria-label="Earned"
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {d.past.length || d.active.some((c) => c.ended) ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">{t("engage.chPast")}</h2>
          <DataList
            listId="patient-challenges-past"
            label={t("engage.chPast")}
            cardsClassName="flex flex-col gap-2"
            columns={[
              { id: "title", header: t("engage.hTitle") },
              { id: "from", header: t("tourism.plan.start") },
              { id: "to", header: t("tourism.plan.end") },
              { id: "progress", header: t("tourism.progress") },
              { id: "status", header: t("table.colStatus") },
            ]}
            rows={[...d.active.filter((c) => c.ended), ...d.past].map((c) => {
              const art = TOPIC_ART[c.topic];
              return {
                id: c.id,
                cells: {
                  title: { v: c.title, node: <span className="font-medium">{c.title}</span> },
                  from: { v: formatDateKey(c.startDate), sort: c.startDate },
                  to: { v: formatDateKey(c.endDate), sort: c.endDate },
                  progress: { v: t("engage.chProgress", { done: c.me.done, need: c.me.need }), sort: c.me.done },
                  status: { v: c.me.finished ? t("engage.chFinished") : null },
                },
                card: (
                <div className="uv-panel flex items-center gap-3 p-3">
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-xl",
                      HUE_TILE[art.hue],
                    )}
                  >
                    <art.icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{c.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateKey(c.startDate)} – {formatDateKey(c.endDate)}{" "}
                      ·{" "}
                      {t("engage.chProgress", {
                        done: c.me.done,
                        need: c.me.need,
                      })}
                    </p>
                  </div>
                  {c.me.finished ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
                        HUE_TILE.amber,
                      )}
                    >
                      <Trophy className="size-3.5" aria-hidden />{" "}
                      {t("engage.chFinished")}
                    </span>
                  ) : null}
                </div>
                ),
              };
            })}
          />
        </section>
      ) : null}
    </div>
  );
}

function ChallengeItem({
  c,
  busy,
  onCheck,
  onCheer,
  onLeave,
}: {
  c: ChallengeCard;
  busy: string | null;
  onCheck: (day: "today" | "yesterday", undo: boolean) => void;
  onCheer: (to: string) => void;
  onLeave: () => void;
}) {
  const { t } = useLocale();
  const [copied, setCopied] = useState(false);
  const art = TOPIC_ART[c.topic];
  const todayDot = c.me.dots.find(
    (x) => x.state === "today" || (x.state === "done" && x.day === todayKey(c)),
  );
  const doneToday = c.me.dots.some(
    (x) => x.day === todayKey(c) && x.state === "done",
  );
  const yesterdayOpen =
    c.me.canYesterday && c.me.dots.some((x) => x.state === "open");
  const share = async () => {
    const text = `Join my "${c.title}" challenge on DoctorX with code ${c.joinCode}`;
    if (typeof navigator.share === "function") {
      await navigator.share({ text }).catch(() => null);
    } else {
      await navigator.clipboard?.writeText(c.joinCode ?? "").catch(() => null);
      setCopied(true);
    }
  };
  return (
    <article className="uv-panel flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-2xl",
            HUE_TILE[art.hue],
          )}
        >
          <art.icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{c.title}</h3>
          <p className="text-sm text-muted-foreground">
            {c.from ? `${c.from} · ` : ""}
            {t("engage.chDays", { count: c.days })} ·{" "}
            {c.started
              ? t("engage.chEnds", { date: formatDateKey(c.endDate) })
              : t("engage.chStarts", { date: formatDateKey(c.startDate) })}
          </p>
        </div>
        {c.me.streak > 1 ? (
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
              HUE_TILE.peach,
            )}
          >
            <Flame className="size-3.5" aria-hidden />{" "}
            {t("engage.chStreak", { count: c.me.streak })}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <div
          className="flex flex-wrap gap-1.5"
          role="img"
          aria-label={t("engage.chProgress", {
            done: c.me.done,
            need: c.me.need,
          })}
        >
          {c.me.dots.map((x) => (
            <span
              key={x.day}
              title={formatDateKey(x.day)}
              className={cn(
                "size-5 rounded-full border sm:size-6",
                DOT[x.state],
              )}
            />
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {t("engage.chProgress", { done: c.me.done, need: c.me.need })}
          {c.me.finished ? ` · ${t("engage.chFinished")}` : ""}
          {c.rank
            ? ` · ${t("engage.chRank", { rank: c.rank.rank, count: c.rank.of })}`
            : ""}
        </p>
      </div>

      {c.started ? (
        <div className="flex flex-wrap items-center gap-2">
          {doneToday ? (
            <>
              <span
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold",
                  HUE_TILE.mint,
                )}
              >
                <Check className="size-4" aria-hidden /> {t("engage.chDone")}
              </span>
              {!c.me.finished ? (
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => onCheck("today", true)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground hover:bg-muted"
                >
                  <Undo2 className="size-4" aria-hidden /> {t("engage.chUndo")}
                </button>
              ) : null}
            </>
          ) : todayDot ? (
            <button
              type="button"
              disabled={!!busy}
              onClick={() => onCheck("today", false)}
              className="uv-btn-primary h-11 gap-2 px-5 text-sm disabled:opacity-50"
            >
              <Check className="size-4" aria-hidden /> {c.action}
            </button>
          ) : null}
          {yesterdayOpen ? (
            <button
              type="button"
              disabled={!!busy}
              onClick={() => onCheck("yesterday", false)}
              className="uv-btn-ghost h-11 px-4 text-sm"
            >
              {t("engage.chYesterday")}
            </button>
          ) : null}
        </div>
      ) : null}

      {c.members.length > 1 || c.kind === "family" ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            {t("engage.chMembers")}
          </p>
          <ul className="flex flex-col gap-1.5">
            {c.members.map((m, i) => (
              <li key={m.userId} className="flex items-center gap-2 text-sm">
                {c.kind === "clinic" ? (
                  <span className="w-6 text-right text-xs tabular-nums text-muted-foreground">
                    {i + 1}
                  </span>
                ) : null}
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate",
                    m.isMe && "font-semibold",
                  )}
                >
                  {m.name}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  <Check className="mr-0.5 inline size-3" aria-hidden />
                  {m.done}
                </span>
                {m.finished ? (
                  <Trophy
                    className="size-4 text-hue-amber"
                    aria-label={t("engage.chFinished")}
                  />
                ) : null}
                {!m.isMe && c.kind === "family" ? (
                  <button
                    type="button"
                    disabled={m.cheered || !!busy}
                    onClick={() => onCheer(m.userId)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs transition-colors max-md:min-h-10",
                      m.cheered
                        ? "border-transparent bg-hue-rose-soft text-hue-rose"
                        : "hover:bg-muted",
                    )}
                  >
                    <Hand className="size-3.5" aria-hidden />{" "}
                    {m.cheered ? t("engage.chCheered") : t("engage.chCheer")}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 border-t pt-3">
        {c.joinCode ? (
          <>
            <span className="text-xs text-muted-foreground">
              {t("engage.chInvite")}:
            </span>
            <span className="rounded-lg bg-muted px-2.5 py-1 font-mono text-sm font-semibold tracking-widest">
              {c.joinCode}
            </span>
            <button
              type="button"
              onClick={() => void share()}
              aria-label={t("engage.chInvite")}
              className="inline-flex size-9 items-center justify-center rounded-full hover:bg-muted max-md:size-11"
            >
              {copied ? (
                <Copy className="size-4 text-hue-mint" aria-hidden />
              ) : (
                <Share2 className="size-4" aria-hidden />
              )}
            </button>
          </>
        ) : null}
        <button
          type="button"
          disabled={!!busy}
          onClick={onLeave}
          className="ml-auto text-xs text-muted-foreground hover:underline"
        >
          {t("engage.chLeave")}
        </button>
      </div>
      {c.joinCode && c.members.length < 2 ? (
        <p className="-mt-2 text-xs text-muted-foreground">
          {t("engage.chInviteHint")}
        </p>
      ) : null}
    </article>
  );
}

/** Today's IST day: the "today" dot, or yesterday + 1 when today is already done. */
function todayKey(c: ChallengeCard): string {
  const t = c.me.dots.find((x) => x.state === "today")?.day;
  if (t) return t;
  const open = c.me.dots.find((x) => x.state === "open")?.day;
  const ist = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  return open
    ? new Date(Date.parse(`${open}T00:00:00Z`) + 86_400_000)
        .toISOString()
        .slice(0, 10)
    : ist;
}
