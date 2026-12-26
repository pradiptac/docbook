"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  CloudFog,
  Flame,
  Gauge,
  HeartPulse,
  Moon,
  PawPrint,
  PhoneCall,
  Pill,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Thermometer,
  Users,
  Wind,
  Activity,
  Flower2,
  Minus,
  Plus,
  Printer,
  ShieldPlus,
  Gift,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { BreatheView } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

type Zone = "green" | "amber" | "red";
type Feel = BreatheView["feels"][number];
type Trigger = BreatheView["triggers"][number];

const k = (s: string) => s as MessageKey;

/** yyyy-mm-dd `n` days from `day`. */
function addDays(day: string, n: number) {
  const t = new Date(`${day}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export const ZONE: Record<
  Zone,
  { key: MessageKey; icon: LucideIcon; tile: string; ring: string; dot: string }
> = {
  green: {
    key: "engage.breatheZgreen",
    icon: CheckCircle2,
    tile: "bg-hue-mint-soft text-hue-mint",
    ring: "border-hue-mint/40",
    dot: "bg-hue-mint",
  },
  amber: {
    key: "engage.breatheZamber",
    icon: AlertTriangle,
    tile: "bg-hue-amber-soft text-hue-amber",
    ring: "border-hue-amber/40",
    dot: "bg-hue-amber",
  },
  red: {
    key: "engage.breatheZred",
    icon: PhoneCall,
    tile: "bg-hue-rose-soft text-hue-rose",
    ring: "border-hue-rose/40",
    dot: "bg-hue-rose",
  },
};

const FEEL: Record<Feel, { icon: LucideIcon; on: string }> = {
  fine: {
    icon: Wind,
    on: "border-hue-mint bg-hue-mint-soft text-hue-mint ring-2 ring-hue-mint/30",
  },
  tight: {
    icon: Activity,
    on: "border-hue-amber bg-hue-amber-soft text-hue-amber ring-2 ring-hue-amber/30",
  },
  bad: {
    icon: Thermometer,
    on: "border-hue-peach bg-hue-peach-soft text-hue-peach ring-2 ring-hue-peach/30",
  },
};

const TRIGGER: Record<Trigger, { icon: LucideIcon; tone: string }> = {
  dust: { icon: CloudFog, tone: "bg-hue-amber-soft text-hue-amber" },
  smoke: { icon: Flame, tone: "bg-hue-peach-soft text-hue-peach" },
  cold: { icon: Snowflake, tone: "bg-hue-sky-soft text-hue-sky" },
  exercise: { icon: Activity, tone: "bg-hue-mint-soft text-hue-mint" },
  pollen: { icon: Flower2, tone: "bg-hue-rose-soft text-hue-rose" },
  cold_virus: {
    icon: Thermometer,
    tone: "bg-hue-lavender-soft text-hue-lavender",
  },
  smells: { icon: Sparkles, tone: "bg-hue-peach-soft text-hue-peach" },
  pets: { icon: PawPrint, tone: "bg-hue-teal-soft text-hue-teal" },
};

const LEVEL_TONE = {
  well: "bg-hue-mint-soft text-hue-mint",
  partly: "bg-hue-amber-soft text-hue-amber",
  poor: "bg-hue-rose-soft text-hue-rose",
} as const;

/** Plan O1: the breathing companion for asthma and COPD. */
export function BreathePanel({ initial }: { initial: BreatheView }) {
  const t = useT();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  async function send(key: string, body: unknown) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch("/api/v1/me/breathe", {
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
      setV(j as BreatheView);
      return j as BreatheView;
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

      {!plan || editing || plan.status === "ended" ? (
        <>
          {plan?.status === "ended" && !editing ? (
            <section className="uv-panel flex items-center gap-3 p-4 sm:p-5">
              <Tile icon={Wind} tone="bg-muted text-muted-foreground" />
              <p className="flex-1 font-semibold">{t("engage.breatheEnded")}</p>
              <button
                type="button"
                className="uv-btn-primary h-10 px-4 text-sm"
                onClick={() => setEditing(true)}
              >
                {t("engage.breatheRestart")}
              </button>
            </section>
          ) : (
            <SetupForm
              v={v}
              busy={busy === "setup"}
              onCancel={plan ? () => setEditing(false) : undefined}
              onSave={async (body) => {
                const r = await send("setup", { action: "setup", ...body });
                if (r) setEditing(false);
              }}
            />
          )}
        </>
      ) : (
        <>
          <TodayCard
            v={v}
            busy={busy === "day"}
            onSave={(body) => send("day", { action: "day", ...body })}
          />
          <ActionPlan v={v} />
          <WeekCard v={v} />
          <Last14 v={v} />
          <ControlCard
            v={v}
            busy={busy === "control"}
            onSave={(answers) =>
              send("control", { action: "control", answers })
            }
          />
          <TechniqueCard
            v={v}
            busy={busy === "technique"}
            onSave={(type, done) =>
              send("technique", { action: "technique", type, done })
            }
          />
          <FamilyCard
            v={v}
            busy={busy === "settings"}
            onChange={(redAlerts) =>
              void send("settings", { action: "settings", redAlerts })
            }
          />
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Gift className="size-4 shrink-0 text-hue-amber" aria-hidden />
            {t("engage.breathePointsHint")}
          </p>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-4 shrink-0" aria-hidden />
            {t("engage.breatheNotAdvice")}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="uv-btn-secondary h-10 px-4 text-sm"
              onClick={() => setEditing(true)}
            >
              {t("engage.breatheEdit")}
            </button>
            <button
              type="button"
              className="h-10 px-3 text-sm text-muted-foreground underline-offset-4 hover:underline"
              disabled={busy === "end"}
              onClick={() => void send("end", { action: "end" })}
            >
              {t("engage.breatheStop")}
            </button>
          </div>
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

function toggle<T>(list: T[], x: T) {
  return list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
}

function Head({
  icon,
  tone,
  title,
  hint,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <Tile icon={icon} tone={tone} />
      <div className="min-w-0">
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

type SetupBody = {
  condition: string;
  reliever: string;
  preventer: string;
  preventerDose: string;
  inhalers: string[];
  bestPeakFlow: number | null;
  triggers: string[];
  amberNote: string;
  redNote: string;
  doctorPhone: string;
};

function SetupForm({
  v,
  busy,
  onSave,
  onCancel,
}: {
  v: BreatheView;
  busy: boolean;
  onSave: (body: SetupBody) => void;
  onCancel?: () => void;
}) {
  const t = useT();
  const p = v.plan;
  const [condition, setCondition] = useState<string>(p?.condition ?? "");
  const [reliever, setReliever] = useState(p?.reliever ?? "");
  const [preventer, setPreventer] = useState(p?.preventer ?? "");
  const [dose, setDose] = useState(p?.preventerDose ?? "");
  const [inhalers, setInhalers] = useState<string[]>(p?.inhalers ?? []);
  const [best, setBest] = useState(
    p?.bestPeakFlow ? String(p.bestPeakFlow) : "",
  );
  const [triggers, setTriggers] = useState<string[]>(p?.triggers ?? []);
  const [amber, setAmber] = useState(p?.amberNote ?? "");
  const [red, setRed] = useState(p?.redNote ?? "");
  const [phone, setPhone] = useState(p?.doctorPhone ?? "");
  const ready = condition && reliever.trim() && inhalers.length;
  return (
    <section
      className="uv-panel flex flex-col gap-5 p-4 sm:p-5"
      aria-labelledby="breathe-setup"
    >
      <div className="flex items-center gap-3">
        <Tile icon={ClipboardCheck} tone="bg-hue-sky-soft text-hue-sky" />
        <div>
          <h2 id="breathe-setup" className="text-lg font-semibold">
            {t("engage.breatheSetup")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("engage.breatheSetupHint")}
          </p>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          {t("engage.breatheCondition")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {v.conditions.map((c) => (
            <Chip key={c} on={condition === c} onClick={() => setCondition(c)}>
              <Wind className="size-4" aria-hidden />
              {t(k(`engage.breatheC${c}`))}
            </Chip>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("engage.breatheReliever")}
        <input
          className="uv-input h-11 text-base"
          maxLength={80}
          value={reliever}
          onChange={(e) => setReliever(e.target.value)}
        />
      </label>
      <div className="-mt-3 flex flex-wrap gap-2">
        {v.relievers.map((r) => (
          <Chip
            key={r}
            on={reliever === r}
            tone="border-hue-sky bg-hue-sky-soft text-hue-sky"
            onClick={() => setReliever(r)}
          >
            {r}
          </Chip>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("engage.breathePreventer")}
          <input
            className="uv-input h-11 text-base"
            maxLength={80}
            list="breathe-preventers"
            value={preventer}
            onChange={(e) => setPreventer(e.target.value)}
          />
          <datalist id="breathe-preventers">
            {v.preventers.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("engage.breatheDose")}
          <input
            className="uv-input h-11 text-base"
            maxLength={80}
            value={dose}
            onChange={(e) => setDose(e.target.value)}
          />
        </label>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          {t("engage.breatheInhaler")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {v.inhalers.map((i) => (
            <Chip
              key={i}
              on={inhalers.includes(i)}
              tone="border-hue-lavender bg-hue-lavender-soft text-hue-lavender"
              onClick={() => setInhalers((l) => toggle(l, i))}
            >
              <Pill className="size-4" aria-hidden />
              {t(k(`engage.breatheI${i}`))}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("engage.breatheBest")}
          <input
            className="uv-input h-11 text-base"
            inputMode="numeric"
            type="number"
            min={50}
            max={900}
            value={best}
            onChange={(e) => setBest(e.target.value)}
          />
          <span className="text-xs font-normal text-muted-foreground">
            {t("engage.breatheBestHint")}
          </span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("engage.breatheDoctorPhone")}
          <input
            className="uv-input h-11 text-base"
            inputMode="tel"
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">
          {t("engage.breatheKnown")}
        </legend>
        <TriggerChips
          all={v.triggers}
          on={triggers}
          onToggle={(x) => setTriggers((l) => toggle(l, x))}
        />
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("engage.breatheAmberNote")}
          <textarea
            className="uv-input min-h-20 py-2 text-base"
            maxLength={300}
            value={amber}
            onChange={(e) => setAmber(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("engage.breatheRedNote")}
          <textarea
            className="uv-input min-h-20 py-2 text-base"
            maxLength={300}
            value={red}
            onChange={(e) => setRed(e.target.value)}
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="uv-btn-primary h-11 px-5"
          disabled={!ready || busy}
          onClick={() =>
            onSave({
              condition,
              reliever: reliever.trim(),
              preventer: preventer.trim(),
              preventerDose: dose.trim(),
              inhalers,
              bestPeakFlow: best ? Number(best) : null,
              triggers,
              amberNote: amber.trim(),
              redNote: red.trim(),
              doctorPhone: phone.trim(),
            })
          }
        >
          {t("engage.breatheSave")}
        </button>
        {onCancel ? (
          <button
            type="button"
            className="uv-btn-secondary h-11 px-5"
            onClick={onCancel}
          >
            {t("common.cancel")}
          </button>
        ) : null}
      </div>
    </section>
  );
}

function TriggerChips({
  all,
  on,
  onToggle,
}: {
  all: readonly Trigger[];
  on: string[];
  onToggle: (x: Trigger) => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-2">
      {all.map((x) => {
        const T = TRIGGER[x];
        return (
          <Chip
            key={x}
            on={on.includes(x)}
            tone={cn("border-transparent ring-2 ring-current/20", T.tone)}
            onClick={() => onToggle(x)}
          >
            <T.icon className="size-4" aria-hidden />
            {t(k(`engage.breatheT${x}`))}
          </Chip>
        );
      })}
    </div>
  );
}

function ZoneSteps({ v, zone }: { v: BreatheView; zone: Zone }) {
  const { locale } = useLocale();
  const hi = locale === "hi";
  const z = v.zoneText[zone];
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {(hi ? z.stepsHi : z.steps).map((s) => (
        <li key={s} className="flex gap-2">
          <span
            className={cn(
              "mt-1.5 size-2 shrink-0 rounded-full",
              ZONE[zone].dot,
            )}
            aria-hidden
          />
          {s}
        </li>
      ))}
    </ul>
  );
}

function CallButtons({ v, zone }: { v: BreatheView; zone: Zone }) {
  const t = useT();
  const phone = v.plan?.doctorPhone;
  return (
    <div className="flex flex-wrap gap-2">
      {zone === "red" ? (
        <a
          href={`tel:${v.emergency.tel}`}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-hue-rose px-4 text-sm font-semibold text-white"
        >
          <PhoneCall className="size-4" aria-hidden />
          {t("engage.breatheCall108")}
        </a>
      ) : null}
      {phone && zone !== "green" ? (
        <a
          href={`tel:${phone.replace(/[^\d+]/g, "")}`}
          className="uv-btn-secondary inline-flex h-10 items-center gap-2 px-4 text-sm"
        >
          <PhoneCall className="size-4" aria-hidden />
          {t("engage.breatheCallDoctor")}
        </a>
      ) : null}
    </div>
  );
}

type DayBody = {
  day: string;
  feel: Feel;
  relieverPuffs: number;
  nightWaking: boolean;
  peakFlow: number | null;
  redFlags: string[];
  triggers: string[];
  note: string;
};

function TodayCard({
  v,
  busy,
  onSave,
}: {
  v: BreatheView;
  busy: boolean;
  onSave: (body: DayBody) => Promise<BreatheView | null>;
}) {
  const t = useT();
  const [open, setOpen] = useState(!v.todayDay);
  const [day, setDay] = useState(v.today);
  const d = day === v.today ? v.todayDay : null;
  const [feel, setFeel] = useState<Feel | null>(d?.feel ?? null);
  const [puffs, setPuffs] = useState(d?.relieverPuffs ?? 0);
  const [night, setNight] = useState(d?.nightWaking ?? false);
  const [peak, setPeak] = useState(d?.peakFlow ? String(d.peakFlow) : "");
  const [flags, setFlags] = useState<string[]>(d?.redFlags ?? []);
  const [triggers, setTriggers] = useState<string[]>(d?.triggers ?? []);
  const [note, setNote] = useState(d?.note ?? "");

  function startFor(target: string) {
    const src = target === v.today ? v.todayDay : null;
    setDay(target);
    setFeel(src?.feel ?? null);
    setPuffs(src?.relieverPuffs ?? 0);
    setNight(src?.nightWaking ?? false);
    setPeak(src?.peakFlow ? String(src.peakFlow) : "");
    setFlags(src?.redFlags ?? []);
    setTriggers(src?.triggers ?? []);
    setNote(src?.note ?? "");
    setOpen(true);
  }

  if (!open && v.todayDay) {
    const z = v.todayDay.zone;
    const Z = ZONE[z];
    return (
      <section
        className={cn(
          "uv-panel flex flex-col gap-3 border-2 p-4 sm:p-5",
          Z.ring,
        )}
      >
        <div className="flex items-center gap-3">
          <Tile icon={Z.icon} tone={Z.tile} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">{t(Z.key)}</p>
            <p className="font-semibold">
              {t(
                z === "green"
                  ? "engage.breatheDoneGreen"
                  : z === "amber"
                    ? "engage.breatheDoneAmber"
                    : "engage.breatheDoneRed",
              )}
            </p>
          </div>
          <button
            type="button"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => startFor(v.today)}
          >
            {t("engage.breatheChange")}
          </button>
        </div>
        {z !== "green" ? <ZoneSteps v={v} zone={z} /> : null}
        {z !== "green" ? <CallButtons v={v} zone={z} /> : null}
        {v.yesterdayOpen ? (
          <YesterdayLink onClick={() => startFor(addDays(v.today, -1))} />
        ) : null}
      </section>
    );
  }

  return (
    <section
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
      aria-labelledby="breathe-today"
    >
      <div className="flex items-center gap-3">
        <Tile icon={Wind} tone="bg-hue-sky-soft text-hue-sky" />
        <div className="min-w-0">
          <h2 id="breathe-today" className="text-lg font-semibold">
            {t("engage.breatheToday")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {day === v.today ? v.todayLabel : t("engage.breatheForYesterday")}
          </p>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        {v.feels.map((f) => {
          const F = FEEL[f];
          const on = feel === f;
          return (
            <button
              key={f}
              type="button"
              aria-pressed={on}
              onClick={() => setFeel(f)}
              className={cn(
                "flex items-center gap-3 rounded-2xl border p-3 text-left text-sm transition-colors",
                on
                  ? cn("font-semibold", F.on)
                  : "border-border bg-background hover:border-primary/60",
              )}
            >
              <F.icon className="size-5 shrink-0" aria-hidden />
              {t(k(`engage.breatheF${f}`))}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          {t("engage.breathePuffs")}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="−"
              className="grid size-10 place-items-center rounded-full border border-border"
              onClick={() => setPuffs((n) => Math.max(0, n - 1))}
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <span className="w-8 text-center text-xl font-semibold tabular-nums">
              {puffs}
            </span>
            <button
              type="button"
              aria-label="+"
              className="grid size-10 place-items-center rounded-full border border-border"
              onClick={() => setPuffs((n) => Math.min(40, n + 1))}
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t("engage.breathePeak")}
          <input
            className="uv-input h-11 text-base"
            inputMode="numeric"
            type="number"
            min={50}
            max={900}
            value={peak}
            onChange={(e) => setPeak(e.target.value)}
          />
        </label>
      </div>

      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-5 accent-[var(--color-hue-lavender)]"
          checked={night}
          onChange={(e) => setNight(e.target.checked)}
        />
        <Moon className="size-4 text-hue-lavender" aria-hidden />
        {t("engage.breatheNight")}
      </label>

      <fieldset className="flex flex-col gap-2 rounded-2xl bg-hue-rose-soft/50 p-3">
        <legend className="sr-only">{t("engage.breatheFlags")}</legend>
        <p className="flex items-center gap-2 text-sm font-medium text-hue-rose">
          <AlertTriangle className="size-4" aria-hidden />
          {t("engage.breatheFlags")}
        </p>
        <div className="flex flex-wrap gap-2">
          {v.redFlags.map((f) => (
            <Chip
              key={f}
              on={flags.includes(f)}
              tone="border-hue-rose bg-hue-rose-soft text-hue-rose ring-2 ring-hue-rose/30"
              onClick={() => setFlags((l) => toggle(l, f))}
            >
              {t(k(`engage.breatheR${f}`))}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{t("engage.breatheWhat")}</p>
        <TriggerChips
          all={v.triggers}
          on={triggers}
          onToggle={(x) => setTriggers((l) => toggle(l, x))}
        />
      </div>

      <input
        className="uv-input h-11 text-base"
        placeholder={t("engage.breatheNote")}
        maxLength={300}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="uv-btn-primary h-11 px-5"
          disabled={!feel || busy}
          onClick={async () => {
            const r = await onSave({
              day,
              feel: feel!,
              relieverPuffs: puffs,
              nightWaking: night,
              peakFlow: peak ? Number(peak) : null,
              redFlags: flags,
              triggers,
              note: note.trim(),
            });
            if (r) {
              setDay(r.today);
              setOpen(!r.todayDay);
            }
          }}
        >
          {t("common.save")}
        </button>
        {v.todayDay || day !== v.today ? (
          <button
            type="button"
            className="uv-btn-secondary h-11 px-5"
            onClick={() => {
              setDay(v.today);
              setOpen(!v.todayDay);
            }}
          >
            {t("common.cancel")}
          </button>
        ) : null}
      </div>
      {v.yesterdayOpen && day === v.today ? (
        <YesterdayLink onClick={() => startFor(addDays(v.today, -1))} />
      ) : null}
    </section>
  );
}

function YesterdayLink({ onClick }: { onClick: () => void }) {
  const t = useT();
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      {t("engage.breatheYesterday")}
      <button
        type="button"
        className="font-medium text-primary underline-offset-4 hover:underline"
        onClick={onClick}
      >
        {t("engage.breatheYesterdayAdd")}
      </button>
    </p>
  );
}

function ActionPlan({ v }: { v: BreatheView }) {
  const t = useT();
  const { locale } = useLocale();
  const hi = locale === "hi";
  const plan = v.plan!;
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <Head
        icon={ClipboardCheck}
        tone="bg-hue-teal-soft text-hue-teal"
        title={t("engage.breathePlanTitle")}
        hint={[plan.reliever, plan.preventer].filter(Boolean).join(" · ")}
      />
      <div className="grid gap-3 lg:grid-cols-3">
        {(["green", "amber", "red"] as const).map((z) => {
          const Z = ZONE[z];
          const note =
            z === "amber" ? plan.amberNote : z === "red" ? plan.redNote : null;
          return (
            <div
              key={z}
              className={cn(
                "flex flex-col gap-2 rounded-2xl border-2 p-3",
                Z.ring,
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-xl",
                    Z.tile,
                  )}
                >
                  <Z.icon className="size-4" aria-hidden />
                </span>
                <p className="font-semibold">{t(Z.key)}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                {hi ? v.zoneText[z].meansHi : v.zoneText[z].means}
              </p>
              {z === "green" && plan.preventerDose ? (
                <p className="flex items-center gap-2 text-sm">
                  <Pill className="size-4 text-hue-mint" aria-hidden />
                  {plan.preventerDose}
                </p>
              ) : null}
              {plan.peakZones ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Gauge className="size-3.5" aria-hidden />
                  {z === "green"
                    ? `≥ ${plan.peakZones.amber}`
                    : z === "amber"
                      ? `${plan.peakZones.red}–${plan.peakZones.amber - 1}`
                      : `< ${plan.peakZones.red}`}{" "}
                  L/min
                </p>
              ) : null}
              <ZoneSteps v={v} zone={z} />
              {note ? (
                <p className="rounded-xl bg-muted/60 p-2 text-sm">
                  <span className="font-medium">
                    {t("engage.breatheDoctorSays")}:
                  </span>{" "}
                  {note}
                </p>
              ) : null}
              {z !== "green" ? <CallButtons v={v} zone={z} /> : null}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-3 text-sm">
        <Link
          href="/patient/breathe/card"
          className="inline-flex items-center gap-2 font-medium text-hue-teal underline-offset-4 hover:underline"
        >
          <Printer className="size-4" aria-hidden />
          {t("engage.breatheCardLink")}
        </Link>
        <Link
          href="/patient/emergency"
          className="inline-flex items-center gap-2 text-muted-foreground underline-offset-4 hover:underline"
        >
          <ShieldPlus className="size-4 text-hue-rose" aria-hidden />
          {t("engage.breatheEmergencyHint")}
        </Link>
      </div>
    </section>
  );
}

function WeekCard({ v }: { v: BreatheView }) {
  const t = useT();
  const w = v.week!;
  const stats: {
    label: MessageKey;
    value: number;
    icon: LucideIcon;
    tone: string;
  }[] = [
    {
      label: "engage.breatheWeekGreen",
      value: w.green,
      icon: CheckCircle2,
      tone: "bg-hue-mint-soft text-hue-mint",
    },
    {
      label: "engage.breatheWeekReliever",
      value: w.relieverDays,
      icon: Pill,
      tone: "bg-hue-sky-soft text-hue-sky",
    },
    {
      label: "engage.breatheWeekPuffs",
      value: w.relieverPuffs,
      icon: Wind,
      tone: "bg-hue-teal-soft text-hue-teal",
    },
    {
      label: "engage.breatheWeekNights",
      value: w.nights,
      icon: Moon,
      tone: "bg-hue-lavender-soft text-hue-lavender",
    },
  ];
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <h2 className="text-lg font-semibold">{t("engage.breatheWeek")}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="flex items-center gap-3 rounded-2xl bg-muted/40 p-3"
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-xl",
                s.tone,
              )}
            >
              <s.icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xl font-semibold tabular-nums">{s.value}</p>
              <p className="text-xs text-muted-foreground">{t(s.label)}</p>
            </div>
          </div>
        ))}
      </div>
      {v.reviewHint ? (
        <p className="flex items-start gap-2 rounded-xl bg-hue-amber-soft p-3 text-sm text-hue-amber">
          <HeartPulse className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("engage.breatheReview", { count: w.relieverDays })}
        </p>
      ) : null}
    </section>
  );
}

function Last14({ v }: { v: BreatheView }) {
  const t = useT();
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <h2 className="text-lg font-semibold">{t("engage.breatheLast14")}</h2>
      <ol className="grid grid-cols-7 gap-2 sm:grid-cols-14">
        {v.last14.map((d) => (
          <li key={d.day} className="flex flex-col items-center gap-1">
            <span
              title={d.label}
              className={cn(
                "grid size-8 place-items-center rounded-full text-xs font-semibold tabular-nums",
                d.state === "green" || d.state === "amber" || d.state === "red"
                  ? cn(ZONE[d.state].dot, "text-white")
                  : d.state === "open"
                    ? "border-2 border-dashed border-primary/50"
                    : "bg-muted",
              )}
            >
              {d.puffs ? d.puffs : ""}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {d.label.slice(0, 5)}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {(["green", "amber", "red"] as const).map((z) => (
          <span key={z} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-full", ZONE[z].dot)} />
            {t(ZONE[z].key)}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-muted" />
          {t("engage.breatheNotNoted")}
        </span>
      </div>
      {v.topTriggers.length ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">
            {t("engage.breatheTopTriggers")}:
          </span>
          {v.topTriggers.map((x) => {
            const T = TRIGGER[x.key];
            return (
              <span
                key={x.key}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium",
                  T.tone,
                )}
              >
                <T.icon className="size-3.5" aria-hidden />
                {t(k(`engage.breatheT${x.key}`))} · {x.count}
              </span>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

function ControlCard({
  v,
  busy,
  onSave,
}: {
  v: BreatheView;
  busy: boolean;
  onSave: (answers: Record<string, boolean>) => Promise<BreatheView | null>;
}) {
  const t = useT();
  const [open, setOpen] = useState(v.controlDue);
  const [ans, setAns] = useState<Record<string, boolean>>(
    v.control?.answers ?? {},
  );
  const c = v.control;
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <Head
        icon={Gauge}
        tone="bg-hue-lavender-soft text-hue-lavender"
        title={t("engage.breatheControl")}
        hint={open ? t("engage.breatheControlHint") : undefined}
      />
      {!open && c ? (
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-semibold",
              LEVEL_TONE[c.level],
            )}
          >
            {t(k(`engage.breatheL${c.level}`))}
          </span>
          <p className="text-sm text-muted-foreground">
            {t(k(`engage.breatheL${c.level}Hint`))}
          </p>
          <button
            type="button"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => setOpen(true)}
          >
            {t("engage.breatheControlAgain")}
          </button>
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {v.controlQs.map((q) => (
              <li
                key={q}
                className="flex flex-col gap-2 rounded-2xl bg-muted/40 p-3 sm:flex-row sm:items-center"
              >
                <p className="flex-1 text-sm">{t(k(`engage.breatheQ${q}`))}</p>
                <div className="flex gap-2">
                  <Chip
                    on={ans[q] === true}
                    tone="border-hue-amber bg-hue-amber-soft text-hue-amber"
                    onClick={() => setAns((a) => ({ ...a, [q]: true }))}
                  >
                    {t("engage.breatheYes")}
                  </Chip>
                  <Chip
                    on={ans[q] === false}
                    tone="border-hue-mint bg-hue-mint-soft text-hue-mint"
                    onClick={() => setAns((a) => ({ ...a, [q]: false }))}
                  >
                    {t("engage.breatheNo")}
                  </Chip>
                </div>
              </li>
            ))}
          </ul>
          <div>
            <button
              type="button"
              className="uv-btn-primary h-11 px-5"
              disabled={
                busy || v.controlQs.some((q) => typeof ans[q] !== "boolean")
              }
              onClick={async () => {
                const r = await onSave(ans);
                if (r) setOpen(false);
              }}
            >
              {t("engage.breatheControlSave")}
            </button>
          </div>
        </>
      )}
      {v.controls.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {v.controls.slice(1).map((x) => (
            <span
              key={x.month}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs",
                LEVEL_TONE[x.level],
              )}
            >
              {x.month.split("-").reverse().join("/")} ·{" "}
              {t(k(`engage.breatheL${x.level}`))}
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function TechniqueCard({
  v,
  busy,
  onSave,
}: {
  v: BreatheView;
  busy: boolean;
  onSave: (type: string, done: string[]) => Promise<BreatheView | null>;
}) {
  const t = useT();
  const { locale } = useLocale();
  const hi = locale === "hi";
  const tq = v.technique!;
  const [type, setType] = useState<string>(tq.lastType ?? tq.types[0] ?? "");
  const [done, setDone] = useState<string[]>([]);
  if (!tq.types.length) return null;
  const guide = tq.guides.find((g) => g.type === type) ?? tq.guides[0];
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <Head
        icon={Pill}
        tone="bg-hue-sky-soft text-hue-sky"
        title={t("engage.breatheTechnique")}
        hint={t("engage.breatheTechniqueHint")}
      />
      {tq.lastLabel ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">
            {t("engage.breatheTechniqueLast", { date: tq.lastLabel })}
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-xs font-medium",
              tq.lastMissed.length
                ? "bg-hue-amber-soft text-hue-amber"
                : "bg-hue-mint-soft text-hue-mint",
            )}
          >
            {tq.lastMissed.length
              ? t("engage.breatheTechniqueMissed", {
                  count: tq.lastMissed.length,
                })
              : t("engage.breatheTechniqueAll")}
          </span>
        </p>
      ) : null}
      {tq.due ? (
        <p className="w-fit rounded-full bg-hue-sky-soft px-3 py-1 text-sm font-medium text-hue-sky">
          {t("engage.breatheTechniqueDue")}
        </p>
      ) : null}
      {tq.types.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {tq.types.map((x) => (
            <Chip
              key={x}
              on={type === x}
              onClick={() => {
                setType(x);
                setDone([]);
              }}
            >
              {t(k(`engage.breatheI${x}`))}
            </Chip>
          ))}
        </div>
      ) : null}
      <ol className="flex flex-col gap-2">
        {guide.steps.map((s, i) => {
          const on = done.includes(s.key);
          const missed =
            tq.lastType === guide.type && tq.lastMissed.includes(s.key);
          return (
            <li key={s.key}>
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition-colors",
                  on
                    ? "border-hue-mint bg-hue-mint-soft"
                    : missed
                      ? "border-hue-amber/50"
                      : "border-border",
                )}
              >
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 accent-[var(--color-hue-mint)]"
                  checked={on}
                  onChange={() => setDone((l) => toggle(l, s.key))}
                />
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-hue-sky-soft text-xs font-semibold text-hue-sky">
                  {i + 1}
                </span>
                <span>{hi ? s.textHi : s.text}</span>
              </label>
            </li>
          );
        })}
      </ol>
      <div>
        <button
          type="button"
          className="uv-btn-primary h-11 px-5"
          disabled={busy}
          onClick={async () => {
            const r = await onSave(guide.type, done);
            if (r) setDone([]);
          }}
        >
          {t("engage.breatheTechniqueSave")}
        </button>
      </div>
    </section>
  );
}

function FamilyCard({
  v,
  busy,
  onChange,
}: {
  v: BreatheView;
  busy: boolean;
  onChange: (redAlerts: boolean) => void;
}) {
  const t = useT();
  const [on, setOn] = useState(v.plan!.redAlerts);
  return (
    <section className="uv-panel flex flex-col gap-3 p-4 sm:p-5">
      <Head
        icon={Users}
        tone="bg-hue-lavender-soft text-hue-lavender"
        title={t("engage.breatheFamily")}
        hint={t("engage.breatheFamilyHint")}
      />
      {v.helpers.length ? (
        <ul className="flex flex-wrap gap-2">
          {v.helpers.map((h) => (
            <li
              key={h.name}
              className="rounded-full bg-hue-lavender-soft px-3 py-1 text-sm text-hue-lavender"
            >
              {h.name}
              {h.relation ? ` · ${h.relation}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          role="switch"
          className="size-5 accent-[var(--color-hue-lavender)]"
          checked={on}
          disabled={busy}
          onChange={(e) => {
            setOn(e.target.checked);
            onChange(e.target.checked);
          }}
        />
        {t("engage.breatheFamily")}
      </label>
    </section>
  );
}
