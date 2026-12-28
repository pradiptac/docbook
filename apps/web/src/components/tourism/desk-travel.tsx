"use client";

import { useEffect, useRef, useState } from "react";
import { Handshake, PenLine, Phone, Send, Undo2 } from "lucide-react";
import type { TourismPartnerHit, TourismPartnerRequestDto } from "@docbook/business-logic";
import type { TourismPartnerType } from "@docbook/database";
import { LOCALE_LABELS, LOCALES } from "@docbook/i18n";
import { DateField } from "@/components/forms/date-field";
import { useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { formatDate, formatDateKey, istDateKey } from "@/lib/format-ist";
import { AREA, useSave } from "./desk-case";
import { languageNames, PARTNER_LOOK, PartnerHead, PartnerIcon, PartnerProgressFacts, PartnerStatusPill, PartnerText, QuoteDetails, QuoteTotal } from "./partner-parts";
import { callTourism, TourismCard } from "./parts";
import { QuestionList } from "./request-parts";

const OPEN = ["AWAITING_APPROVAL", "SENT", "QUESTION", "QUOTE"];
const TYPES = Object.keys(PARTNER_LOOK) as TourismPartnerType[];

type Start = { dateFrom: string | null; dateTo: string | null; travellers: number; language: string | null };

/** Staff: write to a hotel, driver or other partner, and follow the answers. */
export function DeskTravelRequests({ caseId, requests, canWrite, start }: { caseId: string; requests: TourismPartnerRequestDto[]; canWrite: boolean; start: Start }) {
  const t = useT();
  const [writing, setWriting] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <TourismCard icon={Handshake} hue="amber" title={t("tourism.partner.title")} hint={t("tourism.req.staffHint")}>
      <p aria-live="polite" className="text-sm text-success empty:hidden">
        {done ? t("tourism.req.asked") : null}
      </p>
      {!canWrite ? <p className="text-sm text-muted-foreground">{t("tourism.partner.statusFirst", { status: t("tourism.status.PROVIDER_MATCHING") })}</p> : null}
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
        <WriteTravelRequest
          caseId={caseId}
          start={start}
          onClose={(sent) => {
            setWriting(false);
            setDone(sent);
          }}
        />
      ) : null}
      {requests.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {requests.map((r) => (
            <DeskTravelRequest key={r.id} r={r} />
          ))}
        </ul>
      ) : writing ? null : (
        <p className="text-sm text-muted-foreground">{t("tourism.req.staffEmpty")}</p>
      )}
    </TourismCard>
  );
}

function DeskTravelRequest({ r }: { r: TourismPartnerRequestDto }) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
  async function takeBack() {
    if (
      !(await confirm({
        title: t("tourism.req.takeBackTitle", { name: r.partner.name ?? t(`tourism.partner.type.${r.service}`) }),
        description: t("tourism.req.refuseBody"),
        confirmLabel: t("tourism.takeBack"),
        cancelLabel: t("tourism.keepIt"),
        destructive: true,
      }))
    )
      return;
    await save(callTourism(t, "DELETE", `desk/partner-requests/${r.id}`));
  }
  return (
    <li className="flex flex-col gap-2.5 py-3.5 first:pt-0 last:pb-0">
      {dialog}
      <PartnerHead type={r.service} name={r.partner.name} city={r.city} t={t}>
        <PartnerStatusPill r={r} t={t} />
      </PartnerHead>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
        <span>
          {r.reference} · {formatDate(r.createdAt)}
        </span>
        {r.phoneShared ? (
          <span className="inline-flex items-center gap-1">
            <Phone className="size-3.5" aria-hidden />
            {t("tourism.partner.phoneStaff")}
          </span>
        ) : null}
      </p>
      {r.quote ? (
        <div className="flex flex-wrap items-end gap-x-8 gap-y-1">
          <QuoteTotal quote={r.quote} t={t} />
          <p className="text-xs text-muted-foreground">
            {t("tourism.req.validUntil")}: {formatDateKey(r.quote.validUntil)}
          </p>
        </div>
      ) : null}
      {r.status === "CHOSEN" ? <PartnerProgressFacts r={r} t={t} /> : null}
      <QuestionList questions={r.questions} t={t} />
      <details>
        <summary className="w-fit cursor-pointer text-sm text-brand max-md:py-2">{t("tourism.details")}</summary>
        <div className="flex flex-col gap-3 pt-2.5">
          <PartnerText text={r} t={t} />
          {r.quote ? (
            <div className="border-t border-border pt-3">
              <QuoteDetails quote={r.quote} t={t} />
            </div>
          ) : null}
        </div>
      </details>
      {alert}
      {OPEN.includes(r.status) ? (
        <button type="button" disabled={busy} className="uv-btn-ghost h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void takeBack()}>
          <Undo2 className="size-4" aria-hidden />
          {t("tourism.takeBack")}
        </button>
      ) : null}
    </li>
  );
}

