"use client";

import { useEffect, useRef, useState } from "react";
import {
  Ban,
  CalendarCheck,
  CheckCircle2,
  Cigarette,
  CigaretteOff,
  Coffee,
  Flame,
  HeartPulse,
  Leaf,
  PhoneCall,
  RotateCcw,
  Sparkles,
  Users,
  Wallet,
  Wind,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { QuitView } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import { QuitRewards, StayCheck } from "./quit-rewards";

type Product = QuitView["products"][number]["key"];
type Status = "free" | "slip" | "used";

const PRODUCT: Record<Product, { icon: LucideIcon; tone: string }> = {
  cigarette: { icon: Cigarette, tone: "bg-hue-peach-soft text-hue-peach" },
  bidi: { icon: Flame, tone: "bg-hue-amber-soft text-hue-amber" },
  smokeless: { icon: Leaf, tone: "bg-hue-mint-soft text-hue-mint" },
  paan: { icon: Sparkles, tone: "bg-hue-rose-soft text-hue-rose" },
};

const STATUS: Record<
  Status,
  { key: MessageKey; icon: LucideIcon; on: string; dot: string; tile: string }
> = {
  free: {
    key: "engage.quitSfree",
    icon: CheckCircle2,
    on: "border-hue-mint bg-hue-mint-soft text-hue-mint ring-2 ring-hue-mint/30",
    dot: "bg-hue-mint",
    tile: "bg-hue-mint-soft text-hue-mint",
  },
  slip: {
    key: "engage.quitSslip",
    icon: RotateCcw,
    on: "border-hue-amber bg-hue-amber-soft text-hue-amber ring-2 ring-hue-amber/30",
    dot: "bg-hue-amber",
    tile: "bg-hue-amber-soft text-hue-amber",
  },
  used: {
    key: "engage.quitSused",
    icon: Ban,
    on: "border-hue-rose bg-hue-rose-soft text-hue-rose ring-2 ring-hue-rose/30",
    dot: "bg-hue-rose",
    tile: "bg-hue-rose-soft text-hue-rose",
  },
};

const CRAVE_TONE = [
  "bg-hue-mint-soft text-hue-mint",
  "bg-hue-sky-soft text-hue-sky",
  "bg-hue-amber-soft text-hue-amber",
  "bg-hue-rose-soft text-hue-rose",
];

/** yyyy-mm-dd `n` days from `day`. */
function addDays(day: string, n: number) {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
function dmy(day: string) {
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
}

const k = (s: string) => s as MessageKey;

/** Plan N1: the quit-tobacco companion for the person themselves. */
export function QuitPanel({ initial }: { initial: QuitView }) {
  const t = useT();
  const { locale } = useLocale();
  const hi = locale === "hi";
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [restartOpen, setRestartOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const [tickDay, setTickDay] = useState(v.today);

  async function send(key: string, body: unknown) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch("/api/v1/me/quit", {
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
      setV(j as QuitView);
      return j as QuitView;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save. Please try again.",
      );
      return null;
    } finally {
      setBusy(null);
    }
  }

  const plan = v.plan;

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

      {!plan || editing ? (
        <SetupForm
          v={v}
          busy={busy === "setup"}
          onCancel={plan ? () => setEditing(false) : undefined}
          onSave={async (body) => {
            const r = await send("setup", { action: "setup", ...body });
            if (r) setEditing(false);
          }}
        />
      ) : plan.status === "ended" ? (
        <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <Tile icon={CigaretteOff} tone="bg-muted text-muted-foreground" />
            <p className="font-semibold">{t("engage.quitEnded")}</p>
          </div>
          <RestartBox
            v={v}
            busy={busy === "restart"}
            onSave={(quitDate) =>
              void send("restart", { action: "restart", quitDate })
            }
          />
        </section>
      ) : (
        <>
          {!v.progress!.started ? (
            <section className="uv-panel flex items-center gap-3 p-4 sm:p-5">
              <Tile icon={CalendarCheck} tone="bg-hue-sky-soft text-hue-sky" />
              <p className="text-lg font-semibold">
                {t("engage.quitDaysToGo", {
                  count: v.progress!.daysToGo,
                  date: plan.quitDateLabel,
                })}
              </p>
            </section>
          ) : null}

          <StayCheck
            v={v}
            busy={busy === "stay"}
            onAnswer={(checkpoint, answer) =>
              void send("stay", { action: "stay", checkpoint, answer })
            }
            onRestart={() => setRestartOpen(true)}
          />

          <Stats v={v} />

          {v.progress!.started ? (
            <TodayCard
              key={`${tickDay}:${v.todayDay?.status ?? ""}:${changing}`}
              v={v}
              tickDay={tickDay}
              changing={changing}
              busy={busy === "day"}
              onChange={() => {
                setTickDay(v.today);
                setChanging(true);
              }}
              onTickYesterday={() => {
                setTickDay(addDays(v.today, -1));
                setChanging(true);
              }}
              onCancel={() => {
                setTickDay(v.today);
                setChanging(false);
              }}
              onSave={async (body) => {
                const r = await send("day", {
                  action: "day",
                  day: tickDay,
                  ...body,
                });
                if (r) {
                  setChanging(false);
                  setTickDay(r.today);
                }
              }}
            />
          ) : null}

          {v.todayDay?.status === "used" && !changing ? (
            <section className="uv-panel flex flex-col gap-3 border-hue-rose/30 p-4 sm:p-5">
              <RestartBox
                v={v}
                busy={busy === "restart"}
                onSave={(quitDate) =>
                  void send("restart", { action: "restart", quitDate })
                }
              />
            </section>
          ) : null}

          <CravingHelp v={v} />

          {v.progress!.started ? <Last14 v={v} /> : null}

          <QuitRewards v={v} />

          <Timeline v={v} hi={hi} />

          <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
            <h2 className="text-lg font-semibold">{t("engage.quitYourWhy")}</h2>
            <div className="flex flex-wrap gap-2">
              {plan.reasons.length ? (
                plan.reasons.map((r, i) => (
                  <span
                    key={r}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium",
                      [
                        "bg-hue-mint-soft text-hue-mint",
                        "bg-hue-sky-soft text-hue-sky",
                        "bg-hue-lavender-soft text-hue-lavender",
                        "bg-hue-peach-soft text-hue-peach",
                      ][i % 4],
                    )}
                  >
                    <HeartPulse className="size-3.5" aria-hidden />
                    {t(k(`engage.quitR${r}`))}
                  </span>
                ))
              ) : (
                <button
                  type="button"
                  className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                  onClick={() => setEditing(true)}
                >
                  {t("engage.quitEdit")}
                </button>
              )}
            </div>
          </section>

          <FamilyCard
            key={`${v.plan?.familyNotes}:${v.plan?.slipAlerts}`}
            v={v}
            busy={busy === "settings"}
            onChange={(body) =>
              void send("settings", { action: "settings", ...body })
            }
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="uv-btn-secondary h-10 px-4 text-sm"
              onClick={() => setEditing(true)}
            >
              {t("engage.quitEdit")}
            </button>
            <button
              type="button"
              className="uv-btn-secondary h-10 px-4 text-sm"
              onClick={() => setRestartOpen((o) => !o)}
            >
              {t("engage.quitRestart")}
            </button>
            <button
              type="button"
              className="h-10 px-3 text-sm text-muted-foreground underline-offset-4 hover:underline"
              disabled={busy === "end"}
              onClick={() => void send("end", { action: "end" })}
            >
              {t("engage.quitEnd")}
            </button>
          </div>
          {restartOpen ? (
            <section className="uv-panel p-4 sm:p-5">
              <RestartBox
                v={v}
                busy={busy === "restart"}
                onSave={async (quitDate) => {
                  const r = await send("restart", {
                    action: "restart",
                    quitDate,
                  });
                  if (r) setRestartOpen(false);
                }}
              />
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

function Tile({ icon: Icon, tone }: { icon: LucideIcon; tone: string }) {
  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-2xl",
        tone,
      )}
    >
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

function Chip({
  on,
  onClick,
  children,
  tone = "border-primary bg-primary/10 text-primary ring-2 ring-primary/20",
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  tone?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm transition-colors",
        on
          ? cn("font-semibold", tone)
          : "border-border bg-background hover:border-primary/60",
      )}
    >
      {children}
    </button>
  );
}

function SetupForm({
  v,
  busy,
  onSave,
  onCancel,
}: {
  v: QuitView;
  busy: boolean;
  onSave: (body: {
    products: string[];
    perDay: number;
    costPerDay: number;
    quitDate: string;
    reasons: string[];
  }) => void;
  onCancel?: () => void;
}) {
  const t = useT();
  const p = v.plan;
  const [products, setProducts] = useState<string[]>(p?.products ?? []);
  const [perDay, setPerDay] = useState(String(p?.perDay ?? ""));
  const [cost, setCost] = useState(String(p?.costPerDay ?? ""));
  const [quitDate, setQuitDate] = useState(p?.quitDate ?? v.today);
  const [reasons, setReasons] = useState<string[]>(p?.reasons ?? []);
  const toggle = (list: string[], x: string) =>
    list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
  const dates = Array.from({ length: 22 }, (_, i) => addDays(v.today, i - 7));
  if (p && !dates.includes(p.quitDate)) dates.unshift(p.quitDate);
  const ready = products.length > 0 && Number(perDay) >= 1 && cost !== "";
  return (
    <section
      className="uv-panel flex flex-col gap-5 p-4 sm:p-5"
      aria-labelledby="quit-setup"
    >
      <div className="flex items-center gap-3">
        <Tile icon={Sparkles} tone="bg-hue-mint-soft text-hue-mint" />
        <div>
          <h2 id="quit-setup" className="text-lg font-semibold">
            {t("engage.quitSetup")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("engage.quitSetupHint")}
          </p>
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          {t("engage.quitWhat")}
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {v.products.map((x) => {
            const S = PRODUCT[x.key];
            const on = products.includes(x.key);
            return (
              <button
                key={x.key}
                type="button"
                aria-pressed={on}
                onClick={() => setProducts(toggle(products, x.key))}
                className={cn(
                  "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors",
                  on
                    ? "border-primary bg-background ring-2 ring-primary/30"
                    : "border-border bg-background hover:border-primary/60",
                )}
              >
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-lg",
                    S.tone,
                  )}
                >
                  <S.icon className="size-4" aria-hidden />
                </span>
                {t(k(`engage.quitP${x.key}`))}
                {on ? (
                  <CheckCircle2
                    className="ml-auto size-4 text-primary"
                    aria-hidden
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">
            {t("engage.quitPerDay")}
          </span>
          <input
            className="uv-input h-11 text-base"
            inputMode="numeric"
            type="number"
            min={1}
            max={200}
            value={perDay}
            onChange={(e) => setPerDay(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("engage.quitCost")}</span>
          <input
            className="uv-input h-11 text-base"
            inputMode="numeric"
            type="number"
            min={0}
            max={5000}
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">{t("engage.quitDate")}</span>
          <select
            className="uv-input h-11 text-base"
            value={quitDate}
            onChange={(e) => setQuitDate(e.target.value)}
          >
            {dates.map((d) => (
              <option key={d} value={d}>
                {dmy(d)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          {t("engage.quitWhy")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {v.reasons.map((r) => (
            <Chip
              key={r}
              on={reasons.includes(r)}
              onClick={() => setReasons(toggle(reasons, r))}
              tone="border-hue-lavender bg-hue-lavender-soft text-hue-lavender ring-2 ring-hue-lavender/20"
            >
              <HeartPulse className="size-3.5" aria-hidden />
              {t(k(`engage.quitR${r}`))}
            </Chip>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          className="uv-btn-primary h-11 px-5 text-base"
          disabled={!ready || busy}
          onClick={() =>
            onSave({
              products,
              perDay: Number(perDay),
              costPerDay: Number(cost),
              quitDate,
              reasons,
            })
          }
        >
          {t("engage.quitStart")}
        </button>
        {onCancel ? (
          <button
            type="button"
            className="uv-btn-secondary h-11 px-5 text-base"
            onClick={onCancel}
          >
            {t("engage.quitCancel")}
          </button>
        ) : null}
      </div>
    </section>
  );
}

function Stats({ v }: { v: QuitView }) {
  const t = useT();
  const p = v.progress!;
  const items: {
    icon: LucideIcon;
    tone: string;
    value: string;
    label: string;
  }[] = [
    {
      icon: CalendarCheck,
      tone: "bg-hue-mint-soft text-hue-mint",
      value: String(p.freeDays),
      label: t("engage.quitFreeDays"),
    },
    {
      icon: Wallet,
      tone: "bg-hue-amber-soft text-hue-amber",
      value: p.moneyLabel,
      label: t("engage.quitSaved"),
    },
    {
      icon: Ban,
      tone: "bg-hue-peach-soft text-hue-peach",
      value: String(p.notUsed),
      label: t("engage.quitNotUsed"),
    },
    {
      icon: Flame,
      tone: "bg-hue-sky-soft text-hue-sky",
      value: String(p.streak),
      label: t("engage.quitStreak", { count: p.streak }).replace(
        /[:：].*$/,
        "",
      ),
    },
  ];
  const pct =
    p.next != null && p.nextIn != null
      ? Math.round(((p.next - p.nextIn) / p.next) * 100)
      : 100;
  return (
    <section className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {items.map((x) => (
          <div
            key={x.label}
            className="uv-panel flex items-center gap-3 p-3 sm:p-4"
          >
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl",
                x.tone,
              )}
            >
              <x.icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xl font-semibold tabular-nums">{x.value}</p>
              <p className="text-xs text-muted-foreground">{x.label}</p>
            </div>
          </div>
        ))}
      </div>
      {p.started && p.next != null ? (
        <div className="uv-panel flex flex-col gap-2 p-3 sm:p-4">
          <div className="flex items-center gap-2 text-sm">
            <Sparkles className="size-4 text-hue-lavender" aria-hidden />
            <span>{t("engage.quitNext", { count: p.nextIn ?? 0 })}</span>
            <span className="ml-auto font-medium tabular-nums text-hue-lavender">
              {p.next}
            </span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <div
              className="h-full rounded-full bg-hue-lavender"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}

function TodayCard({
  v,
  tickDay,
  changing,
  busy,
  onChange,
  onTickYesterday,
  onCancel,
  onSave,
}: {
  v: QuitView;
  tickDay: string;
  changing: boolean;
  busy: boolean;
  onChange: () => void;
  onTickYesterday: () => void;
  onCancel: () => void;
  onSave: (body: {
    status: Status;
    cravings: number;
    triggers: string[];
    note: string;
  }) => void;
}) {
  const t = useT();
  const d = tickDay === v.today ? v.todayDay : null;
  const [status, setStatus] = useState<Status | null>(d?.status ?? null);
  const [cravings, setCravings] = useState(d?.cravings ?? 0);
  const [triggers, setTriggers] = useState<string[]>(d?.triggers ?? []);
  const [note, setNote] = useState(d?.note ?? "");

  if (v.todayDay && !changing) {
    const S = STATUS[v.todayDay.status];
    return (
      <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <Tile icon={S.icon} tone={S.tile} />
          <p className="flex-1 font-semibold">
            {v.todayDay.status === "free"
              ? t("engage.quitDoneFree")
              : v.todayDay.status === "slip"
                ? t("engage.quitDoneSlip")
                : t("engage.quitDoneUsed")}
          </p>
          <button
            type="button"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            onClick={onChange}
          >
            {t("engage.quitChange")}
          </button>
        </div>
        {v.yesterdayOpen ? <YesterdayPrompt onClick={onTickYesterday} /> : null}
      </section>
    );
  }
  const yesterday = tickDay !== v.today;
  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      aria-labelledby="quit-today"
    >
      <div className="flex items-center gap-3">
        <Tile icon={CalendarCheck} tone="bg-hue-teal-soft text-hue-teal" />
        <div className="min-w-0 flex-1">
          <h2 id="quit-today" className="text-lg font-semibold">
            {yesterday ? t("engage.quitTickYesterday") : t("engage.quitAsk")}
          </h2>
          <p className="text-sm text-muted-foreground">{dmy(tickDay)}</p>
        </div>
      </div>
      {!yesterday && v.yesterdayOpen ? (
        <YesterdayPrompt onClick={onTickYesterday} />
      ) : null}
      <div className="grid gap-2 sm:grid-cols-3">
        {(Object.keys(STATUS) as Status[]).map((s) => {
          const S = STATUS[s];
          const on = status === s;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => setStatus(s)}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-base font-medium transition-colors",
                on
                  ? S.on
                  : "border-border bg-background hover:border-primary/60",
              )}
            >
              <S.icon className="size-5" aria-hidden />
              {t(S.key)}
            </button>
          );
        })}
      </div>
      {status ? (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">
              {t("engage.quitCravings")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2, 3].map((c) => (
                <Chip
                  key={c}
                  on={cravings === c}
                  onClick={() => setCravings(c)}
                  tone={cn(
                    "border-transparent ring-2 ring-current/20",
                    CRAVE_TONE[c],
                  )}
                >
                  {t(k(`engage.quitC${c}`))}
                </Chip>
              ))}
            </div>
          </fieldset>
          {cravings > 0 || status !== "free" ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">
                {t("engage.quitTriggers")}
              </legend>
              <div className="flex flex-wrap gap-2">
                {v.triggers.map((x) => (
                  <Chip
                    key={x}
                    on={triggers.includes(x)}
                    onClick={() =>
                      setTriggers((l) =>
                        l.includes(x) ? l.filter((y) => y !== x) : [...l, x],
                      )
                    }
                    tone="border-hue-peach bg-hue-peach-soft text-hue-peach ring-2 ring-hue-peach/20"
                  >
                    {x === "tea" ? (
                      <Coffee className="size-3.5" aria-hidden />
                    ) : null}
                    {t(k(`engage.quitT${x}`))}
                  </Chip>
                ))}
              </div>
            </fieldset>
          ) : null}
          <input
            className="uv-input h-11 text-base"
            placeholder={t("engage.quitNote")}
            maxLength={300}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              className="uv-btn-primary h-11 px-5 text-base"
              disabled={busy}
              onClick={() => onSave({ status, cravings, triggers, note })}
            >
              {t("engage.quitSave")}
            </button>
            {changing ? (
              <button
                type="button"
                className="uv-btn-secondary h-11 px-5 text-base"
                onClick={onCancel}
              >
                {t("engage.quitCancel")}
              </button>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

function YesterdayPrompt({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-hue-sky-soft/60 px-3 py-2 text-sm text-hue-sky">
      <CalendarCheck className="size-4" aria-hidden />
      <span className="flex-1">{t("engage.quitAskYesterday")}</span>
      <button
        type="button"
        className="font-semibold underline-offset-4 hover:underline"
        onClick={onClick}
      >
        {t("engage.quitTickYesterday")}
      </button>
    </div>
  );
}

function CravingHelp({ v }: { v: QuitView }) {
  const t = useT();
  const [left, setLeft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  function start() {
    if (timer.current) clearInterval(timer.current);
    setLeft(120);
    timer.current = setInterval(() => {
      setLeft((s) => {
        if (s == null || s <= 1) {
          if (timer.current) clearInterval(timer.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }
  // 4 seconds in, 6 seconds out.
  const phaseIn = left != null && left > 0 && (120 - left) % 10 < 4;
  const tips: MessageKey[] = [
    "engage.quitD1",
    "engage.quitD2",
    "engage.quitD3",
    "engage.quitD4",
  ];
  const tipTone = [
    "bg-hue-sky-soft text-hue-sky",
    "bg-hue-mint-soft text-hue-mint",
    "bg-hue-teal-soft text-hue-teal",
    "bg-hue-lavender-soft text-hue-lavender",
  ];
  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      aria-labelledby="quit-help"
    >
      <div className="flex items-center gap-3">
        <Tile icon={Wind} tone="bg-hue-sky-soft text-hue-sky" />
        <div>
          <h2 id="quit-help" className="text-lg font-semibold">
            {t("engage.quitHelp")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("engage.quitHelpHint")}
          </p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="flex flex-col items-center gap-2">
          <div
            className={cn(
              "grid size-28 place-items-center rounded-full bg-hue-sky-soft text-hue-sky transition-transform ease-in-out motion-reduce:transition-none",
              left != null && left > 0
                ? phaseIn
                  ? "scale-110 duration-[4000ms]"
                  : "scale-90 duration-[6000ms]"
                : "",
            )}
            aria-live="polite"
          >
            <span className="px-2 text-center text-sm font-semibold">
              {left == null
                ? "2:00"
                : left === 0
                  ? "✓"
                  : phaseIn
                    ? t("engage.quitBreatheIn")
                    : t("engage.quitBreatheOut")}
            </span>
          </div>
          {left != null && left > 0 ? (
            <span className="text-xs tabular-nums text-muted-foreground">
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </span>
          ) : null}
          <button
            type="button"
            className="uv-btn-secondary h-10 px-4 text-sm"
            onClick={start}
          >
            {t("engage.quitBreathe")}
          </button>
          {left === 0 ? (
            <p className="max-w-56 text-center text-sm text-hue-mint">
              {t("engage.quitBreatheDone")}
            </p>
          ) : null}
        </div>
        <ul className="flex flex-col gap-2">
          {tips.map((key, i) => (
            <li key={key} className="flex items-center gap-3 text-sm">
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold",
                  tipTone[i],
                )}
              >
                D
              </span>
              {t(key)}
            </li>
          ))}
        </ul>
      </div>
      <a
        href={`tel:${v.quitline.tel}`}
        className="flex items-center gap-3 rounded-xl bg-hue-mint-soft/70 px-4 py-3 text-hue-mint transition-colors hover:bg-hue-mint-soft"
      >
        <PhoneCall className="size-5 shrink-0" aria-hidden />
        <span className="flex-1 text-sm font-medium">
          {t("engage.quitLine", { number: v.quitline.number })}
        </span>
        <span className="text-sm font-semibold">{t("engage.quitCall")}</span>
      </a>
    </section>
  );
}

function Last14({ v }: { v: QuitView }) {
  const t = useT();
  const dot: Record<string, string> = {
    free: "bg-hue-mint",
    slip: "bg-hue-amber",
    used: "bg-hue-rose",
    blank: "bg-hue-mint/30",
    open: "border border-dashed border-border bg-transparent",
    before: "bg-muted",
  };
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <h2 className="text-lg font-semibold">{t("engage.quitLast14")}</h2>
      <div className="grid grid-cols-7 gap-2 sm:grid-cols-14">
        {v.last14!.map((d) => (
          <div
            key={d.day}
            className="flex flex-col items-center gap-1"
            title={d.label}
          >
            <span className={cn("size-7 rounded-full", dot[d.state])} />
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {d.label.slice(0, 5)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {(["free", "slip", "used"] as Status[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-full", STATUS[s].dot)} />
            {t(STATUS[s].key)}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-hue-mint/30" />
          {t("engage.quitLegendBlank")}
        </span>
      </div>
      {v.topTriggers!.length ? (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <p className="text-sm font-medium">{t("engage.quitTop")}</p>
          <div className="flex flex-wrap gap-2">
            {v.topTriggers!.map((x) => (
              <span
                key={x.key}
                className="inline-flex items-center gap-1.5 rounded-full bg-hue-peach-soft px-3 py-1 text-sm text-hue-peach"
              >
                {t(k(`engage.quitT${x.key}`))}
                <span className="font-semibold tabular-nums">{x.count}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Timeline({ v, hi }: { v: QuitView; hi: boolean }) {
  const t = useT();
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <Tile icon={HeartPulse} tone="bg-hue-rose-soft text-hue-rose" />
        <h2 className="text-lg font-semibold">{t("engage.quitBody")}</h2>
      </div>
      <ol className="flex flex-col gap-2">
        {v.timeline!.map((x) => (
          <li
            key={x.key}
            className={cn(
              "flex items-start gap-3 rounded-xl px-3 py-2",
              x.reached ? "bg-hue-mint-soft/50" : "bg-muted/40",
            )}
          >
            <span
              className={cn(
                "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full",
                x.reached
                  ? "bg-hue-mint text-white"
                  : "bg-background text-muted-foreground",
              )}
            >
              {x.reached ? (
                <CheckCircle2 className="size-4" aria-hidden />
              ) : (
                <HeartPulse className="size-4" aria-hidden />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{hi ? x.textHi : x.text}</p>
              <p className="text-xs text-muted-foreground">
                {hi ? x.whenHi : x.when} · {x.dateLabel}
              </p>
            </div>
            {x.reached ? (
              <span className="rounded-full bg-hue-mint-soft px-2 py-0.5 text-xs font-medium text-hue-mint">
                {t("engage.quitReached")}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

function FamilyCard({
  v,
  busy,
  onChange,
}: {
  v: QuitView;
  busy: boolean;
  onChange: (body: { familyNotes?: boolean; slipAlerts?: boolean }) => void;
}) {
  const t = useT();
  const plan = v.plan!;
  const [notes, setNotes] = useState(plan.familyNotes);
  const [slips, setSlips] = useState(plan.slipAlerts);
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <Tile icon={Users} tone="bg-hue-lavender-soft text-hue-lavender" />
        <h2 className="text-lg font-semibold">{t("engage.quitFamily")}</h2>
      </div>
      {v.helpers.length ? (
        <>
          <ul className="flex flex-wrap gap-2">
            {v.helpers.map((h) => (
              <li
                key={h.name + h.relation}
                className="rounded-full bg-hue-lavender-soft px-3 py-1 text-sm text-hue-lavender"
              >
                {h.name}
                {h.relation ? ` · ${h.relation}` : ""}
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-5 accent-[var(--color-hue-lavender)]"
              checked={notes}
              disabled={busy}
              onChange={(e) => {
                setNotes(e.target.checked);
                onChange({ familyNotes: e.target.checked });
              }}
            />
            {t("engage.quitFamilyNotes")}
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-5 accent-[var(--color-hue-lavender)]"
              checked={slips}
              disabled={busy}
              onChange={(e) => {
                setSlips(e.target.checked);
                onChange({ slipAlerts: e.target.checked });
              }}
            />
            {t("engage.quitSlipAlerts")}
          </label>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("engage.quitNoHelpers")}
        </p>
      )}
    </section>
  );
}

function RestartBox({
  v,
  busy,
  onSave,
}: {
  v: QuitView;
  busy: boolean;
  onSave: (quitDate: string) => void;
}) {
  const t = useT();
  const dates = Array.from({ length: 15 }, (_, i) => addDays(v.today, i));
  const [d, setD] = useState(dates[1]!);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <label className="flex flex-1 flex-col gap-1 text-sm">
        <span className="text-muted-foreground">{t("engage.quitRestart")}</span>
        <select
          className="uv-input h-11 text-base"
          value={d}
          onChange={(e) => setD(e.target.value)}
        >
          {dates.map((x) => (
            <option key={x} value={x}>
              {dmy(x)}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="uv-btn-primary h-11 px-5 text-base"
        disabled={busy}
        onClick={() => onSave(d)}
      >
        {t("engage.quitRestartSave")}
      </button>
    </div>
  );
}
