"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Ban, CalendarCheck, CalendarClock, CalendarPlus, Check, CircleCheck, FileLock2, Info, Plus, Send, ShieldCheck, Undo2, UserRoundX } from "lucide-react";
import type { TourismBookingChoice, TourismBookingPage, TourismLinkedBooking, TourismRequestDto } from "@docbook/business-logic";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDateKey, formatDateTime } from "@/lib/format-ist";
import { cn } from "@/lib/utils";
import { AREA, useSave } from "./desk-case";
import { callTourism, TourismCard } from "./parts";
import { BookingStatus, OptionPrice, OptionRow, optionRows, ProviderHead, QuestionList, RequestStatusPill, RequestText } from "./request-parts";

/** A linked booking in one of these leaves nothing booked. */
const FELL_THROUGH = ["CANCELLED", "EXPIRED", "NO_SHOW"];
const OVER = ["REFUSED", "NOT_CHOSEN", "DECLINED", "WITHDRAWN", "CLOSED"];

/**
 * What the coordinator wants to ask, what providers answered and what was
 * chosen. `act` is for the patient alone: helpers read the same without buttons.
 */
export function CareRequests({
  requests,
  bookings,
  act,
  paused,
  textVersion,
  lastDay,
}: {
  requests: TourismRequestDto[];
  bookings: TourismLinkedBooking[];
  act: boolean;
  paused: boolean;
  textVersion: string;
  lastDay: string;
}) {
  const t = useT();
  const over = (r: TourismRequestDto) => OVER.includes(r.status);
  const chosen = requests.filter((r) => r.status === "CHOSEN");
  const options = requests.filter((r) => r.status === "OPTION" && r.option);
  const toAnswer = requests.filter((r) => ["AWAITING_APPROVAL", "QUESTION"].includes(r.status));
  const waiting = requests.filter((r) => r.status === "SENT");
  const past = requests.filter(over);
  return (
    <TourismCard icon={Send} hue="teal" title={t("tourism.req.title")} hint={t("tourism.req.hint")}>
      {requests.length === 0 ? <p className="text-sm text-muted-foreground">{t("tourism.req.empty")}</p> : null}
      {toAnswer.length ? (
        <ul className="flex flex-col gap-4">
          {toAnswer.map((r) => (
            <li key={r.id}>{r.status === "QUESTION" ? <QuestionToAnswer r={r} act={act} /> : <ToApprove r={r} act={act && !paused} textVersion={textVersion} lastDay={lastDay} />}</li>
          ))}
        </ul>
      ) : null}
      {chosen.map((r) => (
        <Chosen key={r.id} r={r} act={act} bookings={bookings.filter((b) => b.requestId === r.id && !FELL_THROUGH.includes(b.status))} />
      ))}
      {options.length ? (
        <section className="flex flex-col gap-3">
          <div>
            <h3 className="text-sm font-semibold">{t("tourism.req.compare")}</h3>
            <p className="mt-1 flex items-start gap-2 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
              {t("tourism.req.compareHint")}
            </p>
          </div>
          {/* From md the rows of all cards share one grid, so prices and dates line up. */}
          <ul className={cn("grid gap-4", options.length > 1 && "md:grid-cols-2", options.length > 2 && "xl:grid-cols-3")}>
            {options.map((r) => (
              <OptionCard key={r.id} r={r} act={act} />
            ))}
          </ul>
        </section>
      ) : null}
      {waiting.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {waiting.map((r) => (
            <li key={r.id} className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0">
              <ProviderHead kind={r.kind} name={r.provider.name} city={r.provider.city} t={t}>
                <RequestStatusPill status={r.status} label={r.visible ? undefined : t("tourism.req.status.over")} t={t} />
              </ProviderHead>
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
                <ProviderHead kind={r.kind} name={r.provider.name} city={r.provider.city} t={t}>
                  <RequestStatusPill status={r.status} t={t} />
                </ProviderHead>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </TourismCard>
  );
}

function RecordsHint({ r, act }: { r: TourismRequestDto; act: boolean }) {
  const t = useT();
  if (!r.recordsWanted || !act) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <FileLock2 className="size-4 shrink-0 text-hue-lavender" aria-hidden />
      {r.recordsShared ? (
        <span>{t("tourism.req.recordsShared")}</span>
      ) : (
        <>
          <span className="min-w-0 flex-1 basis-56">{t("tourism.req.recordsAsk")}</span>
          <a href="#share-records" className="font-medium text-brand max-md:py-2">
            {t("tourism.consent.add")}
          </a>
        </>
      )}
    </p>
  );
}

/** The exact text, who gets it and until when, then the box to tick. */
function ToApprove({ r, act, textVersion, lastDay }: { r: TourismRequestDto; act: boolean; textVersion: string; lastDay: string }) {
  const { t, locale } = useLocale();
  const { busy, save, alert } = useSave();
  const [agreed, setAgreed] = useState(false);
  const { name } = r.provider;
  const answer = (send: boolean) =>
    save(callTourism(t, "POST", `requests/${r.id}/approval`, send ? { send, textVersion, textLanguage: locale, confirmed: agreed } : { send })).then((ok) => {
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
      <ProviderHead kind={r.kind} name={name} city={r.provider.city} t={t}>
        <RequestStatusPill status={r.status} t={t} />
      </ProviderHead>
      {act ? <p className="text-sm font-semibold">{t("tourism.req.toRead")}</p> : null}
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5" aria-label={t("tourism.req.willSee")}>
        <h4 className="text-xs font-medium text-muted-foreground">{t("tourism.req.willSee")}</h4>
        <RequestText text={r} t={t} />
      </section>
      {act && !r.provider.active ? <p className="text-sm text-muted-foreground">{t("tourism.req.unavailable")}</p> : null}
      {act && r.provider.active ? (
        <section className="flex flex-col gap-2.5 rounded-xl bg-muted/60 p-3.5 text-sm">
          <p className="flex items-start gap-2">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-hue-teal" aria-hidden />
            {t(r.kind === "DOCTOR" ? "tourism.req.textDoctor" : "tourism.req.textClinic", { name })}
          </p>
          <p className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
            {t("tourism.req.textOnly")}
          </p>
          <p className="flex items-start gap-2">
            <UserRoundX className="mt-0.5 size-4 shrink-0 text-hue-lavender" aria-hidden />
            {t("tourism.req.textNot")}
          </p>
          <p className="flex items-start gap-2 tabular-nums">
            <CalendarClock className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
            {t("tourism.req.textUntil", { date: formatDateKey(lastDay) })}
          </p>
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0 text-hue-peach" aria-hidden />
            {t("tourism.req.textStop")}
          </p>
          <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2.5 border-t border-border pt-2 font-medium">
            <input type="checkbox" className="size-4.5 shrink-0 accent-brand" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            {t("tourism.req.agree", { name })}
          </label>
        </section>
      ) : null}
      <RecordsHint r={r} act={act} />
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
function SentText({ r, act }: { r: TourismRequestDto; act: boolean }) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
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
    await save(callTourism(t, "DELETE", `requests/${r.id}/approval`));
  }
  return (
    <div className="flex flex-col gap-2">
      {dialog}
      <RecordsHint r={r} act={act} />
      <details>
        <summary className="w-fit cursor-pointer text-sm text-brand max-md:py-2">{t("tourism.req.willSee")}</summary>
        <div className="pt-2.5">
          <RequestText text={r} t={t} />
        </div>
      </details>
      {alert}
      {act ? (
        <button type="button" disabled={busy} className="uv-btn-ghost h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11" onClick={() => void takeBack()}>
          <Undo2 className="size-4" aria-hidden />
          {t("tourism.takeBack")}
        </button>
      ) : null}
    </div>
  );
}

function QuestionToAnswer({ r, act }: { r: TourismRequestDto; act: boolean }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const [text, setText] = useState("");
  const open = r.questions.find((q) => q.answer === null);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-hue-peach/50 bg-card/60 p-3.5 sm:p-4">
      <ProviderHead kind={r.kind} name={r.provider.name} city={r.provider.city} t={t}>
        <RequestStatusPill status={r.status} t={t} />
      </ProviderHead>
      <QuestionList questions={r.questions.filter((q) => q !== open)} t={t} />
      {open ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save(callTourism(t, "POST", `requests/${r.id}/answer`, { questionId: open.id, answer: text }));
          }}
        >
          <p className="text-xs text-muted-foreground">{t("tourism.req.asks", { name: r.provider.name })}</p>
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

function OptionCard({ r, act }: { r: TourismRequestDto; act: boolean }) {
  const t = useT();
  const [confirm, dialog] = useConfirm();
  const { busy, save, alert } = useSave();
  const option = r.option!;
  const rows = optionRows(option, t);
  const decide = (answer: "choose" | "decline") => save(callTourism(t, "POST", `requests/${r.id}/decision`, { answer, optionId: option.id }));
  async function refuse() {
    if (!(await confirm({ title: t("tourism.req.refuseTitle"), description: t("tourism.req.refuseBody"), confirmLabel: t("tourism.req.refuse"), cancelLabel: t("tourism.keepIt") }))) return;
    await decide("decline");
  }
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-4 md:row-span-10 md:grid md:grid-rows-subgrid" style={{ rowGap: 12 }}>
      <div className="flex flex-col gap-2">
        {dialog}
        <ProviderHead kind={r.kind} name={r.provider.name} city={r.provider.city} t={t} />
        <span className="w-fit rounded-full bg-hue-amber-soft px-2.5 py-1 text-xs font-medium">{t("tourism.req.estimate")}</span>
      </div>
      <OptionPrice option={option} t={t} />
      {rows.map((row) => (
        <OptionRow key={row.label} row={row} />
      ))}
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <QuestionList questions={r.questions} t={t} />
        {alert}
        {!r.provider.active ? <p className="text-sm text-muted-foreground">{t("tourism.req.unavailable")}</p> : null}
        {act ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || option.expired || !r.visible || !r.provider.active}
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

function Chosen({ r, act, bookings }: { r: TourismRequestDto; act: boolean; bookings: TourismLinkedBooking[] }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const option = r.option;
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-brand bg-brand-soft/60 p-3.5 sm:p-4">
      <ProviderHead kind={r.kind} name={act ? t("tourism.req.chosen", { name: r.provider.name }) : r.provider.name} city={r.provider.city} t={t}>
        <RequestStatusPill status={r.status} t={t} />
      </ProviderHead>
      {option ? (
        <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
          <OptionPrice option={option} t={t} />
          <p className="text-xs text-muted-foreground">{t("tourism.req.estimate")}</p>
        </div>
      ) : null}
      {option ? (
        <details>
          <summary className="w-fit cursor-pointer text-sm text-brand max-md:py-2">{t("tourism.details")}</summary>
          <div className="grid gap-3 pt-2.5 sm:grid-cols-2">
            {optionRows(option, t).map((row) => (
              <OptionRow key={row.label} row={row} />
            ))}
          </div>
        </details>
      ) : null}
      {bookings.length ? (
        <ul className="flex flex-col gap-1.5">
          {bookings.map((b) => (
            <li key={b.linkId} className="flex flex-wrap items-center gap-2 text-sm">
              <CalendarCheck className="size-4 shrink-0 text-hue-mint" aria-hidden />
              {formatDateTime(b.startsAt)}
              <BookingStatus booking={b} t={t} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-start gap-2 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
          {t(act ? "tourism.req.chosenHint" : "tourism.req.compareHint")}
        </p>
      )}
      {act ? <BookIt r={r} linked={bookings.length} /> : null}
      {alert}
      {act && option ? (
        <button
          type="button"
          disabled={busy}
          className="uv-btn-ghost h-9 w-fit gap-1.5 px-3 text-sm max-md:min-h-11"
          onClick={() => void save(callTourism(t, "POST", `requests/${r.id}/decision`, { answer: "undo", optionId: option.id }))}
        >
          <Undo2 className="size-4" aria-hidden />
          {t("tourism.req.undo")}
        </button>
      ) : null}
    </section>
  );
}

/** The normal booking page of the provider, then the patient's own booking there. */
function BookIt({ r, linked }: { r: TourismRequestDto; linked: number }) {
  const t = useT();
  const { busy, save, alert } = useSave();
  const [data, setData] = useState<{ bookings: TourismBookingChoice[]; pages: TourismBookingPage[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let gone = false;
    const load = () =>
      void callTourism<{ bookings: TourismBookingChoice[]; pages: TourismBookingPage[] }>(t, "GET", `requests/${r.id}/bookings`).then((res) => {
        if (gone) return;
        if (res.ok) setData(res.data);
        else setError(res.message);
      });
    load();
    // Back from the booking page in another tab: the new booking is there.
    window.addEventListener("focus", load);
    return () => {
      gone = true;
      window.removeEventListener("focus", load);
    };
  }, [t, r.id, round, linked]);

  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  }
  if (!data) return <div className="h-20 animate-pulse rounded-xl bg-muted" />;
  const at = data.pages[page] ?? data.pages[0];
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="flex flex-col gap-2 rounded-xl bg-card p-3.5">
        {at ? (
          <>
            {data.pages.length > 1 ? (
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                {t(r.kind === "LAB" ? "tourism.req.bookTest" : "tourism.req.bookDoctor")}
                <select className="uv-field h-10 text-sm max-md:min-h-11" value={page} onChange={(e) => setPage(Number(e.target.value))}>
                  {data.pages.map((p, i) => (
                    <option key={p.href} value={i}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="text-sm font-medium break-words">{at.name}</p>
            )}
            <Link href={at.href} className="uv-btn-primary h-10 w-fit gap-1.5 px-4 text-sm max-md:min-h-11">
              <CalendarPlus className="size-4" aria-hidden />
              {t("tourism.req.bookWith")}
              <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t("tourism.req.noPages")}</p>
        )}
      </div>
      {linked && !data.bookings.length ? (
        alert
      ) : (
        <div className="flex flex-col gap-2 rounded-xl bg-card p-3.5">
          <p className="text-sm font-medium">{t("tourism.req.addBooking")}</p>
          {data.bookings.length ? (
            <ul className="flex flex-col divide-y divide-border">
              {data.bookings.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-2 py-2 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="text-sm font-medium tabular-nums">{formatDateTime(b.startsAt)}</p>
                    <p className="text-xs break-words text-muted-foreground">{b.providerName}</p>
                  </div>
                  <BookingStatus booking={b} t={t} />
                  <button
                    type="button"
                    disabled={busy}
                    className="uv-btn-secondary h-9 gap-1.5 px-3 text-sm max-md:min-h-11"
                    onClick={() => void save(callTourism(t, "POST", `requests/${r.id}/bookings`, { bookingId: b.id })).then(() => setRound((n) => n + 1))}
                  >
                    <Plus className="size-4" aria-hidden />
                    {t("tourism.req.add")}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("tourism.req.noBookings")}</p>
          )}
          {alert}
        </div>
      )}
    </div>
  );
}
