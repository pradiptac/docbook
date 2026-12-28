"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CircleCheck, FilePlus2, FileText, Info, Search, Share2, Target } from "lucide-react";
import type { TourismConsentDto, TourismConsentPurpose, TourismRecipient } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { useLocale } from "@/components/i18n/locale-provider";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatDateKey } from "@/lib/format-ist";
import { cn } from "@/lib/utils";
import { RecipientIcon } from "./consent-parts";
import { callTourism } from "./parts";

export type SharePreset = { days: number; until: string };
type Kind = TourismRecipient["kind"];
type Item = TourismConsentDto["records"][number];

const PURPOSES: TourismConsentPurpose[] = ["treatment_options", "treatment_planning", "follow_up"];

const detail = (r: TourismRecipient) => [r.speciality, r.city].filter(Boolean).join(" · ");

/**
 * Share records: with whom, which ones, what for, until when, then the consent
 * text. Nothing is ticked beforehand, and any change unticks the consent.
 */
export function ShareForm({ caseId, presets, textVersion, onClose }: { caseId: string; presets: SharePreset[]; textVersion: string; onClose: (shared: boolean) => void }) {
  const { t, locale } = useLocale();
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("doctor");
  const [recipient, setRecipient] = useState<TourismRecipient | null>(null);
  const [records, setRecords] = useState<Item[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [purpose, setPurpose] = useState<TourismConsentPurpose>("treatment_options");
  const [until, setUntil] = useState(presets[0]!.until);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let gone = false;
    void callTourism<{ records: Item[] }>(t, "GET", "records").then((res) => {
      if (gone) return;
      if (res.ok) setRecords(res.data.records);
      else setError(res.message);
    });
    return () => {
      gone = true;
    };
  }, [t]);

  /** The consent is for exactly what is on the screen. */
  function change(apply: () => void) {
    apply();
    setAgreed(false);
    setError(null);
  }

  const chosen = (records ?? []).filter((r) => picked.includes(r.id));
  const ready = recipient !== null && chosen.length > 0;

  async function share() {
    if (!recipient || !ready || !agreed) return;
    setBusy(true);
    setError(null);
    const res = await callTourism(
      t,
      "POST",
      `cases/${caseId}/consents`,
      {
        recipient: { kind: recipient.kind, id: recipient.id },
        purpose,
        recordIds: chosen.map((r) => r.id),
        until,
        textVersion,
        textLanguage: locale,
        confirmed: agreed,
      },
      "tourism.consent.tooMany",
    );
    setBusy(false);
    router.refresh();
    if (res.ok) onClose(true);
    else {
      setAgreed(false);
      setError(res.message);
    }
  }

  return (
    <form
      className="flex flex-col gap-5 rounded-2xl border border-border bg-card/60 p-3.5 sm:p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void share();
      }}
    >
      <Step title={t("tourism.consent.who")}>
        {recipient ? (
          <div className="flex items-center gap-3 rounded-xl border border-brand bg-brand-soft p-3">
            <RecipientIcon kind={recipient.kind} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold break-words">{recipient.name}</p>
              <p className="text-xs text-brand-ink">{detail(recipient)}</p>
            </div>
            <button type="button" className="uv-btn-ghost h-9 px-3 text-sm max-md:min-h-11" onClick={() => change(() => setRecipient(null))}>
              {t("tourism.consent.change")}
            </button>
          </div>
        ) : (
          <>
            <SegmentedControl
              size="sm"
              aria-label={t("tourism.consent.who")}
              value={kind}
              onValueChange={setKind}
              options={[
                { value: "doctor", label: t("tourism.consent.doctor") },
                { value: "clinic", label: t("tourism.consent.clinic") },
              ]}
            />
            <RecipientSearch key={kind} kind={kind} onPick={(r) => change(() => setRecipient(r))} />
          </>
        )}
        {recipient?.kind === "clinic" ? (
          <p className="flex items-start gap-2 rounded-xl bg-hue-amber-soft p-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
            <span>
              {t("tourism.consent.textClinic", { name: recipient.name })} {t("tourism.consent.verifiedDoctors", { count: recipient.doctors ?? 0 })}.
            </span>
          </p>
        ) : null}
      </Step>

      <Step title={t("tourism.consent.which")} hint={t("tourism.consent.whichHint")}>
        {records === null ? (
          <div className="h-20 animate-pulse rounded-xl bg-muted" />
        ) : records.length ? (
          <ul className="flex max-h-72 flex-col divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {records.map((r) => (
              <li key={r.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 has-checked:bg-brand-soft">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-brand"
                    checked={picked.includes(r.id)}
                    onChange={(e) => change(() => setPicked((p) => (e.target.checked ? [...p, r.id] : p.filter((id) => id !== r.id))))}
                  />
                  <FileText className="size-4 shrink-0 text-hue-sky" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm break-words">{r.title}</span>
                    <span className="block text-xs text-muted-foreground tabular-nums">{recordLine(t, r)}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-start gap-2 text-sm">
            <p className="text-muted-foreground">{t("tourism.consent.noRecords")}</p>
            <Link href="/patient/health" className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm max-md:min-h-11">
              <FilePlus2 className="size-4" aria-hidden />
              {t("tourism.consent.addFile")}
            </Link>
          </div>
        )}
      </Step>

      <Step title={t("tourism.consent.what")}>
        <select
          aria-label={t("tourism.consent.what")}
          className="uv-field h-10 text-sm max-md:min-h-11"
          value={purpose}
          onChange={(e) => change(() => setPurpose(e.target.value as TourismConsentPurpose))}
        >
          {PURPOSES.map((p) => (
            <option key={p} value={p}>
              {t(`tourism.consent.purpose.${p}`)}
            </option>
          ))}
        </select>
      </Step>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{t("tourism.consent.until")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {presets.map((p) => (
            <label
              key={p.days}
              className="flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl border border-border px-2 py-1.5 text-center has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand-ink has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input type="radio" name="until" className="sr-only" checked={until === p.until} onChange={() => change(() => setUntil(p.until))} />
              <span className="text-sm font-medium tabular-nums">{formatDateKey(p.until)}</span>
              <span className="text-xs tabular-nums opacity-80">{t("tourism.consent.days", { n: p.days })}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {ready ? (
        <section className="flex flex-col gap-2.5 rounded-xl bg-muted/60 p-3.5 text-sm">
          <h3 className="font-semibold">{t("tourism.consent.review")}</h3>
          <p className="flex items-start gap-2">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-hue-teal" aria-hidden />
            {t(recipient.kind === "clinic" ? "tourism.consent.textClinic" : "tourism.consent.textDoctor", { name: recipient.name })}
          </p>
          <div className="flex items-start gap-2">
            <FileText className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
            <div className="min-w-0 flex-1">
              <p>{t("tourism.consent.textRecords")}</p>
              <ul className="mt-1 flex list-disc flex-col gap-1 ps-4">
                {chosen.map((r) => (
                  <li key={r.id} className="break-words">
                    {r.title} <span className="text-xs text-muted-foreground tabular-nums">({recordLine(t, r)})</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="flex items-start gap-2">
            <Target className="mt-0.5 size-4 shrink-0 text-hue-lavender" aria-hidden />
            {t("tourism.consent.textPurpose", { purpose: t(`tourism.consent.purpose.${purpose}`) })}
          </p>
          <p className="flex items-start gap-2 tabular-nums">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
            {t("tourism.consent.textUntil", { date: formatDateKey(until) })}
          </p>
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0 text-hue-peach" aria-hidden />
            {t("tourism.consent.textStop")}
          </p>
          <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2.5 border-t border-border pt-2 font-medium">
            <input type="checkbox" className="size-4.5 shrink-0 accent-brand" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            {t("tourism.consent.agree")}
          </label>
        </section>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || !ready || !agreed} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm max-md:min-h-11">
          <Share2 className="size-4" aria-hidden />
          {t("tourism.consent.submit")}
        </button>
        <button type="button" disabled={busy} className="uv-btn-ghost h-10 px-4 text-sm max-md:min-h-11" onClick={() => onClose(false)}>
          {t("common.cancel")}
        </button>
      </div>
    </form>
  );
}

function recordLine(t: ReturnType<typeof useLocale>["t"], r: Item) {
  return `${t(`engage.hKind_${r.kind}` as MessageKey)} · ${formatDateKey(r.recordDate)}`;
}

function Step({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

function RecipientSearch({ kind, onPick }: { kind: Kind; onPick: (r: TourismRecipient) => void }) {
  const { t } = useLocale();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<TourismRecipient[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    const mine = ++latest.current;
    if (q.trim().length < 2) return;
    const timer = setTimeout(async () => {
      const res = await callTourism<{ recipients: TourismRecipient[] }>(t, "GET", `recipients?${new URLSearchParams({ kind, q })}`);
      // An answer to older letters is dropped.
      if (mine !== latest.current) return;
      setError(res.ok ? null : res.message);
      setFound(res.ok ? res.data.recipients : null);
    }, 300);
    return () => clearTimeout(timer);
  }, [q, kind, t]);

  const list = q.trim().length < 2 ? null : found;
  return (
    <div className="flex flex-col gap-2">
      <label className="relative block">
        <span className="sr-only">{t("tourism.consent.search")}</span>
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          className="ps-9 max-md:min-h-11"
          placeholder={t("tourism.consent.search")}
          autoComplete="off"
          maxLength={60}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
        />
      </label>
      <p className="text-xs text-muted-foreground">{t("tourism.consent.searchHint")}</p>
      <div aria-live="polite" className={cn("flex flex-col", !list && !error && "hidden")}>
        {list?.length ? (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {list.map((r) => (
              <li key={r.id}>
                <button type="button" className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-start hover:bg-muted" onClick={() => onPick(r)}>
                  <RecipientIcon kind={r.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium break-words">{r.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[detail(r), r.doctors === null ? "" : t("tourism.consent.verifiedDoctors", { count: r.doctors })].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : list ? (
          <p className="text-sm text-muted-foreground">{t("tourism.consent.noMatch")}</p>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    </div>
  );
}