function WriteTravelRequest({ caseId, start, onClose }: { caseId: string; start: Start; onClose: (sent: boolean) => void }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const [today] = useState(() => istDateKey(new Date()));
  const [partner, setPartner] = useState<TourismPartnerHit | null>(null);
  const [city, setCity] = useState("");
  const [from, setFrom] = useState(start.dateFrom && start.dateFrom >= today ? start.dateFrom : "");
  const [to, setTo] = useState(start.dateTo && start.dateTo >= today ? start.dateTo : "");
  const [travellers, setTravellers] = useState(String(start.travellers));
  const [language, setLanguage] = useState(start.language ?? "");
  const [message, setMessage] = useState("");
  // One form, one request, however often the button is pressed.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const ready = Boolean(partner && city && from && to && to >= from && Number(travellers) >= 1);

  async function send() {
    if (!partner) return;
    const ok = await save(
      callTourism(
        t,
        "POST",
        `desk/cases/${caseId}/partner-requests`,
        { partnerId: partner.id, city, dateFrom: from, dateTo: to, travellers: Number(travellers), language: language || null, message, idempotencyKey },
        "tourism.partner.eMax",
      ),
    );
    if (ok) onClose(true);
  }
  const label = "flex flex-col gap-1.5 text-sm font-medium";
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
        {partner ? (
          <div className="rounded-xl border border-brand bg-brand-soft p-3">
            <PartnerHead type={partner.type} name={partner.name} city={partner.cities.join(", ")} t={t}>
              <button type="button" className="uv-btn-ghost h-9 px-3 text-sm max-md:min-h-11" onClick={() => setPartner(null)}>
                {t("tourism.consent.change")}
              </button>
            </PartnerHead>
          </div>
        ) : (
          <PartnerSearch
            caseId={caseId}
            onPick={(p, inCity) => {
              setPartner(p);
              setCity(inCity || (p.cities.length === 1 ? p.cities[0]! : ""));
            }}
          />
        )}
      </section>
      {partner ? (
        <>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className={label}>
              {t("tourism.dCity")}
              <select className="uv-field h-10 text-sm max-md:min-h-11" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="">{t("tourism.choose")}</option>
                {partner.cities.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className={label}>
              {t("tourism.dTravellers")}
              <Input type="number" inputMode="numeric" min={1} max={20} step={1} value={travellers} onChange={(e) => setTravellers(e.target.value)} />
            </label>
            <div className={label}>
              <label htmlFor="travel-from">{t("tourism.partner.from")}</label>
              <DateField id="travel-from" value={from} min={today} onChange={setFrom} />
            </div>
            <div className={label}>
              <label htmlFor="travel-to">{t("tourism.partner.to")}</label>
              <DateField id="travel-to" value={to} min={from || today} onChange={setTo} />
            </div>
            <label className={label}>
              <span>
                {t("tourism.dLanguage")} <span className="font-normal text-muted-foreground">({t("tourism.req.optional")})</span>
              </span>
              <select className="uv-field h-10 text-sm max-md:min-h-11" value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="">{t("tourism.notGiven")}</option>
                {LOCALES.map((l) => (
                  <option key={l} value={l}>
                    {LOCALE_LABELS[l].native}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className={label}>
            <span>
              {t("tourism.req.message")} <span className="font-normal text-muted-foreground">({t("tourism.req.optional")})</span>
            </span>
            <textarea className={AREA} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
            <span className="text-xs font-normal text-muted-foreground">{t("tourism.partner.writeHint")}</span>
          </label>
        </>
      ) : null}
      {alert}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || !ready} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm max-md:min-h-11">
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

function PartnerSearch({ caseId, onPick }: { caseId: string; onPick: (p: TourismPartnerHit, city: string) => void }) {
  const t = useT();
  const [type, setType] = useState<TourismPartnerType>("HOTEL");
  const [city, setCity] = useState("");
  const [language, setLanguage] = useState("");
  const [found, setFound] = useState<{ partners: TourismPartnerHit[]; cities: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);
  useEffect(() => {
    const mine = ++latest.current;
    const params = new URLSearchParams({ type, ...(city ? { city } : {}), ...(language ? { language } : {}) });
    void callTourism<{ partners: TourismPartnerHit[]; cities: string[] }>(t, "GET", `desk/cases/${caseId}/partners?${params}`).then((res) => {
      // An answer to an older choice is dropped.
      if (mine !== latest.current) return;
      setError(res.ok ? null : res.message);
      setFound(res.ok ? res.data : null);
    });
  }, [type, city, language, caseId, t]);
  const field = "uv-field h-10 text-sm max-md:min-h-11";
  const cities = found?.cities ?? [];
  return (
    <div className="flex flex-col gap-2.5">
      <div className="grid gap-2 sm:grid-cols-3">
        <select
          aria-label={t("tourism.partner.service")}
          className={field}
          value={type}
          onChange={(e) => {
            setType(e.target.value as TourismPartnerType);
            setCity("");
          }}
        >
          {TYPES.map((k) => (
            <option key={k} value={k}>
              {t(`tourism.partner.type.${k}`)}
            </option>
          ))}
        </select>
        <select aria-label={t("tourism.dCity")} className={field} value={city} onChange={(e) => setCity(e.target.value)}>
          <option value="">{t("tourism.partner.anyCity")}</option>
          {(city && !cities.includes(city) ? [city, ...cities] : cities).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label={t("tourism.dLanguage")} className={field} value={language} onChange={(e) => setLanguage(e.target.value)}>
          <option value="">{t("tourism.partner.anyLanguage")}</option>
          {LOCALES.map((l) => (
            <option key={l} value={l}>
              {LOCALE_LABELS[l].native}
            </option>
          ))}
        </select>
      </div>
      <div aria-live="polite">
        {found?.partners.length ? (
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {found.partners.map((p) => (
              <li key={p.id}>
                <button type="button" className="flex min-h-11 w-full items-start gap-3 px-3 py-2.5 text-start hover:bg-muted" onClick={() => onPick(p, city)}>
                  <PartnerIcon type={p.type} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium break-words">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">{[p.cities.join(", "), languageNames(p.languages)].filter(Boolean).join(" · ")}</span>
                    {p.about ? <span className="line-clamp-2 text-xs break-words text-muted-foreground">{p.about}</span> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : found ? (
          <p className="text-sm text-muted-foreground">{t("tourism.partner.noMatch")}</p>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : (
          <div className="h-11 animate-pulse rounded-xl bg-muted" />
        )}
      </div>
    </div>
  );
}
