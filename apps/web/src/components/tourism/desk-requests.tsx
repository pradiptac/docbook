"use client";

import { useEffect, useRef, useState } from "react";
import { FileLock2, PenLine, Search, Send, Undo2 } from "lucide-react";
import type { TourismProviderHit, TourismProviderKind, TourismRequestDto } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatDate, formatDateKey } from "@/lib/format-ist";
import { AREA, useSave } from "./desk-case";
import { callTourism, TourismCard } from "./parts";
import { OptionPrice, OptionRow, optionRows, PROVIDER_KINDS, ProviderHead, ProviderIcon, providerKindLabel, QuestionList, RequestStatusPill, RequestText } from "./request-parts";

const OPEN = ["AWAITING_APPROVAL", "SENT", "QUESTION", "OPTION"];

/** Staff: write a request for the patient to read, and follow the answers. */
export function DeskRequests({
  caseId,
  requests,
  canWrite,
  treatment,
  hasDates,
  hasLanguage,
}: {
  caseId: string;
  requests: TourismRequestDto[];
  /** The case is at a step where providers are asked. */
  canWrite: boolean;
  treatment: string;
  hasDates: boolean;
  hasLanguage: boolean;
}) {
  const t = useT();
  const [writing, setWriting] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <TourismCard icon={Send} hue="teal" title={t("tourism.req.title")} hint={t("tourism.req.staffHint")}>
      <p aria-live="polite" className="text-sm text-success empty:hidden">
        {done ? t("tourism.req.asked") : null}
      </p>
      {!canWrite ? <p className="text-sm text-muted-foreground">{t("tourism.req.statusFirst", { status: t("tourism.status.PROVIDER_MATCHING") })}</p> : null}
      {canWrite && !writing ? (
        <button
          type="button"
          className="uv-btn-primary h-9 w-fit gap-1.5 px-3.5 text-sm max-md:min-h-11"
          onClick={() => {
            setWriting(true);
            setDone(false);
          }}
        >
          <PenLine className="size-4" aria-hidden />
          {t("tourism.req.write")}
        </button>
      ) : null}
      {canWrite && writing ? (
        <WriteRequest
          caseId={caseId}
          treatment={treatment}
          hasDates={hasDates}
          hasLanguage={hasLanguage}
          onClose={(sent) => {
            setWriting(false);
            setDone(sent);
          }}
        />
      ) : null}
      {requests.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {requests.map((r) => (
            <DeskRequest key={r.id} r={r} />
          ))}
        </ul>
      ) : writing ? null : (
        <p className="text-sm text-muted-foreground">{t("tourism.req.staffEmpty")}</p>
      )}
    </TourismCard>
  );
}

function DeskRequest({ r }: { r: TourismRequestDto }) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
  const open = OPEN.includes(r.status);
  async function takeBack() {
    if (
      !(await confirm({
        title: t("tourism.req.takeBackTitle", { name: r.provider.name }),
        description: t("tourism.req.takeBackBody"),
        confirmLabel: t("tourism.takeBack"),
        cancelLabel: t("tourism.keepIt"),
        destructive: true,
      }))
    )
      return;
    await save(callTourism(t, "DELETE", `desk/requests/${r.id}`));
  }
  return (
    <li className="flex flex-col gap-2.5 py-3.5 first:pt-0 last:pb-0">
      {dialog}
      <ProviderHead kind={r.kind} name={r.provider.name} city={r.provider.city} t={t}>
        <RequestStatusPill status={r.status} label={["SENT", "QUESTION", "OPTION"].includes(r.status) && !r.visible ? t("tourism.req.status.over") : undefined} t={t} />
      </ProviderHead>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
        <span>
          {r.reference} · {formatDate(r.createdAt)}
        </span>
        {r.recordsWanted ? (
          <span className="inline-flex items-center gap-1">
            <FileLock2 className="size-3.5" aria-hidden />
            {t(r.recordsShared ? "tourism.req.recordsShared" : "tourism.req.recordsNotYet")}
          </span>
        ) : null}
      </p>
      {r.option ? (
        <div className="flex flex-wrap items-end gap-x-8 gap-y-1">
          <OptionPrice option={r.option} t={t} />
          <p className="text-xs text-muted-foreground">
            {t("tourism.req.validUntil")}: {formatDateKey(r.option.validUntil)}
          </p>
        </div>
      ) : null}
      <QuestionList questions={r.questions} t={t} />
      <details>
        <summary className="w-fit cursor-pointer text-sm text-brand max-md:py-2">{t("tourism.details")}</summary>
        <div className="flex flex-col gap-3 pt-2.5">
          <RequestText text={r} t={t} />
          {r.option ? (
            <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
              {optionRows(r.option, t).map((row) => (
                <OptionRow key={row.label} row={row} />
              ))}
            </div>
          ) : null}
        </div>
      </details>
      {alert}
      {open ? (
        <button type="button" disabled={busy} className="uv-btn-ghost h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void takeBack()}>
          <Undo2 className="size-4" aria-hidden />
          {t("tourism.takeBack")}
        </button>
      ) : null}
    </li>
  );
}

