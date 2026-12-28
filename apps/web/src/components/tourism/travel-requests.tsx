"use client";

import { useState } from "react";
import { Ban, CalendarClock, Check, CircleCheck, Handshake, Info, Phone, PhoneOff, Send, ShieldCheck, Undo2, UserRoundX } from "lucide-react";
import type { TourismPartnerRequestDto } from "@docbook/business-logic";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDateKey } from "@/lib/format-ist";
import { cn } from "@/lib/utils";
import { AREA, useSave } from "./desk-case";
import { PartnerHead, PartnerProgressFacts, PartnerStatusPill, PartnerText, QuoteDetails, quoteRows, QuoteTotal } from "./partner-parts";
import { callTourism, TourismCard } from "./parts";
import { OptionRow, QuestionList } from "./request-parts";

const PAST = ["REFUSED", "NOT_CHOSEN", "DECLINED", "WITHDRAWN", "CLOSED"];

type R = TourismPartnerRequestDto;

/** Hotels, drivers and other partners. `act` is for the patient alone: helpers read the same without buttons. */
export function TravelRequests({
  requests,
  act,
  paused,
  needs,
  phone,
  textVersion,
  phoneTextVersion,
  lastDays,
}: {
  requests: R[];
  act: boolean;
  paused: boolean;
  /** The accessibility needs of the trip, to tick per request. */
  needs: string | null;
  phone: string | null;
  textVersion: string;
  phoneTextVersion: string;
  /** Until when a request can be seen if it is sent today. */
  lastDays: Record<string, string>;
}) {
  const t = useT();
  const toAnswer = requests.filter((r) => ["AWAITING_APPROVAL", "QUESTION"].includes(r.status));
  const chosen = requests.filter((r) => r.status === "CHOSEN");
  const quotes = requests.filter((r) => r.status === "QUOTE" && r.quote);
  const waiting = requests.filter((r) => r.status === "SENT");
  const past = requests.filter((r) => PAST.includes(r.status));
  return (
    <TourismCard icon={Handshake} hue="amber" title={t("tourism.partner.title")} hint={t("tourism.partner.hint")}>
      {requests.length === 0 ? <p className="text-sm text-muted-foreground">{t("tourism.req.empty")}</p> : null}
      {toAnswer.length ? (
        <ul className="flex flex-col gap-4">
          {toAnswer.map((r) => (
            <li key={r.id}>
              {r.status === "QUESTION" ? (
                <ToAnswer r={r} act={act} />
              ) : (
                <ToApprove r={r} act={act && !paused} needs={needs} textVersion={textVersion} lastDay={lastDays[r.id] ?? ""} />
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {chosen.length ? (
        <div className={cn("grid items-start gap-4", chosen.length > 1 && "md:grid-cols-2")}>
          {chosen.map((r) => (
            <Chosen key={r.id} r={r} act={act} phone={phone} phoneTextVersion={phoneTextVersion} />
          ))}
        </div>
      ) : null}
      {quotes.length ? (
        <section className="flex flex-col gap-3">
          <div>
            <h3 className="text-sm font-semibold">{t("tourism.partner.compare")}</h3>
            <p className="mt-1 flex items-start gap-2 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
              {t("tourism.partner.compareHint")}
            </p>
          </div>
          {/* From md the rows of all cards share one grid, so prices and dates line up. */}
          <ul className={cn("grid gap-4", quotes.length > 1 && "md:grid-cols-2", quotes.length > 2 && "xl:grid-cols-3")}>
            {quotes.map((r) => (
              <QuoteCard key={r.id} r={r} act={act} />
            ))}
          </ul>
        </section>
      ) : null}
      {waiting.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {waiting.map((r) => (
            <li key={r.id} className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0">
              <PartnerHead type={r.service} name={r.partner.name} city={r.city} t={t}>
                <PartnerStatusPill r={r} t={t} />
              </PartnerHead>
              <QuestionList questions={r.questions} t={t} />
              <SentText r={r} act={act} />
            </li>
          ))}
        </ul>
      ) : null}
      {past.length ? (
        <details className="border-t border-border pt-3">
          <summary className="cursor-pointer text-sm font-medium max-md:py-2">
            {t("tourism.req.past")} ({past.length})
          </summary>
          <ul className="flex flex-col divide-y divide-border pt-2">
            {past.map((r) => (
              <li key={r.id} className="py-2.5 last:pb-0">
                <PartnerHead type={r.service} name={r.partner.name} city={r.city} t={t}>
                  <PartnerStatusPill r={r} t={t} />
                </PartnerHead>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </TourismCard>
  );
}

const usePartnerName = (r: R) => {
  const t = useT();
  return r.partner.name ?? t(`tourism.partner.type.${r.service}`);
};

/** The exact text, who gets it and until when, then the boxes to tick. */
function ToApprove({ r, act, needs, textVersion, lastDay }: { r: R; act: boolean; needs: string | null; textVersion: string; lastDay: string }) {
  const { t, locale } = useLocale();
  const { busy, save, alert } = useSave();
  const [agreed, setAgreed] = useState(false);
  const [withNeeds, setWithNeeds] = useState(false);
  const name = usePartnerName(r);
  const answer = (send: boolean) =>
    save(callTourism(t, "POST", `partner-requests/${r.id}/approval`, send ? { send, needs: withNeeds ? needs : null, textVersion, textLanguage: locale, confirmed: agreed } : { send })).then((ok) => {
      if (!ok) setAgreed(false);
    });
  return (
    <form
      className="flex flex-col gap-3.5 rounded-2xl border border-hue-amber/50 bg-card/60 p-3.5 sm:p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void answer(true);
      }}
    >
      <PartnerHead type={r.service} name={r.partner.name} city={r.city} t={t}>
        <PartnerStatusPill r={r} t={t} />
      </PartnerHead>
      {r.partner.about ? <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{r.partner.about}</p> : null}
      {act ? <p className="text-sm font-semibold">{t("tourism.req.toRead")}</p> : null}
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5" aria-label={t("tourism.req.willSee")}>
        <h4 className="text-xs font-medium text-muted-foreground">{t("tourism.req.willSee")}</h4>
        <PartnerText text={withNeeds ? { ...r, accessibilityNeeds: needs } : r} t={t} />
      </section>
      {act && !r.partner.active ? <p className="text-sm text-muted-foreground">{t("tourism.req.unavailable")}</p> : null}
      {act && r.partner.active ? (
        <section className="flex flex-col gap-2.5 rounded-xl bg-muted/60 p-3.5 text-sm">
          <p className="flex items-start gap-2">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-hue-teal" aria-hidden />
            {t("tourism.partner.textTo", { name })}
          </p>
          <p className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
            {t("tourism.partner.textOnly")}
          </p>
          <p className="flex items-start gap-2">
            <UserRoundX className="mt-0.5 size-4 shrink-0 text-hue-lavender" aria-hidden />
            {t("tourism.partner.textNot")}
          </p>
          <p className="flex items-start gap-2 tabular-nums">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
            {t("tourism.partner.textUntil", { date: formatDateKey(lastDay) })}
          </p>
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0 text-hue-peach" aria-hidden />
            {t("tourism.partner.textStop")}
          </p>
          <div className="mt-1 flex flex-col border-t border-border pt-2">
            {needs ? (
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  className="size-4.5 shrink-0 accent-brand"
                  checked={withNeeds}
                  onChange={(e) => {
                    setWithNeeds(e.target.checked);
                    // The text above has changed, so it is agreed to again.
                    setAgreed(false);
                  }}
                />
                <span className="min-w-0 break-words">{t("tourism.partner.addNeeds", { needs })}</span>
              </label>
            ) : null}
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 font-medium">
              <input type="checkbox" className="size-4.5 shrink-0 accent-brand" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              {t("tourism.partner.agree", { name })}
            </label>
          </div>
        </section>
      ) : null}
      {alert}
      {act ? (
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || !agreed} className="uv-btn-primary h-10 gap-1.5 px-4 text-sm max-md:min-h-11">
            <Send className="size-4" aria-hidden />
            {t("tourism.req.send")}
          </button>
          <button type="button" disabled={busy} className="uv-btn-secondary h-10 gap-1.5 px-4 text-sm max-md:min-h-11" onClick={() => void answer(false)}>
            <Ban className="size-4" aria-hidden />
            {t("tourism.req.dontSend")}
          </button>
        </div>
      ) : null}
    </form>
  );
}

/** What was sent, to read again, and the way to take it back. */
function SentText({ r, act }: { r: R; act: boolean }) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
  const name = usePartnerName(r);
  async function takeBack() {
    if (
      !(await confirm({
        title: t("tourism.req.takeBackTitle", { name }),
        description: t("tourism.partner.textStop"),
        confirmLabel: t("tourism.takeBack"),
        cancelLabel: t("tourism.keepIt"),
        destructive: true,
      }))
    )
      return;
    await save(callTourism(t, "DELETE", `partner-requests/${r.id}/approval`));
  }
  return (
    <div className="flex flex-col gap-2">
      {dialog}
      <details>
        <summary className="w-fit cursor-pointer text-sm text-brand max-md:py-2">{t("tourism.req.willSee")}</summary>
        <div className="pt-2.5">
          <PartnerText text={r} t={t} />
        </div>
      </details>
      {alert}
      {act && r.progress !== "DONE" ? (
        <button type="button" disabled={busy} className="uv-btn-ghost h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void takeBack()}>
          <Undo2 className="size-4" aria-hidden />
          {t("tourism.takeBack")}
        </button>
      ) : null}
    </div>
  );
}

function ToAnswer({ r, act }: { r: R; act: boolean }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const [text, setText] = useState("");
  const name = usePartnerName(r);
  const open = r.questions.find((q) => q.answer === null);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-hue-peach/50 bg-card/60 p-3.5 sm:p-4">
      <PartnerHead type={r.service} name={r.partner.name} city={r.city} t={t}>
        <PartnerStatusPill r={r} t={t} />
      </PartnerHead>
      <QuestionList questions={r.questions.filter((q) => q !== open)} t={t} />
      {open ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save(callTourism(t, "POST", `partner-requests/${r.id}/answer`, { questionId: open.id, answer: text }));
          }}
        >
          <p className="text-xs text-muted-foreground">{t("tourism.req.asks", { name })}</p>
          <p className="text-sm font-medium break-words whitespace-pre-line">{open.question}</p>
          {act ? (
            <>
              <textarea aria-label={t("tourism.req.answer")} className={AREA} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
              <p className="text-xs text-muted-foreground">{t("tourism.req.answerHint")}</p>
              <button type="submit" disabled={busy || !text.trim()} className="uv-btn-primary h-9 w-fit gap-1.5 px-3.5 text-sm max-md:min-h-11">
                <Send className="size-4" aria-hidden />
                {t("tourism.req.sendAnswer")}
              </button>
            </>
          ) : null}
        </form>
      ) : null}
      {alert}
      <SentText r={r} act={act} />
    </div>
  );
}

function QuoteCard({ r, act }: { r: R; act: boolean }) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
  const quote = r.quote!;
  const decide = (answer: "choose" | "decline") => save(callTourism(t, "POST", `partner-requests/${r.id}/decision`, { answer, quoteId: quote.id }));
  async function refuse() {
    if (!(await confirm({ title: t("tourism.partner.refuseTitle"), description: t("tourism.req.refuseBody"), confirmLabel: t("tourism.req.refuse"), cancelLabel: t("tourism.keepIt") }))) return;
    await decide("decline");
  }
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-4 md:row-span-8 md:grid md:grid-rows-subgrid" style={{ rowGap: 12 }}>
      <div>
        {dialog}
        <PartnerHead type={r.service} name={r.partner.name} city={r.city} t={t} />
      </div>
      <QuoteTotal quote={quote} t={t} />
      {quoteRows(quote, t).map((row) => (
        <OptionRow key={row.label} row={row} />
      ))}
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <QuestionList questions={r.questions} t={t} />
        {alert}
        {!r.partner.active ? <p className="text-sm text-muted-foreground">{t("tourism.req.unavailable")}</p> : null}
        {act ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || quote.expired || !r.visible || !r.partner.active}
              className="uv-btn-primary h-10 flex-1 gap-1.5 px-4 text-sm max-md:min-h-11"
              onClick={() => void decide("choose")}
            >
              <Check className="size-4" aria-hidden />
              {t("tourism.req.choose")}
            </button>
            <button type="button" disabled={busy} className="uv-btn-secondary h-10 px-4 text-sm max-md:min-h-11" onClick={() => void refuse()}>
              {t("tourism.req.refuse")}
            </button>
          </div>
        ) : null}
        <SentText r={r} act={act} />
      </div>
    </li>
  );
}

