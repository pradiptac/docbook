"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Check, Droplets, Footprints, Loader2, MoonStar, Stethoscope } from "lucide-react";
import { useLocale, useT } from "@/components/i18n/locale-provider";

type Settings = {
  waterOn: boolean;
  waterEveryMin: number;
  moveOn: boolean;
  moveEveryMin: number;
  dayStartMin: number;
  dayEndMin: number;
  checkupOn: boolean;
  checkupEveryMonths: number;
  quietStartMin: number | null;
  quietEndMin: number | null;
};
type Data = { enabled: boolean; settings: Settings; lastVisitAt: string | null; checkupDue: string | null };

const EVERY = [30, 45, 60, 90, 120, 180, 240];
const MONTHS = [3, 6, 12, 24];
const TIMES = Array.from({ length: 48 }, (_, i) => i * 30);

/** "20 Jun 2027" for a YYYY-MM-DD date. */
function dateLabel(ymd: string, locale: string) {
  return new Date(`${ymd}T12:00:00+05:30`).toLocaleDateString(locale === "en" ? "en-IN" : `${locale}-IN`, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

function timeLabel(min: number, locale: string) {
  const d = new Date(Date.UTC(2026, 0, 1, Math.floor(min / 60), min % 60));
  return d.toLocaleTimeString(locale === "en" ? "en-IN" : `${locale}-IN`, { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
}

function Toggle({ id, checked, onChange, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${checked ? "bg-brand" : "bg-muted-foreground/30"}`}
    >
      <span className={`inline-block size-5 rounded-full bg-background shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
    </button>
  );
}

function Card({ icon, title, hint, on, onToggle, children, id }: { icon: ReactNode; title: string; hint: string; on: boolean; onToggle: (v: boolean) => void; children?: ReactNode; id: string }) {
  return (
    <section className={`uv-panel flex flex-col gap-3 p-4 transition-colors ${on ? "border-brand/40" : ""}`} aria-labelledby={`${id}-title`}>
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink">{icon}</span>
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={`${id}-title`} className="text-base font-semibold">
            {title}
          </h2>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
        <Toggle id={`${id}-on`} checked={on} onChange={onToggle} label={title} />
      </div>
      {on && children ? <div className="flex flex-wrap gap-3 pl-[52px]">{children}</div> : null}
    </section>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: number; onChange: (v: number) => void; options: { value: number; label: string }[] }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <select value={value} onChange={(e) => onChange(Number(e.target.value))} className="uv-input h-10 min-w-[9rem]">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function WellnessClient({ initial }: { initial: Data }) {
  const t = useT();
  const { locale } = useLocale();
  const [s, setS] = useState<Settings>(initial.settings);
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    setS((p) => ({ ...p, [k]: v }));
    setMsg(null);
  };
  const quietOn = s.quietStartMin != null;
  const every = EVERY.map((m) => ({ value: m, label: m < 60 ? t("labs.everyMin", { n: m }) : m % 60 === 0 ? t("labs.everyHours", { n: m / 60 }) : t("labs.everyMin", { n: m }) }));
  const times = TIMES.map((m) => ({ value: m, label: timeLabel(m, locale) }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/v1/me/wellness", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(s) }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as (Data & { message?: string }) | null;
    setBusy(false);
    if (!res?.ok || !body?.settings) {
      setMsg({ ok: false, text: body?.message ?? t("labs.errGeneric") });
      return;
    }
    setData(body);
    setS(body.settings);
    setMsg({ ok: true, text: t("labs.wellSaved") });
  }

  return (
    <form onSubmit={(e) => void save(e)} className="flex max-w-3xl flex-col gap-3">
      <Card id="water" icon={<Droplets className="size-5" aria-hidden />} title={t("labs.wellWater")} hint={t("labs.wellWaterHint")} on={s.waterOn} onToggle={(v) => set("waterOn", v)}>
        <Select label={t("labs.wellEvery")} value={s.waterEveryMin} onChange={(v) => set("waterEveryMin", v)} options={every} />
      </Card>
      <Card id="move" icon={<Footprints className="size-5" aria-hidden />} title={t("labs.wellMove")} hint={t("labs.wellMoveHint")} on={s.moveOn} onToggle={(v) => set("moveOn", v)}>
        <Select label={t("labs.wellEvery")} value={s.moveEveryMin} onChange={(v) => set("moveEveryMin", v)} options={every} />
      </Card>
      <Card
        id="checkup"
        icon={<Stethoscope className="size-5" aria-hidden />}
        title={t("labs.wellCheckup")}
        hint={data.checkupDue ? t("labs.wellCheckupDue", { date: dateLabel(data.checkupDue, locale) }) : t("labs.wellCheckupNoVisit")}
        on={s.checkupOn}
        onToggle={(v) => set("checkupOn", v)}
      >
        <Select label={t("labs.wellCheckupEvery")} value={s.checkupEveryMonths} onChange={(v) => set("checkupEveryMonths", v)} options={MONTHS.map((m) => ({ value: m, label: t("labs.months", { n: m }) }))} />
      </Card>

      <section className="uv-panel flex flex-col gap-3 p-4" aria-labelledby="day-title">
        <h2 id="day-title" className="text-base font-semibold">
          {t("labs.wellDay")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("labs.wellDayHint")}</p>
        <div className="flex flex-wrap gap-3">
          <Select label={t("labs.wellFrom")} value={s.dayStartMin} onChange={(v) => set("dayStartMin", v)} options={times} />
          <Select label={t("labs.wellTo")} value={s.dayEndMin} onChange={(v) => set("dayEndMin", v)} options={[...times.slice(1), { value: 1439, label: timeLabel(1439, locale) }]} />
        </div>
        <div className="flex items-start gap-3 border-t border-border/70 pt-3">
          <MoonStar className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">{t("labs.wellQuiet")}</span>
            <span className="text-sm text-muted-foreground">{t("labs.wellQuietHint")}</span>
          </div>
          <Toggle
            id="quiet-on"
            checked={quietOn}
            label={t("labs.wellQuiet")}
            onChange={(v) => {
              setS((p) => ({ ...p, quietStartMin: v ? 13 * 60 : null, quietEndMin: v ? 14 * 60 : null }));
              setMsg(null);
            }}
          />
        </div>
        {quietOn ? (
          <div className="flex flex-wrap gap-3 pl-8">
            <Select label={t("labs.wellFrom")} value={s.quietStartMin ?? 0} onChange={(v) => set("quietStartMin", v)} options={times} />
            <Select label={t("labs.wellTo")} value={s.quietEndMin ?? 0} onChange={(v) => set("quietEndMin", v)} options={times} />
          </div>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="uv-btn-primary h-10 disabled:opacity-60">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
          {t("labs.wellSave")}
        </button>
        {msg ? (
          <p role="status" className={`inline-flex items-center gap-1.5 text-sm ${msg.ok ? "text-brand" : "text-destructive"}`}>
            {msg.ok ? <Check className="size-4" aria-hidden /> : null}
            {msg.text}
          </p>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        {t("labs.wellPushNote")}{" "}
        <Link href="/patient/settings" className="text-brand hover:underline">
          {t("labs.wellPushLink")}
        </Link>
      </p>
    </form>
  );
}