function WriteRequest({ caseId, treatment, hasDates, hasLanguage, onClose }: { caseId: string; treatment: string; hasDates: boolean; hasLanguage: boolean; onClose: (sent: boolean) => void }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const [kind, setKind] = useState<TourismProviderKind>("DOCTOR");
  const [provider, setProvider] = useState<TourismProviderHit | null>(null);
  const [about, setAbout] = useState(treatment);
  const [message, setMessage] = useState("");
  const [dates, setDates] = useState(false);
  const [language, setLanguage] = useState(false);
  const [records, setRecords] = useState(false);
  // One form, one request, however often the button is pressed.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  async function send() {
    if (!provider) return;
    const ok = await save(
      callTourism(
        t,
        "POST",
        `desk/cases/${caseId}/requests`,
        { kind: provider.kind, providerId: provider.id, treatment: about, message, includeDates: dates, includeLanguage: language, recordsWanted: records, idempotencyKey },
        "tourism.req.eMax",
      ),
    );
    if (ok) onClose(true);
  }
  const box = (checked: boolean, set: (on: boolean) => void, label: string) => (
    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm max-md:min-h-11">
      <input type="checkbox" className="size-4 shrink-0 accent-brand" checked={checked} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  );
  return (
    <form
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card/60 p-3.5 sm:p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">{t("tourism.req.who")}</h3>
        {provider ? (
          <div className="rounded-xl border border-brand bg-brand-soft p-3">
            <ProviderHead kind={provider.kind} name={provider.name} city={[provider.speciality, provider.city].filter(Boolean).join(" · ")} t={t}>
              <button type="button" className="uv-btn-ghost h-9 px-3 text-sm max-md:min-h-11" onClick={() => setProvider(null)}>
                {t("tourism.consent.change")}
              </button>
            </ProviderHead>
          </div>
        ) : (
          <>
            <SegmentedControl
              size="sm"
              aria-label={t("tourism.req.who")}
              value={kind}
              onValueChange={setKind}
              options={PROVIDER_KINDS.map((k) => ({ value: k, label: t(providerKindLabel(k)) }))}
            />
            <ProviderSearch
              key={kind}
              caseId={caseId}
              kind={kind}
              onPick={(p) => {
                setProvider(p);
                if (p.kind === "LAB") setRecords(false);
              }}
            />
          </>
        )}
      </section>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("tourism.req.service")}
        <Input value={about} maxLength={160} onChange={(e) => setAbout(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        <span>
          {t("tourism.req.message")} <span className="font-normal text-muted-foreground">({t("tourism.req.optional")})</span>
        </span>
        <textarea className={AREA} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
        <span className="text-xs font-normal text-muted-foreground">{t("tourism.req.writeHint")}</span>
      </label>
      <div className="flex flex-col">
        {hasDates ? box(dates, setDates, t("tourism.req.addDates")) : null}
        {hasLanguage ? box(language, setLanguage, t("tourism.req.addLanguage")) : null}
        {provider?.kind === "LAB" || (!provider && kind === "LAB") ? null : box(records, setRecords, t("tourism.req.needRecords"))}
      </div>
      {alert}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || !provider || !about.trim()} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm max-md:min-h-11">
          <Send className="size-4" aria-hidden />
          {t("tourism.req.askPatient")}
        </button>
        <button type="button" disabled={busy} className="uv-btn-ghost h-10 px-4 text-sm max-md:min-h-11" onClick={() => onClose(false)}>
          {t("common.cancel")}
        </button>
      </div>
    </form>
  );
}

function ProviderSearch({ caseId, kind, onPick }: { caseId: string; kind: TourismProviderKind; onPick: (p: TourismProviderHit) => void }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<TourismProviderHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);
  useEffect(() => {
    const mine = ++latest.current;
    if (q.trim().length < 2) return;
    const timer = setTimeout(async () => {
      const res = await callTourism<{ providers: TourismProviderHit[] }>(t, "GET", `desk/cases/${caseId}/providers?${new URLSearchParams({ kind, q })}`);
      // An answer to older letters is dropped.
      if (mine !== latest.current) return;
      setError(res.ok ? null : res.message);
      setFound(res.ok ? res.data.providers : null);
    }, 300);
    return () => clearTimeout(timer);
  }, [q, kind, caseId, t]);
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
      <p className="text-xs text-muted-foreground">{t("tourism.req.searchHint")}</p>
      <div aria-live="polite" className="empty:hidden">
        {list?.length ? (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {list.map((p) => (
              <li key={p.id}>
                <button type="button" className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-start hover:bg-muted" onClick={() => onPick(p)}>
                  <ProviderIcon kind={p.kind} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium break-words">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">{[p.speciality, p.city].filter(Boolean).join(" · ")}</span>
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