function Chosen({ r, act, phone, phoneTextVersion }: { r: R; act: boolean; phone: string | null; phoneTextVersion: string }) {
  const t = useT();
  const over = r.progress === "DONE" || r.progress === "CANNOT";
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-brand bg-brand-soft/60 p-3.5 sm:p-4">
      <PartnerHead type={r.service} name={r.partner.name} city={r.city} t={t}>
        <PartnerStatusPill r={r} t={t} />
      </PartnerHead>
      {r.quote ? <QuoteTotal quote={r.quote} t={t} /> : null}
      <PartnerProgressFacts r={r} t={t} />
      {over ? null : (
        <p className="flex items-start gap-2 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
          <span>
            {r.progress ? null : `${t("tourism.partner.chosenHint")} `}
            {t("tourism.partner.compareHint")}
          </span>
        </p>
      )}
      {!r.partner.active ? <p className="text-sm text-muted-foreground">{t("tourism.req.unavailable")}</p> : null}
      {act && !over && r.partner.active && r.visible ? <PhoneCard r={r} phone={phone} textVersion={phoneTextVersion} /> : null}
      {r.quote ? (
        <details>
          <summary className="w-fit cursor-pointer text-sm text-brand max-md:py-2">{t("tourism.details")}</summary>
          <div className="pt-2.5">
            <QuoteDetails quote={r.quote} t={t} />
          </div>
        </details>
      ) : null}
      <SentText r={r} act={act} />
    </section>
  );
}

/** A phone number goes to one chosen partner, only after its own tick. */
function PhoneCard({ r, phone, textVersion }: { r: R; phone: string | null; textVersion: string }) {
  const { t, locale } = useLocale();
  const { busy, save, alert } = useSave();
  const [open, setOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const name = usePartnerName(r);
  const path = `partner-requests/${r.id}/phone`;
  if (r.sharedPhone) {
    return (
      <div className="flex flex-col gap-2 rounded-xl bg-card p-3.5 text-sm">
        <p className="flex items-start gap-2">
          <Phone className="mt-0.5 size-4 shrink-0 text-hue-mint" aria-hidden />
          {t("tourism.partner.phoneTo", { name, phone: r.sharedPhone })}
        </p>
        <button type="button" disabled={busy} className="uv-btn-secondary h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void save(callTourism(t, "DELETE", path))}>
          <PhoneOff className="size-4" aria-hidden />
          {t("tourism.partner.phoneOff")}
        </button>
        {alert}
      </div>
    );
  }
  if (!phone) {
    return (
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Phone className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t("tourism.partner.phoneMissing")}
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" className="uv-btn-secondary h-9 w-fit gap-1.5 px-3.5 text-sm max-md:min-h-11" onClick={() => setOpen(true)}>
        <Phone className="size-4" aria-hidden />
        {t("tourism.partner.phoneShare")}
      </button>
    );
  }
  return (
    <form
      className="flex flex-col gap-2.5 rounded-xl bg-card p-3.5 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        void save(callTourism(t, "POST", path, { phone, textVersion, textLanguage: locale, confirmed: agreed })).then((ok) => {
          if (!ok) setAgreed(false);
        });
      }}
    >
      <h4 className="font-semibold">{t("tourism.partner.phoneShare")}</h4>
      <p className="flex items-start gap-2">
        <Phone className="mt-0.5 size-4 shrink-0 text-hue-teal" aria-hidden />
        {t("tourism.partner.phoneTo", { name, phone })}
      </p>
      <p className="flex items-start gap-2">
        <CalendarClock className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
        {t("tourism.partner.phoneEnds")}
      </p>
      <p className="flex items-start gap-2">
        <Info className="mt-0.5 size-4 shrink-0 text-hue-peach" aria-hidden />
        {t("tourism.partner.phoneStop")}
      </p>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 border-t border-border pt-2 font-medium">
        <input type="checkbox" className="size-4.5 shrink-0 accent-brand" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        {t("tourism.partner.phoneAgree", { name })}
      </label>
      {alert}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || !agreed} className="uv-btn-primary h-9 gap-1.5 px-3.5 text-sm max-md:min-h-11">
          <Phone className="size-4" aria-hidden />
          {t("tourism.partner.phoneDo")}
        </button>
        <button type="button" className="uv-btn-ghost h-9 px-3 text-sm max-md:min-h-11" onClick={() => setOpen(false)}>
          {t("common.cancel")}
        </button>
      </div>
    </form>
  );
}
